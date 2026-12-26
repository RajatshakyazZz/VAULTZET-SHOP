import { NextResponse } from 'next/server';
import { collection, getDocs, type Firestore } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import { deleteStoreLead, listStoreLeads } from '@/lib/growthSuiteStore';

const ALLOWED_METHODS = 'GET, DELETE, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  const authFailure = getAdminAuthFailure(request);
  if (authFailure) {
    return NextResponse.json(
      { success: false, error: authFailure.error },
      { status: authFailure.status, headers: corsHeaders }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const exportType = searchParams.get('export');
    const segment = (searchParams.get('segment') || 'all').toLowerCase();

    const leads = await listStoreLeads();
    const buyers: Array<{
      id: string;
      name: string;
      email: string;
      phone: string;
      value: number;
      createdAt: string;
      source: string;
    }> = [];
    const abandoned: typeof buyers = [];

    if (db) {
      try {
        const snap = await getDocs(collection(db as Firestore, 'orders'));
        for (const d of snap.docs) {
          const data = d.data() || {};
          const email = String(data.customer?.email || '').trim().toLowerCase();
          if (!email) continue;
          const row = {
            id: d.id,
            name: String(data.customer?.fullName || ''),
            email,
            phone: String(data.customer?.phone || ''),
            value: Number(data.totalAmount || 0),
            createdAt: String(data.timestampIso || ''),
            source: data.status === 'completed' ? 'buyer' : 'abandoned',
          };
          if (data.status === 'completed') buyers.push(row);
          else abandoned.push(row);
        }
      } catch {}
    }

    if (exportType === 'csv') {
      let rows: Array<{
        email: string;
        phone: string;
        name: string;
        value: number;
        source: string;
        createdAt: string;
      }> = [];

      if (segment === 'buyers' || segment === 'all') {
        rows.push(...buyers);
      }
      if (segment === 'leads' || segment === 'all') {
        rows.push(
          ...leads.map((l) => ({
            email: l.email,
            phone: l.phone || '',
            name: l.name || '',
            value: 0,
            source: l.source || 'lead_magnet',
            createdAt: l.createdAt || '',
          }))
        );
      }
      if (segment === 'abandoned' || segment === 'all') {
        rows.push(...abandoned);
      }

      // Deduplicate by email preserving highest value
      const deduped = new Map<string, (typeof rows)[number]>();
      for (const r of rows) {
        const key = r.email.toLowerCase();
        const prev = deduped.get(key);
        if (!prev || r.value > prev.value) deduped.set(key, r);
      }

      const header = ['email', 'phone', 'fn', 'ln', 'country', 'value', 'source', 'created_at'];
      const csvLines = [header.join(',')];
      for (const r of deduped.values()) {
        const parts = r.name.trim().split(/\s+/);
        const fn = parts[0] || '';
        const ln = parts.slice(1).join(' ') || '';
        csvLines.push(
          [
            escapeCsvCell(r.email),
            escapeCsvCell(r.phone),
            escapeCsvCell(fn),
            escapeCsvCell(ln),
            'IN',
            escapeCsvCell(r.value.toFixed(2)),
            escapeCsvCell(r.source),
            escapeCsvCell(r.createdAt),
          ].join(',')
        );
      }

      return new Response(csvLines.join('\n'), {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="vaultzet-audience-${segment}.csv"`,
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        leads: leads.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
        summary: {
          leadCount: leads.length,
          buyerCount: buyers.length,
          abandonedCount: abandoned.length,
        },
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load leads.' },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function DELETE(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  const authFailure = getAdminAuthFailure(request);
  if (authFailure) {
    return NextResponse.json(
      { success: false, error: authFailure.error },
      { status: authFailure.status, headers: corsHeaders }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get('id') || '').trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Lead id is required.' },
        { status: 400, headers: corsHeaders }
      );
    }
    await deleteStoreLead(id);
    return NextResponse.json({ success: true, deletedId: id }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete lead.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
