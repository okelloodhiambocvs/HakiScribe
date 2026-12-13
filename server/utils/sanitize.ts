import crypto from 'crypto';
import path from 'path';

// Strip null bytes, C0 control chars (preserving tab/LF/CR for multiline), DEL, and Unicode bidi override chars
export function sanitizeText(value: unknown, maxLen = 4000): string {
  if (typeof value !== 'string') return '';
  const cleaned = value
    .normalize('NFC')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g, '')
    .trim();
  return cleaned.slice(0, maxLen);
}

export function sanitizeSingleLine(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  const cleaned = value
    .normalize('NFC')
    .replace(/[\x00-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, maxLen);
}

export function isValidEmail(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmed);
}

export function sanitizeDocxFilename(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length < 6 || trimmed.length > 180) return null;
  if (trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) return null;
  if (!/^[a-zA-Z0-9._-]+\.docx$/.test(trimmed)) return null;
  return trimmed;
}

export function hashPasscodeScrypt(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasscodeScrypt(passcode: string, stored: string): boolean {
  if (!passcode || !stored || !stored.startsWith('scrypt:')) return false;
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(passcode, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? parseInt(raw, 10) : NaN;
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(num)));
}

export function isFiniteRange(raw: unknown, min: number, max: number): boolean {
  const num = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(num) && num >= min && num <= max;
}

export function isSafeSessionStoredPath(storedPath: unknown): boolean {
  if (typeof storedPath !== 'string') return false;
  const trimmed = storedPath.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (/[\x00-\x1F\x7F]/.test(trimmed)) return false;

  const normalized = trimmed.replace(/\\/g, '/');
  if (normalized.split('/').includes('..')) return false;

  if (normalized.startsWith('/demo-data/')) return true;

  const allowedRelPrefixes = ['storage/uploads/', 'public/demo-data/', 'demo-data/'];
  if (allowedRelPrefixes.some((p) => normalized.startsWith(p))) return true;

  const resolved = path.resolve(trimmed);
  const uploadDir = path.resolve(process.env.STORAGE_DIR || process.cwd(), process.env.STORAGE_DIR ? 'uploads' : 'storage/uploads');
  const demoDir = path.resolve(process.cwd(), 'public/demo-data');
  const altDemoDir = path.resolve(process.cwd(), 'demo-data');

  return [uploadDir, demoDir, altDemoDir].some(
    (root) => resolved === root || resolved.startsWith(root + path.sep)
  );
}

export function safePublicErrorMessage(err: unknown, fallback = 'Request could not be completed.'): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const singleLine = raw.split('\n')[0].trim();
  if (!singleLine) return fallback;
  if (
    /SQLITE_|ENOENT|EACCES|EPERM|EISDIR|\/app\/|\/Users\/|\/home\/|[A-Z]:\\|node_modules/i.test(singleLine)
  ) {
    return fallback;
  }
  return singleLine.slice(0, 220);
}
