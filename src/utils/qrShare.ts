import QRCode from 'qrcode';

const SAFE_DOCX_RE = /^[a-zA-Z0-9._-]+\.docx$/;

/**
 * Validates that a URL uses an explicit http: or https: scheme.
 * Blocks javascript:, vbscript:, data:, or malformed URIs before rendering or QR encoding.
 */
export function sanitizeShareUrl(rawUrl: string, fallbackOrigin = 'http://localhost:3000'): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    // Fall through to safe fallback
  }

  try {
    const fb = new URL(fallbackOrigin);
    if (fb.protocol === 'http:' || fb.protocol === 'https:') {
      return fb.href;
    }
  } catch {
    // Ignore
  }

  return 'http://localhost:3000/';
}

/**
 * Constructs a validated same-origin download URL for an exported DOCX file.
 */
export function buildExportShareUrl(origin: string, filename: string): string | null {
  const trimmedName = String(filename || '').trim();
  if (!SAFE_DOCX_RE.test(trimmedName) || trimmedName.includes('..')) {
    return null;
  }

  try {
    const base = new URL(origin);
    if (base.protocol !== 'http:' && base.protocol !== 'https:') {
      return null;
    }
    return `${base.origin}/storage/exports/${encodeURIComponent(trimmedName)}`;
  } catch {
    return null;
  }
}

/**
 * Locally renders a scannable PNG data-URL QR code without any external network requests.
 */
export async function generateQrDataUrl(targetUrl: string, width = 168): Promise<string> {
  const safeUrl = sanitizeShareUrl(targetUrl);
  return await QRCode.toDataURL(safeUrl, {
    width,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0B3D2C',
      light: '#FFFFFF',
    },
  });
}
