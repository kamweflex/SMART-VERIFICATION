import { Router } from 'express';
import { and, count, eq, gt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { admins, notifications, sessions, users, wallets } from '../../db/schema.ts';
import { ensureSystemSeeded, getSuperAdminRoleId } from '../../db/seed.ts';
import {
  clearSessionCookie,
  createSession,
  extractRequestToken,
  requireAuth,
  revokeSession,
  setSessionCookie,
  type AuthRequest,
} from '../auth.ts';
import { writeAuditLog } from '../audit.ts';
import {
  generateNumericOtp,
  generateSecureToken,
  hashPassword,
  hashToken,
  hmacIdentifier,
  safeTimingEqual,
  verifyPassword,
} from '../crypto.ts';
import {
  buildPasswordResetEmail,
  buildVerificationEmail,
  getMailConfigStatus,
  sendEmail,
} from '../mailer.ts';
import { createRateLimiter } from '../rateLimit.ts';

function getAppOrigin(req: { protocol: string; get: (h: string) => string | undefined }): string {
  return process.env['APP_URL']?.trim().replace(/\/+$/, '') || `${req.protocol}://${req.get('host')}`;
}

function signEmailVerifyToken(userId: number, email: string): string {
  const exp = Date.now() + 20 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ uid: userId, email: email.toLowerCase(), exp })).toString('base64url');
  const sig = hmacIdentifier(`email_verify:${payload}`);
  return `${payload}.${sig}`;
}

function verifyEmailToken(rawToken: string): { uid: number; email: string } | null {
  const parts = rawToken.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = hmacIdentifier(`email_verify:${payload}`);
  if (!safeTimingEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: unknown;
      email?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.uid !== 'number' || typeof parsed.email !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp < Date.now()) return null;
    return { uid: parsed.uid, email: parsed.email.toLowerCase() };
  } catch {
    return null;
  }
}

const router = Router();

const authLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 25,
  message: 'Too many authentication attempts. Please wait a minute and try again.',
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').max(160),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(25),
  companyName: z.string().trim().max(120).optional().default(''),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(1, 'Password is required'),
});

const claimAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(10, 'Admin password must be at least 10 characters').max(128),
  setupPasscode: z.string().optional().default(''),
});

// Check whether an initial Admin has been claimed yet
router.get('/bootstrap-status', async (_req, res) => {
  try {
    await ensureSystemSeeded();
    const [{ value: adminCount }] = await db.select({ value: count() }).from(admins);
    const hasEnvSetupPasscode = Boolean(process.env['ADMIN_SETUP_PASSWORD']?.trim());
    res.json({
      adminConfigured: Number(adminCount) > 0,
      canClaimInitialAdmin: Number(adminCount) === 0,
      requiresSetupPasscode: hasEnvSetupPasscode,
    });
  } catch (error) {
    console.error('Bootstrap status failed:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to check system setup status.' });
  }
});

// One-time initial Super Admin claim. An environment passcode may protect the initial claim,
// but must never reopen this public endpoint after an administrator already exists.
router.post('/claim-admin', authLimiter, async (req, res) => {
  try {
    await ensureSystemSeeded();
    const parsed = claimAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin setup input.' });
      return;
    }

    const envPasscode = process.env['ADMIN_SETUP_PASSWORD']?.trim();
    if (!envPasscode) {
      res.status(503).json({
        error: 'Initial administrator setup is disabled until ADMIN_SETUP_PASSWORD is configured securely on the server.',
        code: 'ADMIN_BOOTSTRAP_NOT_CONFIGURED',
      });
      return;
    }
    if (!safeTimingEqual(parsed.data.setupPasscode, envPasscode)) {
      res.status(403).json({ error: 'Invalid admin setup passcode.' });
      return;
    }

    const superRoleId = await getSuperAdminRoleId();
    const emailLower = parsed.data.email.toLowerCase();
    const passwordHash = await hashPassword(parsed.data.password);

    const createdUser = await db.transaction(async (tx) => {
      // Serialize concurrent first-admin claims. Without a transaction-scoped lock,
      // two simultaneous requests could both observe zero administrators.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(82477101)`);
      const [{ value: existingAdmins }] = await tx.select({ value: count() }).from(admins);
      if (Number(existingAdmins) > 0) {
        return { error: 'Administrator account has already been configured. Please sign in.' as const };
      }

      const [existingEmail] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, emailLower))
        .limit(1);

      let userId: number;
      if (existingEmail) {
        userId = existingEmail.id;
        await tx
          .update(users)
          .set({
            fullName: parsed.data.fullName,
            passwordHash,
            accountRole: 'admin',
            accountStatus: 'active',
            emailVerified: true,
            updatedAt: new Date(),
          })
          .where(eq(users.id, userId));
      } else {
        const [newUser] = await tx
          .insert(users)
          .values({
            email: emailLower,
            fullName: parsed.data.fullName,
            phone: '',
            companyName: 'SmartVarfy Operations',
            passwordHash,
            accountRole: 'admin',
            accountStatus: 'active',
            emailVerified: true,
          })
          .returning({ id: users.id });
        userId = newUser.id;
        await tx.insert(wallets).values({ userId, currency: 'NGN', balanceKobo: 0 });
      }

      await tx
        .insert(admins)
        .values({
          userId,
          roleId: superRoleId,
          department: 'Platform Administration',
          isActive: true,
          lastLoginAt: new Date(),
        })
        .onConflictDoUpdate({
          target: admins.userId,
          set: { roleId: superRoleId, isActive: true, lastLoginAt: new Date() },
        });

      return { userId };
    });

    if ('error' in createdUser) {
      res.status(409).json({ error: createdUser.error });
      return;
    }

    const { token } = await createSession(createdUser.userId, req);
    setSessionCookie(res, token);
    await writeAuditLog({
      actorUserId: createdUser.userId,
      actorRole: 'admin',
      action: 'admin.bootstrap_claimed',
      resourceType: 'admin',
      resourceId: createdUser.userId,
      details: { email: emailLower },
      req,
    });

    res.status(201).json({
      token,
      message: 'Super Admin account configured successfully.',
    });
  } catch (error) {
    console.error('Claim admin error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to configure initial administrator account.' });
  }
});

// Customer Registration
router.post('/register', authLimiter, async (req, res) => {
  try {
    await ensureSystemSeeded();
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please check your registration details.' });
      return;
    }

    const emailLower = parsed.data.email.toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, emailLower)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const otpCode = generateNumericOtp(6);
    const otpExpiresAt = new Date(Date.now() + 30 * 60 * 1000);

    const newUser = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(users)
        .values({
          fullName: parsed.data.fullName,
          email: emailLower,
          phone: parsed.data.phone,
          companyName: parsed.data.companyName,
          passwordHash,
          accountRole: 'customer',
          accountStatus: 'active',
          verificationCodeHash: hashToken(otpCode),
          verificationCodeExpiresAt: otpExpiresAt,
        })
        .returning({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          phone: users.phone,
          companyName: users.companyName,
          accountRole: users.accountRole,
          emailVerified: users.emailVerified,
          phoneVerified: users.phoneVerified,
        });

      await tx.insert(wallets).values({
        userId: created.id,
        currency: 'NGN',
        balanceKobo: 0,
      });

      await tx.insert(notifications).values({
        userId: created.id,
        title: 'Welcome to SmartVarfy',
        message: 'Your account and NGN wallet are ready. Verify your email or phone and fund your wallet to begin authorized NIN or BVN checks.',
        type: 'info',
      });

      return created;
    });

    const { token } = await createSession(newUser.id, req);
    setSessionCookie(res, token);

    await writeAuditLog({
      actorUserId: newUser.id,
      actorRole: 'customer',
      action: 'auth.register',
      resourceType: 'user',
      resourceId: newUser.id,
      details: { email: newUser.email },
      req,
    });

    const verifyToken = signEmailVerifyToken(newUser.id, newUser.email);
    const verifyUrl = `${getAppOrigin(req)}/api/auth/verify-email?token=${encodeURIComponent(verifyToken)}`;
    const emailTemplate = buildVerificationEmail({
      fullName: newUser.fullName,
      otpCode,
      verifyUrl,
    });
    const mailResult = await sendEmail({
      to: newUser.email,
      ...emailTemplate,
    });
    const showPreview = !mailResult.delivered && process.env['NODE_ENV'] !== 'production';

    res.status(201).json({
      token,
      user: newUser,
      emailDelivered: mailResult.delivered,
      ...(showPreview ? { previewVerificationCode: otpCode, previewVerificationUrl: verifyUrl } : {}),
    });
  } catch (error) {
    console.error('Registration error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

// Login (Customers & Administrators)
router.post('/login', authLimiter, async (req, res) => {
  try {
    await ensureSystemSeeded();
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
      return;
    }

    const emailLower = parsed.data.email.toLowerCase();
    const [user] = await db.select().from(users).where(eq(users.email, emailLower)).limit(1);
    if (!user) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    if (user.accountStatus === 'suspended') {
      res.status(403).json({ error: 'This account is suspended. Please contact support.' });
      return;
    }

    const now = new Date();
    const previousLoginAt = user.lastLoginAt ? user.lastLoginAt.toISOString() : null;
    await db.update(users).set({ lastLoginAt: now }).where(eq(users.id, user.id));

    if (user.accountRole === 'admin') {
      await db.update(admins).set({ lastLoginAt: now }).where(eq(admins.userId, user.id));
    }

    const { token } = await createSession(user.id, req);
    setSessionCookie(res, token);

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.accountRole,
      action: 'auth.login',
      resourceType: 'session',
      resourceId: user.id,
      details: { email: user.email },
      req,
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        companyName: user.companyName,
        accountRole: user.accountRole,
        accountStatus: user.accountStatus,
        emailVerified: user.emailVerified,
        phoneVerified: user.phoneVerified,
        hasTransactionPin: Boolean(user.transactionPinHash),
        lastLoginAt: previousLoginAt || now.toISOString(),
      },
    });
  } catch (error) {
    console.error('Login error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Sign-in failed. Please try again.' });
  }
});

// Logout
router.post('/logout', async (req: AuthRequest, res) => {
  try {
    const authHeader = req.headers.authorization;
    const tokenFromBearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const cookies = req.headers.cookie || '';
    const match = cookies.match(/(?:^|;\s*)nt_session=([^;]+)/);
    const tokenFromCookie = match ? decodeURIComponent(match[1]) : null;
    const extracted = extractRequestToken(req);

    const tokensToRevoke = new Set(
      [tokenFromBearer, tokenFromCookie, extracted.token].filter((t): t is string => Boolean(t)),
    );
    for (const token of tokensToRevoke) {
      await revokeSession(token);
    }
    clearSessionCookie(res);
    res.json({ success: true });
  } catch (error) {
    console.error('Logout error:', error instanceof Error ? error.message : 'unknown');
    clearSessionCookie(res);
    res.json({ success: true });
  }
});

// Current authenticated session
router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    // Slide the 400-day HttpOnly cookie forward on visit/reload so active users stay signed in until manual logout
    if (req.authSource === 'cookie' && req.authToken) {
      setSessionCookie(res, req.authToken);
    }
    const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, user.id)).limit(1);
    const [{ value: unreadNotifications }] = await db
      .select({ value: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false)));

    res.json({
      user,
      wallet: wallet
        ? {
            id: wallet.id,
            currency: wallet.currency,
            balanceKobo: wallet.balanceKobo,
            totalFundedKobo: wallet.totalFundedKobo,
            totalSpentKobo: wallet.totalSpentKobo,
          }
        : { currency: 'NGN', balanceKobo: 0, totalFundedKobo: 0, totalSpentKobo: 0 },
      unreadNotifications: Number(unreadNotifications),
    });
  } catch (error) {
    console.error('Fetch /me error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load account details.' });
  }
});

// Update profile
router.patch('/profile', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    fullName: z.string().trim().min(2).max(120),
    phone: z.string().trim().max(25),
    companyName: z.string().trim().max(120).optional().default(''),
    profilePictureDataUrl: z.union([
      z.string().max(700_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, 'Use a JPG, PNG, or WebP image under 500 KB.'),
      z.literal(''),
      z.null(),
    ]).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
    return;
  }

  try {
    const userId = req.authUser!.id;
    const [updated] = await db
      .update(users)
      .set({
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        companyName: parsed.data.companyName,
        ...(parsed.data.profilePictureDataUrl !== undefined ? { profilePictureDataUrl: parsed.data.profilePictureDataUrl || null } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        phone: users.phone,
        companyName: users.companyName,
        profilePictureDataUrl: users.profilePictureDataUrl,
        accountRole: users.accountRole,
        emailVerified: users.emailVerified,
        phoneVerified: users.phoneVerified,
      });

    await writeAuditLog({
      actorUserId: userId,
      actorRole: req.authUser!.accountRole,
      action: 'profile.updated',
      resourceType: 'user',
      resourceId: userId,
      req,
    });

    res.json({ user: updated });
  } catch (error) {
    console.error('Profile update failed:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Could not update profile.' });
  }
});

// Change password
router.post('/change-password', requireAuth, authLimiter, async (req: AuthRequest, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
    return;
  }

  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.authUser!.id)).limit(1);
    if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const newHash = await hashPassword(parsed.data.newPassword);
    await db.update(users).set({ passwordHash: newHash, updatedAt: new Date() }).where(eq(users.id, user.id));
    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.accountRole,
      action: 'auth.password_changed',
      resourceType: 'user',
      resourceId: user.id,
      req,
    });
    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Change password error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Could not update password.' });
  }
});

// Set or Change 4-digit Transaction PIN (scrypt-hashed, never stored raw)
router.post('/pin', requireAuth, authLimiter, async (req: AuthRequest, res) => {
  const schema = z.object({
    newPin: z.string().trim().regex(/^\d{4}$/, 'Transaction PIN must be exactly 4 digits.'),
    currentPin: z.string().trim().optional().default(''),
    currentPassword: z.string().optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter a valid 4-digit PIN.' });
    return;
  }

  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.authUser!.id)).limit(1);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (user.transactionPinHash) {
      const pinOk =
        parsed.data.currentPin && (await verifyPassword(parsed.data.currentPin, user.transactionPinHash));
      const pwOk =
        parsed.data.currentPassword && (await verifyPassword(parsed.data.currentPassword, user.passwordHash));
      if (!pinOk && !pwOk) {
        res.status(400).json({ error: 'Enter your current 4-digit PIN or account password to change your PIN.' });
        return;
      }
    } else {
      if (!parsed.data.currentPassword || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
        res.status(400).json({ error: 'Confirm your account password to create your 4-digit Transaction PIN.' });
        return;
      }
    }

    const pinHash = await hashPassword(parsed.data.newPin);
    await db
      .update(users)
      .set({ transactionPinHash: pinHash, updatedAt: new Date() })
      .where(eq(users.id, user.id));

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.accountRole,
      action: user.transactionPinHash ? 'auth.pin_changed' : 'auth.pin_created',
      resourceType: 'user',
      resourceId: user.id,
      req,
    });

    res.json({
      success: true,
      hasTransactionPin: true,
      message: user.transactionPinHash
        ? 'Your 4-digit Transaction PIN has been updated.'
        : 'Your 4-digit Transaction PIN is now active.',
    });
  } catch (error) {
    console.error('Set PIN error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Could not save Transaction PIN.' });
  }
});

// Request email verification code AND clickable verification link
router.post('/request-verification-code', requireAuth, authLimiter, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const otp = generateNumericOtp(6);
    const expiresAt = new Date(Date.now() + 20 * 60 * 1000);
    await db
      .update(users)
      .set({
        verificationCodeHash: hashToken(otp),
        verificationCodeExpiresAt: expiresAt,
        updatedAt: new Date(),
      })
      .where(eq(users.id, authUser.id));

    const verifyToken = signEmailVerifyToken(authUser.id, authUser.email);
    const verifyUrl = `${getAppOrigin(req)}/api/auth/verify-email?token=${encodeURIComponent(verifyToken)}`;
    const emailTemplate = buildVerificationEmail({
      fullName: authUser.fullName,
      otpCode: otp,
      verifyUrl,
    });
    const mailResult = await sendEmail({
      to: authUser.email,
      ...emailTemplate,
    });
    const mailStatus = getMailConfigStatus();
    const showPreview = !mailResult.delivered && process.env['NODE_ENV'] !== 'production';

    res.json({
      delivered: mailResult.delivered,
      mailConfigured: mailStatus.configured,
      provider: mailResult.provider,
      message: mailResult.delivered
        ? `Verification code and link sent to ${authUser.email}. Check your inbox and spam folder.`
        : mailResult.reason
          ? `${mailResult.reason} Use the preview code or verification link below while email delivery is being connected.`
          : 'Unable to deliver email right now.',
      ...(showPreview ? { previewVerificationCode: otp, previewVerificationUrl: verifyUrl } : {}),
    });
  } catch (error) {
    console.error('OTP request error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to send verification code.' });
  }
});

// Clickable Email Verification Link handler
router.get('/verify-email', async (req, res) => {
  const token = String(req.query.token || '').trim();
  const payload = verifyEmailToken(token);
  if (!payload) {
    res.status(400).type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SmartVarfy — Link Expired</title></head><body style="font-family:sans-serif;background:#F3F6F4;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px"><div style="background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:32px;max-width:420px;text-align:center"><h1 style="color:#991b1b;font-size:20px;margin:0 0 10px">Verification Link Invalid or Expired</h1><p style="color:#475569;font-size:14px;line-height:1.5">Please return to SmartVarfy and request a new verification email.</p><a href="/" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#0D5C2F;color:#fff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600">Return to SmartVarfy</a></div></body></html>`);
    return;
  }

  try {
    await db
      .update(users)
      .set({
        emailVerified: true,
        verificationCodeHash: null,
        verificationCodeExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(and(eq(users.id, payload.uid), eq(users.email, payload.email)));

    res.status(200).type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SmartVarfy — Email Verified</title></head><body style="font-family:sans-serif;background:#F3F6F4;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px"><div style="background:#fff;border:1px solid #C6E0D0;border-radius:14px;padding:32px;max-width:420px;text-align:center"><h1 style="color:#083D1F;font-size:22px;margin:0 0 10px">Email Verified</h1><p style="color:#334155;font-size:14px;line-height:1.5">Your email address is now verified on SmartVarfy. You can close this tab or continue to your dashboard.</p><a href="/" style="display:inline-block;margin-top:18px;padding:11px 22px;background:#0D5C2F;color:#fff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600">Open SmartVarfy</a></div></body></html>`);
  } catch (error) {
    console.error('Verify email link error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).send('Unable to verify email right now.');
  }
});

// Verify email/phone OTP
router.post('/verify-code', requireAuth, authLimiter, async (req: AuthRequest, res) => {
  const schema = z.object({
    code: z.string().trim().length(6, 'Enter the 6-digit verification code.'),
    channel: z.enum(['email', 'phone']).default('email'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid verification code.' });
    return;
  }

  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.authUser!.id)).limit(1);
    if (
      !user ||
      !user.verificationCodeHash ||
      !user.verificationCodeExpiresAt ||
      user.verificationCodeExpiresAt < new Date()
    ) {
      res.status(400).json({ error: 'Verification code expired. Please request a new code.' });
      return;
    }

    if (!safeTimingEqual(hashToken(parsed.data.code), user.verificationCodeHash)) {
      res.status(400).json({ error: 'Incorrect verification code.' });
      return;
    }

    await db
      .update(users)
      .set({
        emailVerified: parsed.data.channel === 'email' ? true : user.emailVerified,
        phoneVerified: parsed.data.channel === 'phone' ? true : user.phoneVerified,
        verificationCodeHash: null,
        verificationCodeExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    res.json({ success: true, message: `${parsed.data.channel === 'email' ? 'Email' : 'Phone'} verified.` });
  } catch (error) {
    console.error('Verify OTP error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Could not verify code.' });
  }
});

// Forgot Password
router.post('/forgot-password', authLimiter, async (req, res) => {
  const schema = z.object({ email: z.string().trim().email() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  try {
    const emailLower = parsed.data.email.toLowerCase();
    const [user] = await db
      .select({ id: users.id, fullName: users.fullName, email: users.email })
      .from(users)
      .where(eq(users.email, emailLower))
      .limit(1);
    let previewResetToken: string | undefined;
    let delivered = false;
    if (user) {
      const rawToken = generateSecureToken(20);
      await db
        .update(users)
        .set({
          resetTokenHash: hashToken(rawToken),
          resetTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
        })
        .where(eq(users.id, user.id));

      const template = buildPasswordResetEmail({
        fullName: user.fullName,
        resetToken: rawToken,
      });
      const mailRes = await sendEmail({ to: user.email, ...template });
      delivered = mailRes.delivered;
      if (!mailRes.delivered && process.env['NODE_ENV'] !== 'production') {
        previewResetToken = rawToken;
      }
    }

    const mailConfigured = getMailConfigStatus().configured;
    res.json({
      delivered,
      mailConfigured,
      message: mailConfigured
        ? 'If an account matches that email, password reset instructions have been sent.'
        : 'Email delivery (SMTP/Resend) is not yet configured on the server. If an account matches, the reset token is shown below for preview testing.',
      ...(previewResetToken ? { previewResetToken } : {}),
    });
  } catch (error) {
    console.error('Forgot password error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

// Reset Password
router.post('/reset-password', authLimiter, async (req, res) => {
  const schema = z.object({
    token: z.string().trim().min(10),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
    return;
  }

  try {
    const tokenHash = hashToken(parsed.data.token);
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.resetTokenHash, tokenHash), gt(users.resetTokenExpiresAt, new Date())))
      .limit(1);

    if (!user) {
      res.status(400).json({ error: 'Reset token is invalid or has expired.' });
      return;
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          passwordHash,
          resetTokenHash: null,
          resetTokenExpiresAt: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));
      await tx.delete(sessions).where(eq(sessions.userId, user.id));
    });

    res.json({ success: true, message: 'Your password has been reset. Please sign in.' });
  } catch (error) {
    console.error('Reset password error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

export default router;
