import { NextResponse } from 'next/server';
import { incrementRedirectHit, listUrlRedirects } from '@/lib/growthSuiteStore';

function normalizePath(p: string): string {
  let clean = String(p || '').trim().toLowerCase().split('?')[0].split('#')[0];
  if (!clean.startsWith('/')) clean = `/${clean}`;
  if (clean.length > 1 && clean.endsWith('/')) clean = clean.slice(0, -1);
  return clean;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const reqPath = normalizePath(searchParams.get('path') || '');
    if (!reqPath || reqPath === '/') {
      return NextResponse.json({ matched: false });
    }

    const rules = await listUrlRedirects();
    const matched = rules.find(
      (r) => r.enabled && normalizePath(r.fromPath) === reqPath
    );
    if (!matched) {
      return NextResponse.json({ matched: false });
    }

    incrementRedirectHit(matched).catch(() => {});
    return NextResponse.json({
      matched: true,
      toUrl: matched.toUrl,
      statusCode: matched.statusCode || 301,
    });
  } catch {
    return NextResponse.json({ matched: false });
  }
}
