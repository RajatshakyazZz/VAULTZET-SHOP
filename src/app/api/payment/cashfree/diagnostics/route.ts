import { NextResponse } from 'next/server';
import { getCashfreeCredentials } from '@/lib/cashfree';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, 'GET, OPTIONS'),
  });
}

export async function GET(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, 'GET, OPTIONS');
  const authFailure = getAdminAuthFailure(request);
  if (authFailure) {
    return NextResponse.json(
      { success: false, configured: false, error: authFailure.error },
      { status: authFailure.status, headers: corsHeaders }
    );
  }
  try {
    const creds = await getCashfreeCredentials();

    const mask = (str: string) => {
      if (!str) return 'NOT_CONFIGURED';
      if (str.length <= 8) return '****';
      return `${str.slice(0, 4)}...${str.slice(-4)}`;
    };

    const hasAppId = !!creds.appId;
    const hasSecretKey = !!creds.secretKey;

    const source =
      process.env.CASHFREE_APP_ID || process.env.NEXT_PUBLIC_CASHFREE_APP_ID || process.env.CASHFREE_CLIENT_ID
        ? 'SERVER_ENVIRONMENT_VARIABLES'
        : creds.appId
        ? 'FIRESTORE_SETTINGS'
        : 'NONE';

    return NextResponse.json(
      {
        configured: hasAppId && hasSecretKey,
        appId: mask(creds.appId),
        secretKey: mask(creds.secretKey),
        environment: creds.environment,
        apiVersion: creds.apiVersion,
        returnUrl: creds.returnUrl,
        source,
        instructions:
          !hasAppId || !hasSecretKey
            ? 'Configure CASHFREE_APP_ID and CASHFREE_SECRET_KEY in Storefront (vaultzet.shop) Hostinger Environment Variables and redeploy.'
            : 'Cashfree credentials detected successfully on Storefront server environment.',
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        configured: false,
        error: err.message || 'Error checking Cashfree configuration',
      },
      { status: 500, headers: corsHeaders }
    );
  }
}
