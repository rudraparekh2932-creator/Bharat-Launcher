import crypto from 'node:crypto';
import path from 'node:path';

export const ALLOWED_MOD_EXTENSIONS = new Set([
  '.ini',
  '.json',
  '.xml',
  '.meta',
  '.cfg',
  '.txt',
  '.lua',
  '.asi',
  '.pak',
  '.zip',
  '.ydr',
  '.ytd',
  '.ymap',
]);

export const ALLOWED_FOLDERS = new Set([
  'root',
  'config',
  'data',
  'scripts',
  'vehicles',
  'mods',
]);

export const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
export const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9._-]{1,96}$/;
export const SAFE_SLUG_REGEX = /^[a-z0-9-]{2,48}$/;

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB per uploaded mod file
export const MAX_TEXT_CONTENT_CHARS = 40000;
export const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function sanitizeIdentifier(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

export function isValidSafeFileName(fileName: string): boolean {
  if (!fileName || !SAFE_FILENAME_REGEX.test(fileName)) return false;
  if (fileName.includes('..') || fileName.startsWith('.')) return false;
  return true;
}

export function hasAllowedModExtension(fileName: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  return ALLOWED_MOD_EXTENSIONS.has(ext);
}

export function resolveSafePath(baseDir: string, ...segments: string[]): string {
  const resolvedBase = path.resolve(baseDir);
  for (const seg of segments) {
    if (!seg || typeof seg !== 'string') {
      throw new Error('Invalid path segment.');
    }
    if (seg.includes('\0') || seg.includes('\\') || seg.includes('..') || path.isAbsolute(seg)) {
      throw new Error('Path traversal attempt blocked.');
    }
  }
  const resolvedTarget = path.resolve(resolvedBase, ...segments);
  const baseWithSep = resolvedBase.endsWith(path.sep) ? resolvedBase : resolvedBase + path.sep;
  if (!resolvedTarget.startsWith(baseWithSep)) {
    throw new Error('Resolved path escapes target directory.');
  }
  return resolvedTarget;
}

export function sha256Short(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex').slice(0, 16);
}

export function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.toString().replace(/\/$/, withScheme.endsWith('/') ? '/' : '');
  } catch {
    return null;
  }
}

export function isPublicExternalUrl(raw: string): string | null {
  const normalized = normalizeHttpUrl(raw);
  if (!normalized) return null;
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]'
    ) {
      return null;
    }
    const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168)
      ) {
        return null;
      }
    }
    return normalized;
  } catch {
    return null;
  }
}

export function hashPasswordScrypt(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPasswordScrypt(password: string, storedHash: string, salt: string): boolean {
  if (!password || !storedHash || !salt) return false;
  const candidateHex = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(candidateHex, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyPlainPasscodeTimingSafe(candidate: string, expected: string): boolean {
  if (!candidate || !expected) return false;
  const hashA = crypto.createHash('sha256').update(candidate).digest();
  const hashB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export interface SignedTokenPayload {
  sub: string;
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

export function signSessionToken(secret: Buffer, subject = 'admin'): { token: string; payload: SignedTokenPayload } {
  const now = Date.now();
  const payload: SignedTokenPayload = {
    sub: subject,
    role: 'admin',
    iat: now,
    exp: now + TOKEN_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return { token: `${encoded}.${sig}`, payload };
}

export function verifySessionToken(
  token: string,
  secret: Buffer,
  revokedJtis: Set<string>
): SignedTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedTokenPayload;
    if (payload.role !== 'admin') return null;
    if (typeof payload.exp !== 'number' || payload.exp <= Date.now()) return null;
    if (revokedJtis.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function detectFileTypeFromName(fileName: string): 'ini' | 'json' | 'xml' | 'meta' | 'cfg' | 'txt' | 'archive' {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.ini') return 'ini';
  if (ext === '.json') return 'json';
  if (ext === '.xml') return 'xml';
  if (ext === '.meta') return 'meta';
  if (ext === '.cfg') return 'cfg';
  if (ext === '.txt' || ext === '.lua') return 'txt';
  return 'archive';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
