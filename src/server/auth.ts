import type { NextFunction, Request, Response } from 'express';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { admins, permissions, rolePermissions, roles, sessions, users } from '../db/schema.ts';
import { generateSecureToken, hashToken } from './crypto.ts';

export const SESSION_COOKIE_NAME = 'nt_session';
// Keep sessions active for 400 days (Chromium's maximum cookie Max-Age) and renew automatically on use.
export const SESSION_TTL_MS = 400 * 24 * 60 * 60 * 1000;
export const SESSION_COOKIE_MAX_AGE_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
// Refresh the database expiry when remaining lifetime drops below 399 days (at most once per day per session).
const SESSION_SLIDE_THRESHOLD_MS = 399 * 24 * 60 * 60 * 1000;

export interface AuthenticatedUser {
  id: number;
  email: string;
  phone: string;
  fullName: string;
  companyName: string;
  profilePictureDataUrl: string | null;
  accountRole: string;
  accountStatus: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  hasTransactionPin: boolean;
  lastLoginAt: string | null;
  admin?: {
    adminId: number;
    roleName: string;
    department: string;
    permissions: string[];
  };
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
  authToken?: string;
  authSource?: 'bearer' | 'cookie';
}

function parseCookies(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    // Malformed percent-encoding in an untrusted Cookie header must not crash
    // authentication middleware and turn one bad request into a 500 response.
    let val: string;
    try {
      val = decodeURIComponent(part.slice(idx + 1).trim());
    } catch {
      continue;
    }
    result[key] = val;
  }
  return result;
}

export function extractRequestToken(req: Request): { token: string | null; source: 'bearer' | 'cookie' | null } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) return { token, source: 'bearer' };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], source: 'cookie' };
  }
  return { token: null, source: null };
}

export function setSessionCookie(res: Response, token: string): void {
  // Emit Partitioned HttpOnly SameSite=None cookie with 400-day sliding expiry for web and Android WebView persistence
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toUTCString();
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${SESSION_COOKIE_MAX_AGE_SECONDS}; Expires=${expiresAt}`,
  );
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
  );
}

export async function createSession(userId: number, req: Request): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSecureToken(32);
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 240);
  const forwarded = req.headers['x-forwarded-for'];
  const ipAddress = (typeof forwarded === 'string' ? forwarded.split(',')[0] : req.socket.remoteAddress || '').slice(0, 64);

  await db.insert(sessions).values({
    userId,
    tokenHash,
    userAgent,
    ipAddress,
    expiresAt,
  });

  return { token, expiresAt };
}

export async function revokeSession(token: string): Promise<void> {
  const tokenHash = hashToken(token);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function loadUserByToken(token: string): Promise<AuthenticatedUser | null> {
  const tokenHash = hashToken(token);
  const now = new Date();
  const rows = await db
    .select({
      sessionId: sessions.id,
      sessionExpiresAt: sessions.expiresAt,
      userId: users.id,
      email: users.email,
      phone: users.phone,
      fullName: users.fullName,
      companyName: users.companyName,
      profilePictureDataUrl: users.profilePictureDataUrl,
      accountRole: users.accountRole,
      accountStatus: users.accountStatus,
      emailVerified: users.emailVerified,
      phoneVerified: users.phoneVerified,
      transactionPinHash: users.transactionPinHash,
      lastLoginAt: users.lastLoginAt,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  if (rows.length === 0) return null;
  const u = rows[0];

  // Slide session expiry forward in the database so active users stay signed in until manual logout
  if (u.sessionExpiresAt.getTime() - now.getTime() < SESSION_SLIDE_THRESHOLD_MS) {
    try {
      await db
        .update(sessions)
        .set({ expiresAt: new Date(now.getTime() + SESSION_TTL_MS) })
        .where(eq(sessions.id, u.sessionId));
    } catch (err) {
      console.error('Session renewal skipped:', err instanceof Error ? err.message : 'unknown');
    }
  }

  const user: AuthenticatedUser = {
    id: u.userId,
    email: u.email,
    phone: u.phone,
    fullName: u.fullName,
    companyName: u.companyName,
    profilePictureDataUrl: u.profilePictureDataUrl,
    accountRole: u.accountRole,
    accountStatus: u.accountStatus,
    emailVerified: u.emailVerified,
    phoneVerified: u.phoneVerified,
    hasTransactionPin: Boolean(u.transactionPinHash),
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
  };

  if (u.accountRole === 'admin') {
    const adminRows = await db
      .select({
        adminId: admins.id,
        roleId: admins.roleId,
        roleName: roles.name,
        department: admins.department,
        isActive: admins.isActive,
      })
      .from(admins)
      .innerJoin(roles, eq(admins.roleId, roles.id))
      .where(and(eq(admins.userId, u.userId), eq(admins.isActive, true)))
      .limit(1);

    if (adminRows.length > 0) {
      const adm = adminRows[0];
      const permRows = await db
        .select({ code: permissions.code })
        .from(rolePermissions)
        .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
        .where(eq(rolePermissions.roleId, adm.roleId));

      user.admin = {
        adminId: adm.adminId,
        roleName: adm.roleName,
        department: adm.department,
        permissions: permRows.map((p) => p.code),
      };
    }
  }

  return user;
}

function verifyCsrfForCookieMutation(req: AuthRequest): boolean {
  if (req.authSource !== 'cookie') return true;
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'SmartVarfy' || customHeader === 'SmartVerify') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token, source } = extractRequestToken(req);
    if (!token || !source) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const user = await loadUserByToken(token);
    if (!user) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    if (user.accountStatus === 'suspended') {
      res.status(403).json({ error: 'Your account has been suspended. Please contact support.' });
      return;
    }
    req.authUser = user;
    req.authToken = token;
    req.authSource = source;

    if (!verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }

    next();
  } catch (error) {
    console.error('Auth middleware error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Authentication verification failed.' });
  }
}

export function requireAdmin(requiredPermission?: string) {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    await requireAuth(req, res, () => {
      const admin = req.authUser?.admin;
      if (!admin) {
        res.status(403).json({ error: 'Administrator privileges required.' });
        return;
      }
      if (requiredPermission && !admin.permissions.includes(requiredPermission)) {
        res.status(403).json({ error: 'You do not have permission for this administrative action.' });
        return;
      }
      next();
    });
  };
}
