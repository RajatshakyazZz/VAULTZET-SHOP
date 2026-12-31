/**
 * Client-safe URL helpers for Vaultzet Direct Skill File downloads.
 * Kept free of Node built-ins (fs/os/path/crypto) so shared modules like
 * driveResolver.ts can be bundled safely.
 */

export function isValidSkillFileId(fileId: string | null | undefined): boolean {
  return Boolean(fileId && /^sf_[a-f0-9]{16,32}$/i.test(String(fileId).trim()));
}

export function extractSkillFileId(rawUrl: string | null | undefined): string | null {
  const clean = String(rawUrl || '').trim();
  if (!clean) return null;

  if (clean.toLowerCase().startsWith('vaultzet-skill://')) {
    const candidate = clean.slice('vaultzet-skill://'.length).split(/[/?#]/)[0]?.trim() || '';
    return isValidSkillFileId(candidate) ? candidate : null;
  }

  if (clean.includes('/api/orders/download') && clean.includes('fileId=')) {
    try {
      const parsed = new URL(clean, 'https://www.vaultzet.shop');
      const candidate = parsed.searchParams.get('fileId')?.trim() || '';
      return isValidSkillFileId(candidate) ? candidate : null;
    } catch {
      return null;
    }
  }

  return null;
}

export function isDirectSkillDownloadUrl(rawUrl: string | null | undefined): boolean {
  return Boolean(extractSkillFileId(rawUrl));
}

export function buildSignedSkillDownloadUrl(params: {
  fileId: string;
  orderId: string;
  token: string;
  siteUrl?: string;
}): string {
  const base = (
    params.siteUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    'https://www.vaultzet.shop'
  ).replace(/\/+$/, '');
  return `${base}/api/orders/download?fileId=${encodeURIComponent(
    params.fileId
  )}&orderId=${encodeURIComponent(params.orderId)}&token=${encodeURIComponent(params.token)}`;
}
