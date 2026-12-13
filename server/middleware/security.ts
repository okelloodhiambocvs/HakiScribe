import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { User } from '../../shared/types';
import { UserRepo } from '../db/repositories/userRepo';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.AUTH_SESSION_SECRET;
  if (configured && configured.trim().length >= 16) {
    return configured.trim();
  }
  return EPHEMERAL_SECRET;
}

export interface SessionTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: string;
  jti: string;
  iat: number;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  auth?: {
    payload: SessionTokenPayload;
    user: User;
    token: string;
  };
}

const revokedTokenJtis = new Map<string, number>();

export function revokeSessionToken(jti: string, exp: number): void {
  if (!jti) return;
  const now = Math.floor(Date.now() / 1000);
  if (revokedTokenJtis.size > 2000) {
    for (const [key, expiresAt] of revokedTokenJtis.entries()) {
      if (expiresAt <= now) {
        revokedTokenJtis.delete(key);
      }
    }
  }
  revokedTokenJtis.set(jti, exp);
}

export function issueSessionToken(user: User, ttlSeconds = 8 * 3600): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionTokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    jti: crypto.randomBytes(12).toString('hex'),
    iat: now,
    exp: now + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionTokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!parsed.sub || !parsed.email || typeof parsed.exp !== 'number' || parsed.exp < now) {
      return null;
    }
    if (parsed.jti && revokedTokenJtis.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || typeof auth !== 'string') return null;
  const match = /^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/.exec(auth.trim());
  return match ? match[1] : null;
}

export function extractTokenFromRequest(req: Request, allowQueryToken = false): string | null {
  const bearer = extractBearerToken(req);
  if (bearer) return bearer;
  if (!allowQueryToken) return null;
  const rawQuery = req.query?.token;
  if (typeof rawQuery !== 'string') return null;
  const trimmed = rawQuery.trim();
  return /^[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+$/.test(trimmed) ? trimmed : null;
}

export function requireAuth(options?: { allowQueryToken?: boolean }) {
  const allowQuery = options?.allowQueryToken === true;
  return (req: Request, res: Response, next: NextFunction): void => {
    const token = extractTokenFromRequest(req, allowQuery);
    const payload = token ? verifySessionToken(token) : null;
    if (!token || !payload) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication token is missing, expired, or invalid.' },
      });
      return;
    }

    const user = UserRepo.getById(payload.sub) || UserRepo.getByEmail(payload.email);
    if (!user) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authenticated reviewer account no longer exists.' },
      });
      return;
    }

    (req as AuthenticatedRequest).auth = { payload, user, token };
    next();
  };
}

export const JUDICIAL_ROLES = ['SYSTEM_ADMIN', 'JUDICIAL_OFFICER', 'COURT_CLERK', 'REVIEWER'];

export function requireRole(allowedRoles: string[]) {
  const normalized = new Set(allowedRoles.map((r) => r.toUpperCase()));
  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;
    if (!authReq.auth) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
      });
      return;
    }
    const role = (authReq.auth.user.role || '').toUpperCase();
    if (!normalized.has(role)) {
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Your judicial role does not permit this action.' },
      });
      return;
    }
    next();
  };
}

export function resolveActorName(req: Request, bodyValue: unknown): string {
  const authReq = req as AuthenticatedRequest;
  if (authReq.auth?.user?.name) {
    return authReq.auth.user.name;
  }
  return typeof bodyValue === 'string'
    ? bodyValue.normalize('NFC').replace(/[\x00-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
    : '';
}

export function timingSafeSecretEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isAllowedOrigin(
  origin: string | undefined,
  hostHeader: string | undefined,
  forwardedHost?: string | string[] | undefined
): boolean {
  if (!origin) return true; // Same-origin navigation / non-browser client
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;

  if (hostHeader && parsed.host === hostHeader) return true;

  const fwd = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost;
  if (fwd) {
    const firstFwd = fwd.split(',')[0].trim();
    if (firstFwd && parsed.host === firstFwd) return true;
  }

  const appUrl = process.env.APP_URL;
  if (appUrl) {
    try {
      if (parsed.origin === new URL(appUrl).origin) return true;
    } catch {
      // Ignore malformed APP_URL
    }
  }

  if (
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === '0.0.0.0'
  ) {
    return true;
  }

  return false;
}

export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.path.startsWith('/api/')) {
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  }
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=(), usb=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  const isDev = process.env.NODE_ENV !== 'production';
  const csp = req.path.startsWith('/api/')
    ? "default-src 'none'; frame-ancestors 'none'"
    : [
        "default-src 'self'",
        isDev ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'" : "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob:",
        "media-src 'self' blob:",
        "connect-src 'self' ws: wss:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ');
  res.setHeader('Content-Security-Policy', csp);
  next();
}

export function restrictedCors(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  const allowed = isAllowedOrigin(origin, req.headers.host, req.headers['x-forwarded-host']);

  if (!allowed) {
    res.status(403).json({
      success: false,
      error: { code: 'CORS_FORBIDDEN', message: 'Cross-origin request denied.' },
    });
    return;
  }

  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

export function createRateLimiter(options: { windowMs: number; max: number }) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();

    // Prevent unbounded memory growth from high-cardinality client IPs
    if (buckets.size > 1000) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) {
          buckets.delete(k);
        }
      }
    }

    const entry = buckets.get(key);

    if (!entry || entry.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    entry.count += 1;
    if (entry.count > options.max) {
      res.status(429).json({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait before retrying.' },
      });
      return;
    }

    next();
  };
}
