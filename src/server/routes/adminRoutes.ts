import { Router } from 'express';
import { and, asc, desc, eq, ilike, inArray, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  admins,
  apiConfigurations,
  apiRequestLogs,
  auditLogs,
  notifications,
  paymentTransactions,
  permissions,
  rolePermissions,
  roles,
  users,
  verificationRequests,
  verificationServices,
  wallets,
  walletTransactions,
} from '../../db/schema.ts';
import { ensureSystemSeeded } from '../../db/seed.ts';
import { requireAdmin, type AuthRequest } from '../auth.ts';
import { createNotification, writeAuditLog } from '../audit.ts';
import { encryptSecret, generateReference, hashPassword, isPersistentEncryptionKeyConfigured } from '../crypto.ts';
import { getPaystackConfig } from '../paymentAdapter.ts';
import {
  fetchLiveProviderBalance,
  getActiveProviderConfig,
  probeMappedProviderRoutes,
  runProviderHealthCheck,
  validateProviderBaseUrl,
} from '../verificationAdapter.ts';
import {
  THEME_PRESETS,
  loadSiteTheme,
  saveSiteTheme,
  siteThemeUpdateSchema,
} from '../siteTheme.ts';

const router = Router();

// Admin Overview KPIs & Daily Chart Statistics
router.get('/overview', requireAdmin('overview:read'), async (_req, res) => {
  try {
    await ensureSystemSeeded();

    const [userStats] = await db
      .select({
        totalCustomers: sql<number>`count(*) filter (where ${users.accountRole} = 'customer')::int`,
        activeCustomers: sql<number>`count(*) filter (where ${users.accountRole} = 'customer' and ${users.accountStatus} = 'active')::int`,
        suspendedCustomers: sql<number>`count(*) filter (where ${users.accountRole} = 'customer' and ${users.accountStatus} = 'suspended')::int`,
      })
      .from(users);

    const [verStats] = await db
      .select({
        totalVerifications: sql<number>`count(*)::int`,
        succeeded: sql<number>`count(*) filter (where ${verificationRequests.status} = 'succeeded')::int`,
        failed: sql<number>`count(*) filter (where ${verificationRequests.status} = 'failed')::int`,
        pending: sql<number>`count(*) filter (where ${verificationRequests.status} in ('pending','processing','needs_reconciliation'))::int`,
        revenueKobo: sql<number>`coalesce(sum(${verificationRequests.amountChargedKobo}) filter (where ${verificationRequests.status} = 'succeeded'), 0)::int`,
      })
      .from(verificationRequests);

    const [fundingStats] = await db
      .select({
        totalFundedKobo: sql<number>`coalesce(sum(${paymentTransactions.amountKobo}) filter (where ${paymentTransactions.status} = 'verified'), 0)::int`,
        totalWalletLiabilityKobo: sql<number>`(select coalesce(sum(balance_kobo), 0)::int from wallets)`,
      })
      .from(paymentTransactions);

    const dailyRows = await db.execute(sql`
      SELECT
        to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
        count(*)::int AS total,
        count(*) filter (where status = 'succeeded')::int AS succeeded,
        coalesce(sum(amount_charged_kobo) filter (where status = 'succeeded'), 0)::int AS revenue_kobo
      FROM verification_requests
      WHERE created_at >= now() - interval '14 days'
      GROUP BY 1
      ORDER BY 1 ASC
    `);

    const provider = await getActiveProviderConfig();

    res.json({
      overview: {
        ...userStats,
        ...verStats,
        ...fundingStats,
        providerEnvironment: provider.environment,
        providerName: provider.providerName,
      },
      dailySeries: dailyRows.rows,
    });
  } catch (error) {
    console.error('Admin overview error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

// Accounts List & Search (includes both customers and admins so admin can inspect/adjust any balance)
router.get('/customers', requireAdmin('customers:manage'), async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const roleFilter = String(req.query.role || 'all').trim().toLowerCase();

    const conditions = [];
    if (roleFilter === 'customer' || roleFilter === 'admin') {
      conditions.push(sql`${users.accountRole} = ${roleFilter}`);
    }
    if (q) {
      conditions.push(
        sql`(${users.email} ILIKE ${`%${q}%`} OR ${users.fullName} ILIKE ${`%${q}%`} OR ${users.phone} ILIKE ${`%${q}%`})`,
      );
    }

    const whereClause =
      conditions.length > 0 ? sql.join(conditions, sql` AND `) : undefined;

    const baseQuery = db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        companyName: users.companyName,
        accountRole: users.accountRole,
        accountStatus: users.accountStatus,
        emailVerified: users.emailVerified,
        balanceKobo: sql<number>`coalesce(${wallets.balanceKobo}, 0)::int`,
        totalSpentKobo: sql<number>`coalesce(${wallets.totalSpentKobo}, 0)::int`,
        createdAt: users.createdAt,
      })
      .from(users)
      .leftJoin(wallets, eq(users.id, wallets.userId));

    const customers = whereClause
      ? await baseQuery.where(whereClause).orderBy(desc(users.createdAt)).limit(150)
      : await baseQuery.orderBy(desc(users.createdAt)).limit(150);

    res.json({ customers });
  } catch (error) {
    console.error('Admin customers error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load accounts.' });
  }
});

// Admin Adjust / Edit Account Coin (NGN Wallet) Balance atomically
router.post('/customers/:id/wallet-adjust', requireAdmin('finance:manage'), async (req: AuthRequest, res) => {
  const schema = z.object({
    mode: z.enum(['credit', 'debit', 'set']),
    amountNaira: z.number().finite().min(0, 'Amount cannot be negative.').max(50_000_000, 'Maximum single adjustment is ₦50,000,000.'),
    reason: z.string().trim().min(3, 'Provide a brief reason for this balance update.').max(200),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid balance adjustment input.' });
    return;
  }

  try {
    const targetUserId = Number(req.params.id);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      res.status(400).json({ error: 'Invalid account ID.' });
      return;
    }

    const inputKobo = Math.round(parsed.data.amountNaira * 100);
    if ((parsed.data.mode === 'credit' || parsed.data.mode === 'debit') && inputKobo <= 0) {
      res.status(400).json({ error: 'Enter an amount greater than ₦0 for credit or debit adjustments.' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [targetUser] = await tx
        .select({ id: users.id, email: users.email, fullName: users.fullName })
        .from(users)
        .where(eq(users.id, targetUserId))
        .limit(1);

      if (!targetUser) {
        return { ok: false as const, error: 'Account not found.', status: 404 };
      }

      // Ensure wallet row exists before locking
      await tx
        .insert(wallets)
        .values({ userId: targetUserId, currency: 'NGN', balanceKobo: 0 })
        .onConflictDoNothing({ target: wallets.userId });

      const locked = await tx.execute(
        sql`SELECT id, balance_kobo FROM wallets WHERE user_id = ${targetUserId} FOR UPDATE`,
      );
      const wRow = locked.rows[0] as { id: number; balance_kobo: number };
      const beforeKobo = wRow.balance_kobo;

      let afterKobo: number;
      if (parsed.data.mode === 'credit') {
        afterKobo = beforeKobo + inputKobo;
      } else if (parsed.data.mode === 'debit') {
        afterKobo = beforeKobo - inputKobo;
      } else {
        afterKobo = inputKobo;
      }

      if (afterKobo < 0) {
        return {
          ok: false as const,
          error: `Insufficient balance to deduct ₦${(inputKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}. Current balance is ₦${(beforeKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}.`,
          status: 400,
        };
      }

      const deltaKobo = afterKobo - beforeKobo;
      if (deltaKobo === 0) {
        return {
          ok: true as const,
          unchanged: true,
          targetUser,
          beforeKobo,
          afterKobo,
          deltaKobo: 0,
        };
      }

      await tx
        .update(wallets)
        .set({
          balanceKobo: afterKobo,
          version: sql`${wallets.version} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, wRow.id));

      const txType: 'credit' | 'debit' = deltaKobo >= 0 ? 'credit' : 'debit';
      const ref = generateReference('WAL');
      await tx.insert(walletTransactions).values({
        walletId: wRow.id,
        userId: targetUserId,
        reference: ref,
        type: txType,
        category: 'adjustment',
        amountKobo: Math.abs(deltaKobo),
        balanceBeforeKobo: beforeKobo,
        balanceAfterKobo: afterKobo,
        status: 'completed',
        description: `Admin balance ${parsed.data.mode} (${parsed.data.reason})`,
        metadataJson: {
          adjustedByAdminUserId: req.authUser!.id,
          mode: parsed.data.mode,
          reason: parsed.data.reason,
        },
      });

      return {
        ok: true as const,
        unchanged: false,
        targetUser,
        beforeKobo,
        afterKobo,
        deltaKobo,
        txRef: ref,
      };
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    if (!result.unchanged) {
      await createNotification({
        userId: targetUserId,
        title: result.deltaKobo > 0 ? 'Wallet Credited by Admin' : 'Wallet Adjusted by Admin',
        message: `Your SmartVarfy balance was updated from ₦${(result.beforeKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })} to ₦${(result.afterKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}. Reason: ${parsed.data.reason}`,
        type: result.deltaKobo > 0 ? 'success' : 'warning',
      });

      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorRole: req.authUser!.admin?.roleName || 'admin',
        action: 'wallet.balance_adjusted',
        resourceType: 'wallet',
        resourceId: String(targetUserId),
        details: {
          targetEmail: result.targetUser.email,
          mode: parsed.data.mode,
          beforeKobo: result.beforeKobo,
          afterKobo: result.afterKobo,
          deltaKobo: result.deltaKobo,
          reason: parsed.data.reason,
        },
        req,
      });
    }

    res.json({
      success: true,
      balanceKobo: result.afterKobo,
      beforeKobo: result.beforeKobo,
      deltaKobo: result.deltaKobo,
      message: result.unchanged
        ? `Balance for ${result.targetUser.email} is already ₦${(result.afterKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}.`
        : `Updated ${result.targetUser.email} balance to ₦${(result.afterKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}.`,
    });
  } catch (error) {
    console.error('Admin wallet adjust error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to update wallet balance.' });
  }
});

// Suspend / Activate Customer
router.patch('/customers/:id/status', requireAdmin('customers:manage'), async (req: AuthRequest, res) => {
  const schema = z.object({ status: z.enum(['active', 'suspended']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Status must be active or suspended.' });
    return;
  }

  try {
    const customerId = Number(req.params.id);
    if (!Number.isInteger(customerId)) {
      res.status(400).json({ error: 'Invalid customer ID.' });
      return;
    }

    const [updated] = await db
      .update(users)
      .set({ accountStatus: parsed.data.status, updatedAt: new Date() })
      .where(sql`${users.id} = ${customerId} AND ${users.accountRole} = 'customer'`)
      .returning({ id: users.id, email: users.email, accountStatus: users.accountStatus });

    if (!updated) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: `customer.${parsed.data.status}`,
      resourceType: 'user',
      resourceId: customerId,
      details: { email: updated.email },
      req,
    });

    res.json({ customer: updated });
  } catch (error) {
    console.error('Customer status update error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to update customer status.' });
  }
});

// Customer Transactions Inspection
router.get('/customers/:id/transactions', requireAdmin('customers:manage'), async (req, res) => {
  try {
    const customerId = Number(req.params.id);
    if (!Number.isInteger(customerId)) {
      res.status(400).json({ error: 'Invalid customer ID.' });
      return;
    }
    const transactions = await db
      .select()
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, customerId))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(50);
    res.json({ transactions });
  } catch (error) {
    console.error('Admin customer tx error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load customer transactions.' });
  }
});

// Verifications Management (masked identifiers only — no raw NIN/BVN exposure!)
router.get('/verifications', requireAdmin('verifications:read'), async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const category = String(req.query.category || '').trim().toUpperCase();
    const status = String(req.query.status || '').trim().toLowerCase();

    const rows = await db
      .select({
        id: verificationRequests.id,
        reference: verificationRequests.reference,
        customerEmail: users.email,
        customerName: users.fullName,
        serviceName: verificationServices.name,
        serviceCategory: verificationServices.category,
        maskedIdentifier: verificationRequests.maskedIdentifier,
        status: verificationRequests.status,
        environment: verificationRequests.environment,
        amountChargedKobo: verificationRequests.amountChargedKobo,
        providerStatus: verificationRequests.providerStatus,
        errorCode: verificationRequests.errorCode,
        createdAt: verificationRequests.createdAt,
      })
      .from(verificationRequests)
      .innerJoin(users, eq(verificationRequests.userId, users.id))
      .innerJoin(verificationServices, eq(verificationRequests.serviceId, verificationServices.id))
      .where(
        q
          ? or(
              ilike(verificationRequests.reference, `%${q}%`),
              ilike(users.email, `%${q}%`),
            )
          : undefined,
      )
      .orderBy(desc(verificationRequests.createdAt))
      .limit(150);

    const filtered = rows.filter((r) => {
      if (category && category !== 'ALL' && r.serviceCategory !== category) return false;
      if (status && status !== 'all') {
        if (status === 'pending') {
          if (!['pending', 'processing', 'needs_reconciliation'].includes(r.status)) return false;
        } else if (r.status !== status) {
          return false;
        }
      }
      return true;
    });

    res.json({ verifications: filtered });
  } catch (error) {
    console.error('Admin verifications error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load verification requests.' });
  }
});

// Admin manual resolution of pending / needs_reconciliation verification requests
router.post('/verifications/:reference/resolve', requireAdmin('verifications:read'), async (req: AuthRequest, res) => {
  const schema = z.object({
    action: z.enum(['approve', 'fail']),
    note: z.string().trim().max(240).optional(),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid resolution request.' });
    return;
  }

  const ref = String(req.params.reference || '').trim();
  if (!ref) {
    res.status(400).json({ error: 'Missing verification reference.' });
    return;
  }

  try {
    const [verReq] = await db
      .select()
      .from(verificationRequests)
      .where(eq(verificationRequests.reference, ref))
      .limit(1);

    if (!verReq) {
      res.status(404).json({ error: 'Verification request not found.' });
      return;
    }

    if (!['pending', 'processing', 'needs_reconciliation'].includes(verReq.status)) {
      res.status(409).json({ error: `Request is already ${verReq.status}.` });
      return;
    }

    const isApprove = parsed.data.action === 'approve';
    const nextStatus = isApprove ? 'succeeded' : 'failed';
    const note =
      parsed.data.note?.trim() ||
      (isApprove ? 'Approved by admin review.' : 'Marked failed by admin review.');

    await db
      .update(verificationRequests)
      .set({
        status: nextStatus,
        providerStatus: isApprove ? 'ADMIN_APPROVED' : 'ADMIN_FAILED',
        errorMessage: isApprove ? null : note,
        completedAt: new Date(),
      })
      .where(eq(verificationRequests.id, verReq.id));

    await createNotification({
      userId: verReq.userId,
      title: isApprove ? 'Admin Update: Request Approved' : 'Admin Update: Request Closed',
      message: `Reference ${verReq.reference} was marked ${isApprove ? 'approved' : 'failed'} by admin. ${note}`,
      type: isApprove ? 'success' : 'warning',
    });

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: isApprove ? 'verification.admin_approved' : 'verification.admin_failed',
      resourceType: 'verification_request',
      resourceId: verReq.reference,
      details: { previousStatus: verReq.status, nextStatus, note },
      req,
    });

    res.json({
      ok: true,
      reference: verReq.reference,
      status: nextStatus,
      message: isApprove
        ? `Verification ${verReq.reference} approved.`
        : `Verification ${verReq.reference} marked failed.`,
    });
  } catch (error) {
    console.error('Admin resolve verification error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to update verification status.' });
  }
});

// Pricing & Services Management
router.get('/services', requireAdmin('pricing:manage'), async (_req, res) => {
  try {
    await ensureSystemSeeded();
    const services = await db.select().from(verificationServices).orderBy(asc(verificationServices.sortOrder));
    res.json({ services });
  } catch (error) {
    console.error('Admin services error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load services.' });
  }
});

router.patch('/services/:id', requireAdmin('pricing:manage'), async (req: AuthRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().min(4).max(400).optional(),
    baseCostNaira: z.number().min(0).max(500_000).optional(),
    priceNaira: z.number().min(0).max(500_000).optional(),
    isEnabled: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service pricing data.' });
    return;
  }

  try {
    const serviceId = Number(req.params.id);
    const [existing] = await db.select().from(verificationServices).where(eq(verificationServices.id, serviceId)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }

    const baseCostKobo = parsed.data.baseCostNaira !== undefined ? Math.round(parsed.data.baseCostNaira * 100) : existing.baseCostKobo;
    const priceKobo = parsed.data.priceNaira !== undefined ? Math.round(parsed.data.priceNaira * 100) : existing.priceKobo;
    const marginPercent = baseCostKobo > 0 ? Math.round(((priceKobo - baseCostKobo) / baseCostKobo) * 100) : 0;

    const [updated] = await db
      .update(verificationServices)
      .set({
        name: parsed.data.name ?? existing.name,
        description: parsed.data.description ?? existing.description,
        baseCostKobo,
        priceKobo,
        marginPercent,
        isEnabled: parsed.data.isEnabled ?? existing.isEnabled,
        updatedAt: new Date(),
      })
      .where(eq(verificationServices.id, serviceId))
      .returning();

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: 'service.pricing_updated',
      resourceType: 'verification_service',
      resourceId: existing.code,
      details: { baseCostKobo, priceKobo, marginPercent, isEnabled: updated.isEnabled },
      req,
    });

    res.json({ service: updated });
  } catch (error) {
    console.error('Update service error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to update service pricing.' });
  }
});

// API Configuration (Hubbu Verification API + Paystack Payments; never returns secret keys!)
router.get('/api-config', requireAdmin('api_config:manage'), async (req, res) => {
  try {
    await ensureSystemSeeded();
    const [row] = await db.select().from(apiConfigurations).orderBy(desc(apiConfigurations.id)).limit(1);
    const active = await getActiveProviderConfig();
    const paystack = await getPaystackConfig();

    const [{ value: totalCalls }] = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(apiRequestLogs);
    const [{ value: errorCalls }] = await db
      .select({ value: sql<number>`count(*) filter (where ${apiRequestLogs.errorCode} is not null)::int` })
      .from(apiRequestLogs);

    const origin =
      process.env['APP_URL']?.trim().replace(/\/+$/, '') ||
      `${req.protocol}://${req.get('host')}`;

    res.json({
      config: {
        providerName: active.providerName || 'Hubbu',
        baseUrl: active.baseUrl,
        environment: active.environment,
        configuredEnvironment: row?.environment || active.environment,
        hasApiKey: Boolean(active.apiKey),
        apiKeyMasked: active.apiKeyLast4 ? `••••••••••••${active.apiKeyLast4}` : 'Not configured',
        apiKeyNeedsResave: active.keyNeedsResave,
        encryptionKeyConfigured: active.encryptionKeyConfigured,
        keySource: active.source,
        authHeaderType: active.authHeaderType,
        authHeaderName: active.authHeaderName,
        endpointMappings: active.endpointMappings,
        timeoutMs: active.timeoutMs,
        maxRetries: active.maxRetries,
        paymentGatewayProvider: 'paystack',
        hasPaystackKey: paystack.hasSecretKey,
        paystackKeyMasked: paystack.secretKeyLast4 ? `••••••••••••${paystack.secretKeyLast4}` : 'Not configured',
        paystackKeyNeedsResave: paystack.keyNeedsResave,
        paystackKeySource: paystack.source,
        paystackMode: paystack.mode,
        paystackWebhookUrl: `${origin}/api/webhooks/payments`,
        isEnabled: active.isEnabled,
        lastHealthStatus: row?.lastHealthStatus || 'mock_mode',
        lastHealthMessage: row?.lastHealthMessage || '',
        lastHealthCheckedAt: row?.lastHealthCheckedAt || null,
      },
      stats: {
        totalCalls: Number(totalCalls),
        errorCalls: Number(errorCalls),
      },
    });
  } catch (error) {
    console.error('Get API config error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load API configuration.' });
  }
});

router.put('/api-config', requireAdmin('api_config:manage'), async (req: AuthRequest, res) => {
  const schema = z.object({
    providerName: z.string().trim().min(2).max(120).optional().default('Hubbu'),
    baseUrl: z.string().trim().max(300),
    environment: z.enum(['mock', 'sandbox', 'live']),
    apiSecretKey: z.string().trim().max(500).optional().default(''),
    paystackSecretKey: z.string().trim().max(500).optional().default(''),
    authHeaderType: z.enum(['bearer', 'x-api-key', 'api-key', 'custom']).optional().default('bearer'),
    authHeaderName: z.string().trim().max(60).optional().default('Authorization'),
    endpointMappings: z
      .record(
        z.string(),
        z.object({
          path: z.string().trim().max(200),
          method: z.enum(['POST', 'GET']).optional().default('POST'),
          fieldMap: z.record(z.string(), z.string()).optional(),
        }),
      )
      .optional()
      .default({}),
    timeoutMs: z.number().int().min(3000).max(30000),
    maxRetries: z.number().int().min(0).max(2),
    paymentGatewayProvider: z.literal('paystack').optional().default('paystack'),
    isEnabled: z.boolean(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid API configuration.' });
    return;
  }

  try {
    // Never accept a provider secret that would be encrypted with the temporary
    // process-local fallback. The user must configure a persistent backend key first.
    if ((parsed.data.apiSecretKey || parsed.data.paystackSecretKey) && !isPersistentEncryptionKeyConfigured()) {
      res.status(503).json({
        error: 'Secret keys were not saved. Configure a persistent ENCRYPTION_KEY in the backend runtime, restart the backend, then save the key again.',
        code: 'PERSISTENT_ENCRYPTION_KEY_REQUIRED',
      });
      return;
    }

    const urlCheck = validateProviderBaseUrl(parsed.data.baseUrl);
    if (!urlCheck.valid) {
      res.status(400).json({ error: urlCheck.reason || 'Invalid Hubbu API base URL.' });
      return;
    }

    const [existing] = await db.select().from(apiConfigurations).orderBy(desc(apiConfigurations.id)).limit(1);
    const existingMappings =
      existing?.endpointMappingsJson &&
      typeof existing.endpointMappingsJson === 'object' &&
      !Array.isArray(existing.endpointMappingsJson)
        ? (existing.endpointMappingsJson as Record<string, unknown>)
        : {};
    const nextMappings: Record<string, unknown> = { ...(parsed.data.endpointMappings || {}) };
    for (const [key, value] of Object.entries(existingMappings)) {
      if (/^__.*__$/.test(key) && value !== undefined) {
        nextMappings[key] = value;
      }
    }

    const updateData: Record<string, unknown> = {
      providerName: parsed.data.providerName || 'Hubbu',
      baseUrl: urlCheck.normalized || '',
      environment: parsed.data.environment,
      authHeaderType: parsed.data.authHeaderType,
      authHeaderName: parsed.data.authHeaderName || 'Authorization',
      endpointMappingsJson: nextMappings,
      timeoutMs: parsed.data.timeoutMs,
      maxRetries: parsed.data.maxRetries,
      paymentGatewayProvider: 'paystack',
      isEnabled: parsed.data.isEnabled,
      updatedByAdminId: req.authUser!.admin!.adminId,
      updatedAt: new Date(),
    };

    if (parsed.data.apiSecretKey) {
      updateData.apiKeyEncrypted = encryptSecret(parsed.data.apiSecretKey);
      updateData.apiKeyLast4 = parsed.data.apiSecretKey.slice(-4);
    }

    if (parsed.data.paystackSecretKey) {
      updateData.paystackSecretKeyEncrypted = encryptSecret(parsed.data.paystackSecretKey);
      updateData.paystackSecretKeyLast4 = parsed.data.paystackSecretKey.slice(-4);
    }

    if (existing) {
      await db.update(apiConfigurations).set(updateData).where(eq(apiConfigurations.id, existing.id));
    } else {
      await db.insert(apiConfigurations).values(updateData as typeof apiConfigurations.$inferInsert);
    }

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: 'api_config.updated',
      resourceType: 'api_configuration',
      resourceId: 'hubbu_paystack',
      details: {
        environment: parsed.data.environment,
        hasBaseUrl: Boolean(urlCheck.normalized),
        updatedHubbuKey: Boolean(parsed.data.apiSecretKey),
        updatedPaystackKey: Boolean(parsed.data.paystackSecretKey),
        mappedEndpoints: Object.keys(parsed.data.endpointMappings || {}).length,
        isEnabled: parsed.data.isEnabled,
      },
      req,
    });

    res.json({
      success: true,
      message: 'Hubbu API and Paystack settings saved securely. Secret keys remain encrypted on the server.',
    });
  } catch (error) {
    console.error('Update API config error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to save API configuration.' });
  }
});

router.get('/hubbu/balance', requireAdmin('api_config:manage'), async (_req, res) => {
  try {
    const result = await fetchLiveProviderBalance();
    res.json(result);
  } catch (error) {
    console.error('Hubbu balance check error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ ok: false, message: 'Unable to check live Hubbu balance.' });
  }
});

router.post('/api-config/health-check', requireAdmin('api_config:manage'), async (_req, res) => {
  try {
    const result = await runProviderHealthCheck();
    const paystack = await getPaystackConfig();
    const paystackNote = paystack.hasSecretKey
      ? ' Paystack key is configured for wallet checkout & webhooks.'
      : ' Paystack key is not yet entered (wallet runs in sandbox mode).';
    const combinedMessage = `${result.message}${paystackNote}`;

    const [existing] = await db.select({ id: apiConfigurations.id }).from(apiConfigurations).orderBy(desc(apiConfigurations.id)).limit(1);
    if (existing) {
      await db
        .update(apiConfigurations)
        .set({
          lastHealthStatus: result.status,
          lastHealthMessage: combinedMessage,
          lastHealthCheckedAt: new Date(),
        })
        .where(eq(apiConfigurations.id, existing.id));
    }
    res.json({ health: { ...result, message: combinedMessage, paystackMode: paystack.mode } });
  } catch (error) {
    console.error('Health check error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to run API health check.' });
  }
});

router.post('/api-config/probe-routes', requireAdmin('api_config:manage'), async (req, res) => {
  const schema = z.object({
    endpointMappings: z
      .record(
        z.string(),
        z.object({
          path: z.string().trim().max(200),
          method: z.enum(['POST', 'GET']).optional().default('POST'),
        }),
      )
      .optional(),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid endpoint mapping payload.' });
    return;
  }

  try {
    const report = await probeMappedProviderRoutes(parsed.data.endpointMappings);
    if (!report.ok) {
      res.status(400).json({ error: 'Configure a valid HTTPS Hubbu API base URL first.' });
      return;
    }
    res.json(report);
  } catch (error) {
    console.error('Probe routes error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to check provider routes right now.' });
  }
});

// Financial Management & Refunds
router.get('/finance', requireAdmin('finance:manage'), async (_req, res) => {
  try {
    const transactions = await db
      .select({
        id: walletTransactions.id,
        reference: walletTransactions.reference,
        customerEmail: users.email,
        type: walletTransactions.type,
        category: walletTransactions.category,
        amountKobo: walletTransactions.amountKobo,
        status: walletTransactions.status,
        description: walletTransactions.description,
        createdAt: walletTransactions.createdAt,
      })
      .from(walletTransactions)
      .innerJoin(users, eq(walletTransactions.userId, users.id))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(120);

    const payments = await db
      .select({
        id: paymentTransactions.id,
        reference: paymentTransactions.reference,
        customerEmail: users.email,
        gateway: paymentTransactions.gateway,
        amountKobo: paymentTransactions.amountKobo,
        status: paymentTransactions.status,
        webhookVerified: paymentTransactions.webhookVerified,
        createdAt: paymentTransactions.createdAt,
      })
      .from(paymentTransactions)
      .innerJoin(users, eq(paymentTransactions.userId, users.id))
      .orderBy(desc(paymentTransactions.createdAt))
      .limit(100);

    res.json({ transactions, payments });
  } catch (error) {
    console.error('Admin finance error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load financial records.' });
  }
});

router.post('/finance/refund', requireAdmin('finance:manage'), async (req: AuthRequest, res) => {
  const schema = z.object({
    verificationReference: z.string().trim().min(5).max(80),
    reason: z.string().trim().min(4).max(200),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid refund request.' });
    return;
  }

  try {
    const [verReq] = await db
      .select()
      .from(verificationRequests)
      .where(eq(verificationRequests.reference, parsed.data.verificationReference))
      .limit(1);

    if (!verReq) {
      res.status(404).json({ error: 'Verification reference not found.' });
      return;
    }

    const idempotencyKey = `admin-refund:${verReq.reference}`;
    const result = await db.transaction(async (tx) => {
      const existingRefund = await tx
        .select({ id: walletTransactions.id })
        .from(walletTransactions)
        .where(eq(walletTransactions.idempotencyKey, idempotencyKey))
        .limit(1);
      if (existingRefund.length > 0) {
        return { error: 'This verification reference has already been refunded.' as const };
      }

      const locked = await tx.execute(
        sql`SELECT id, balance_kobo, total_spent_kobo FROM wallets WHERE user_id = ${verReq.userId} FOR UPDATE`,
      );
      const wRow = locked.rows[0] as { id: number; balance_kobo: number; total_spent_kobo: number };
      const after = wRow.balance_kobo + verReq.amountChargedKobo;

      await tx
        .update(wallets)
        .set({
          balanceKobo: after,
          totalSpentKobo: Math.max(0, wRow.total_spent_kobo - verReq.amountChargedKobo),
          version: sql`${wallets.version} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, wRow.id));

      await tx.insert(walletTransactions).values({
        walletId: wRow.id,
        userId: verReq.userId,
        reference: generateReference('REF'),
        idempotencyKey,
        type: 'refund',
        category: 'refund',
        amountKobo: verReq.amountChargedKobo,
        balanceBeforeKobo: wRow.balance_kobo,
        balanceAfterKobo: after,
        status: 'completed',
        description: `Admin refund (${verReq.reference}): ${parsed.data.reason}`,
      });

      return { refundedKobo: verReq.amountChargedKobo };
    });

    if ('error' in result) {
      res.status(409).json({ error: result.error });
      return;
    }

    await createNotification({
      userId: verReq.userId,
      title: 'Refund Issued',
      message: `₦${(result.refundedKobo / 100).toLocaleString('en-NG')} has been refunded for reference ${verReq.reference}.`,
      type: 'success',
    });

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: 'finance.refund_issued',
      resourceType: 'verification_request',
      resourceId: verReq.reference,
      details: { amountKobo: result.refundedKobo, reason: parsed.data.reason },
      req,
    });

    res.json({ success: true, refundedKobo: result.refundedKobo });
  } catch (error) {
    console.error('Admin refund error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to issue refund.' });
  }
});

// Export CSV Financial Report (safe formula-injection neutralization)
function csvEscape(val: unknown): string {
  const s = String(val ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

router.get('/finance/export.csv', requireAdmin('finance:manage'), async (_req, res) => {
  try {
    const rows = await db
      .select({
        reference: walletTransactions.reference,
        customerEmail: users.email,
        type: walletTransactions.type,
        category: walletTransactions.category,
        amountKobo: walletTransactions.amountKobo,
        status: walletTransactions.status,
        description: walletTransactions.description,
        createdAt: walletTransactions.createdAt,
      })
      .from(walletTransactions)
      .innerJoin(users, eq(walletTransactions.userId, users.id))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(1000);

    const header = ['Reference', 'Customer Email', 'Type', 'Category', 'Amount (NGN)', 'Status', 'Description', 'Timestamp'];
    const lines = [
      header.map(csvEscape).join(','),
      ...rows.map((r) =>
        [
          r.reference,
          r.customerEmail,
          r.type,
          r.category,
          (r.amountKobo / 100).toFixed(2),
          r.status,
          r.description,
          r.createdAt.toISOString(),
        ]
          .map(csvEscape)
          .join(','),
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="smartvarfy-financial-report.csv"');
    res.send(lines.join('\n'));
  } catch (error) {
    console.error('CSV export error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to export financial report.' });
  }
});

// Audit Logs & Redacted API Request Logs
router.get('/logs', requireAdmin('audit:read'), async (_req, res) => {
  try {
    const audits = await db
      .select({
        id: auditLogs.id,
        actorRole: auditLogs.actorRole,
        action: auditLogs.action,
        resourceType: auditLogs.resourceType,
        resourceId: auditLogs.resourceId,
        detailsRedacted: auditLogs.detailsRedacted,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(100);

    const apiLogs = await db
      .select()
      .from(apiRequestLogs)
      .orderBy(desc(apiRequestLogs.createdAt))
      .limit(100);

    res.json({ auditLogs: audits, apiRequestLogs: apiLogs });
  } catch (error) {
    console.error('Admin logs error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load logs.' });
  }
});

// Admin Notification Bell Feed
router.get('/notifications', requireAdmin(), async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: notifications.id,
        title: notifications.title,
        message: notifications.message,
        type: notifications.type,
        isRead: notifications.isRead,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .where(eq(notifications.userId, req.authUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(40);

    res.json({ ok: true, notifications: rows });
  } catch (error) {
    console.error('Admin notifications error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

router.post('/notifications/mark-read', requireAdmin(), async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.authUser!.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Admin mark notifications read error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to mark notifications as read.' });
  }
});

// Send Admin Message to a specific customer or all customers
router.post('/notifications/send', requireAdmin('customers:manage'), async (req: AuthRequest, res) => {
  const schema = z.object({
    target: z.enum(['all', 'single']),
    userId: z.coerce.number().int().positive().optional(),
    title: z.string().trim().min(2, 'Enter a short message title.').max(100),
    message: z.string().trim().min(4, 'Enter your message.').max(600),
    type: z.enum(['info', 'success', 'warning']).default('info'),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message payload.' });
    return;
  }

  try {
    const cleanTitle = /^message from admin/i.test(parsed.data.title)
      ? parsed.data.title
      : `Message from Admin: ${parsed.data.title}`;

    let recipientIds: number[] = [];
    if (parsed.data.target === 'single') {
      if (!parsed.data.userId) {
        res.status(400).json({ error: 'Select a customer to message.' });
        return;
      }
      const [userRow] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, parsed.data.userId))
        .limit(1);
      if (!userRow) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      recipientIds = [userRow.id];
    } else {
      const activeCustomers = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.accountRole, 'customer'));
      recipientIds = activeCustomers.map((u) => u.id);
    }

    if (recipientIds.length === 0) {
      res.status(400).json({ error: 'No matching recipients found.' });
      return;
    }

    await db.insert(notifications).values(
      recipientIds.map((uid) => ({
        userId: uid,
        title: cleanTitle,
        message: parsed.data.message,
        type: parsed.data.type,
      })),
    );

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: 'admin.message_sent',
      resourceType: 'notification',
      resourceId: parsed.data.target === 'all' ? 'all_customers' : String(parsed.data.userId),
      details: { recipientCount: recipientIds.length, title: cleanTitle, type: parsed.data.type },
      req,
    });

    res.json({
      ok: true,
      recipientCount: recipientIds.length,
      message: `Message sent to ${recipientIds.length} ${recipientIds.length === 1 ? 'account' : 'accounts'}.`,
    });
  } catch (error) {
    console.error('Send admin message error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to send message.' });
  }
});

// --- Admin Team & Granular Permissions Management ---

async function getSystemRoleCatalog() {
  const allPerms = await db
    .select({ id: permissions.id, code: permissions.code, description: permissions.description })
    .from(permissions)
    .orderBy(asc(permissions.id));

  const systemRoles = await db
    .select({ id: roles.id, name: roles.name, description: roles.description, isSystem: roles.isSystem })
    .from(roles)
    .where(eq(roles.isSystem, true))
    .orderBy(asc(roles.id));

  const rolePermRows = await db
    .select({ roleId: rolePermissions.roleId, code: permissions.code })
    .from(rolePermissions)
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id));

  const permsByRole = new Map<number, string[]>();
  for (const row of rolePermRows) {
    const list = permsByRole.get(row.roleId) || [];
    list.push(row.code);
    permsByRole.set(row.roleId, list);
  }

  return {
    allPerms,
    systemRoles: systemRoles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      permissions: (permsByRole.get(r.id) || []).sort(),
    })),
    permsByRole,
  };
}

async function resolveRoleIdForAdminPermissions(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  userId: number,
  selectedCodes: string[],
  permCodeToId: Map<string, number>,
  preferredRoleName?: string,
): Promise<{ roleId: number; roleName: string }> {
  const normalizedTarget = [...new Set(selectedCodes)].sort();

  const sysRoles = await tx
    .select({ id: roles.id, name: roles.name })
    .from(roles)
    .where(eq(roles.isSystem, true));

  const sysRoleIds = sysRoles.map((r) => r.id);
  const sysPermRows =
    sysRoleIds.length > 0
      ? await tx
          .select({ roleId: rolePermissions.roleId, code: permissions.code })
          .from(rolePermissions)
          .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
          .where(inArray(rolePermissions.roleId, sysRoleIds))
      : [];

  const sysPermsMap = new Map<number, string[]>();
  for (const row of sysPermRows) {
    const arr = sysPermsMap.get(row.roleId) || [];
    arr.push(row.code);
    sysPermsMap.set(row.roleId, arr);
  }

  // If the selected permissions match a preferred system role (or any system role), reuse it
  if (preferredRoleName) {
    const preferred = sysRoles.find((r) => r.name.toLowerCase() === preferredRoleName.trim().toLowerCase());
    if (preferred) {
      const pCodes = (sysPermsMap.get(preferred.id) || []).sort();
      if (pCodes.length === normalizedTarget.length && pCodes.every((c, i) => c === normalizedTarget[i])) {
        return { roleId: preferred.id, roleName: preferred.name };
      }
    }
  }

  for (const sr of sysRoles) {
    const pCodes = (sysPermsMap.get(sr.id) || []).sort();
    if (pCodes.length === normalizedTarget.length && pCodes.every((c, i) => c === normalizedTarget[i])) {
      return { roleId: sr.id, roleName: sr.name };
    }
  }

  // Otherwise upsert a dedicated non-system role strictly scoped to this admin user
  const customRoleName = `Custom Admin #${userId}`;
  const existing = await tx
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.name, customRoleName))
    .limit(1);

  let roleId: number;
  if (existing.length > 0) {
    roleId = existing[0].id;
    await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
  } else {
    const [createdRole] = await tx
      .insert(roles)
      .values({
        name: customRoleName,
        description: `Custom admin permissions assigned to user #${userId}`,
        isSystem: false,
      })
      .returning({ id: roles.id });
    roleId = createdRole.id;
  }

  const valuesToInsert = normalizedTarget
    .map((code) => permCodeToId.get(code))
    .filter((id): id is number => typeof id === 'number')
    .map((permissionId) => ({ roleId, permissionId }));

  if (valuesToInsert.length > 0) {
    await tx.insert(rolePermissions).values(valuesToInsert).onConflictDoNothing();
  }

  return { roleId, roleName: customRoleName };
}

async function countActiveAdminsWithManage(excludeUserId?: number): Promise<number> {
  const rows = await db
    .select({ userId: admins.userId })
    .from(admins)
    .innerJoin(rolePermissions, eq(admins.roleId, rolePermissions.roleId))
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(
      excludeUserId !== undefined
        ? and(eq(admins.isActive, true), eq(permissions.code, 'admins:manage'), ne(admins.userId, excludeUserId))
        : and(eq(admins.isActive, true), eq(permissions.code, 'admins:manage')),
    );
  return new Set(rows.map((r) => r.userId)).size;
}

// List all admins, their granted permissions, permission catalog, and role presets
router.get('/admins', requireAdmin('admins:manage'), async (_req, res) => {
  try {
    await ensureSystemSeeded();
    const { allPerms, systemRoles, permsByRole } = await getSystemRoleCatalog();

    const adminRows = await db
      .select({
        adminId: admins.id,
        userId: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        accountStatus: users.accountStatus,
        roleId: admins.roleId,
        roleName: roles.name,
        isSystemRole: roles.isSystem,
        department: admins.department,
        isActive: admins.isActive,
        lastLoginAt: admins.lastLoginAt,
        createdAt: admins.createdAt,
      })
      .from(admins)
      .innerJoin(users, eq(admins.userId, users.id))
      .innerJoin(roles, eq(admins.roleId, roles.id))
      .orderBy(asc(admins.createdAt));

    const result = adminRows.map((row) => ({
      adminId: row.adminId,
      userId: row.userId,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      accountStatus: row.accountStatus,
      roleName: row.isSystemRole ? row.roleName : 'Custom Role',
      department: row.department,
      isActive: row.isActive,
      permissions: (permsByRole.get(row.roleId) || []).sort(),
      lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }));

    res.json({
      admins: result,
      permissions: allPerms.map((p) => ({ code: p.code, description: p.description })),
      rolePresets: systemRoles.map((r) => ({
        name: r.name,
        description: r.description,
        permissions: r.permissions,
      })),
    });
  } catch (error) {
    console.error('List admins error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load administrator accounts.' });
  }
});

// Search non-admin users eligible to be promoted to admin
router.get('/admins/candidates', requireAdmin('admins:manage'), async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const baseQuery = db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        accountStatus: users.accountStatus,
      })
      .from(users);

    const rows = q
      ? await baseQuery
          .where(
            and(
              ne(users.accountRole, 'admin'),
              or(ilike(users.email, `%${q}%`), ilike(users.fullName, `%${q}%`), ilike(users.phone, `%${q}%`)),
            ),
          )
          .orderBy(desc(users.createdAt))
          .limit(20)
      : await baseQuery
          .where(ne(users.accountRole, 'admin'))
          .orderBy(desc(users.createdAt))
          .limit(20);

    res.json({ candidates: rows });
  } catch (error) {
    console.error('Admin candidates error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to search customer accounts.' });
  }
});

// Add a new admin account OR promote an existing user to admin with selected permissions
router.post('/admins', requireAdmin('admins:manage'), async (req: AuthRequest, res) => {
  const schema = z.discriminatedUnion('mode', [
    z.object({
      mode: z.literal('promote'),
      userId: z.coerce.number().int().positive(),
      department: z.string().trim().min(2).max(80).default('Platform Operations'),
      rolePreset: z.string().trim().max(60).optional(),
      permissions: z.array(z.string().trim().min(1)).min(1, 'Select at least one permission option.'),
    }),
    z.object({
      mode: z.literal('create'),
      fullName: z.string().trim().min(2, 'Enter the administrator full name.').max(100),
      email: z.string().trim().email('Enter a valid email address.').max(160),
      phone: z.string().trim().max(30).default(''),
      password: z.string().min(8, 'Temporary password must be at least 8 characters.').max(128),
      department: z.string().trim().min(2).max(80).default('Platform Operations'),
      rolePreset: z.string().trim().max(60).optional(),
      permissions: z.array(z.string().trim().min(1)).min(1, 'Select at least one permission option.'),
    }),
  ]);

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin details.' });
    return;
  }

  try {
    await ensureSystemSeeded();
    const allPerms = await db.select({ id: permissions.id, code: permissions.code }).from(permissions);
    const permCodeToId = new Map(allPerms.map((p) => [p.code, p.id]));
    const requestedCodes = [...new Set(parsed.data.permissions)];

    const unknownCodes = requestedCodes.filter((c) => !permCodeToId.has(c));
    if (unknownCodes.length > 0) {
      res.status(400).json({ error: `Unknown permission option: ${unknownCodes[0]}` });
      return;
    }

    const callerPerms = new Set(req.authUser!.admin?.permissions || []);
    const forbiddenCodes = requestedCodes.filter((c) => !callerPerms.has(c));
    if (forbiddenCodes.length > 0) {
      res.status(403).json({ error: 'You cannot grant permissions that you do not hold yourself.' });
      return;
    }

    const txResult = await db.transaction(async (tx) => {
      let targetUserId: number;
      let targetEmail: string;
      let targetName: string;

      if (parsed.data.mode === 'promote') {
        const [existingUser] = await tx
          .select({ id: users.id, email: users.email, fullName: users.fullName })
          .from(users)
          .where(eq(users.id, parsed.data.userId))
          .limit(1);
        if (!existingUser) {
          return { error: 'Selected user account was not found.', status: 404 as const };
        }
        targetUserId = existingUser.id;
        targetEmail = existingUser.email;
        targetName = existingUser.fullName;

        await tx
          .update(users)
          .set({ accountRole: 'admin', accountStatus: 'active', updatedAt: new Date() })
          .where(eq(users.id, targetUserId));
      } else {
        const emailLower = parsed.data.email.toLowerCase();
        const [existingEmail] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, emailLower))
          .limit(1);
        if (existingEmail) {
          return { error: 'An account with this email already exists. Use "Promote Existing User" instead.', status: 409 as const };
        }
        const passwordHash = await hashPassword(parsed.data.password);
        const [newUser] = await tx
          .insert(users)
          .values({
            email: emailLower,
            fullName: parsed.data.fullName,
            phone: parsed.data.phone || '',
            companyName: 'SmartVarfy Operations',
            passwordHash,
            accountRole: 'admin',
            accountStatus: 'active',
            emailVerified: true,
          })
          .returning({ id: users.id, email: users.email, fullName: users.fullName });
        targetUserId = newUser.id;
        targetEmail = newUser.email;
        targetName = newUser.fullName;
        await tx.insert(wallets).values({ userId: targetUserId, currency: 'NGN', balanceKobo: 0 });
      }

      const { roleId, roleName } = await resolveRoleIdForAdminPermissions(
        tx,
        targetUserId,
        requestedCodes,
        permCodeToId,
        parsed.data.rolePreset,
      );

      await tx
        .insert(admins)
        .values({
          userId: targetUserId,
          roleId,
          department: parsed.data.department,
          isActive: true,
        })
        .onConflictDoUpdate({
          target: admins.userId,
          set: {
            roleId,
            department: parsed.data.department,
            isActive: true,
          },
        });

      return { targetUserId, targetEmail, targetName, roleName };
    });

    if ('error' in txResult) {
      res.status(txResult.status ?? 400).json({ error: txResult.error });
      return;
    }

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: parsed.data.mode === 'promote' ? 'admin.promoted' : 'admin.created',
      resourceType: 'admin',
      resourceId: String(txResult.targetUserId),
      details: {
        email: txResult.targetEmail,
        department: parsed.data.department,
        role: txResult.roleName,
        permissions: requestedCodes,
      },
      req,
    });

    await createNotification({
      userId: txResult.targetUserId,
      title: 'Message from Admin: Admin Access Granted',
      message: `Your account has been granted administrator access (${requestedCodes.length} permission${requestedCodes.length === 1 ? '' : 's'}) in ${parsed.data.department}.`,
      type: 'success',
    });

    res.status(201).json({
      ok: true,
      userId: txResult.targetUserId,
      message: `${txResult.targetName} now has admin access with ${requestedCodes.length} permission${requestedCodes.length === 1 ? '' : 's'}.`,
    });
  } catch (error) {
    console.error('Add admin error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to save administrator access.' });
  }
});

// Audit & update an existing admin's department, active status, and exact permission checkboxes
router.patch('/admins/:userId', requireAdmin('admins:manage'), async (req: AuthRequest, res) => {
  const targetUserId = Number(req.params.userId);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    res.status(400).json({ error: 'Invalid administrator ID.' });
    return;
  }

  const schema = z.object({
    department: z.string().trim().min(2).max(80),
    isActive: z.boolean(),
    rolePreset: z.string().trim().max(60).optional(),
    permissions: z.array(z.string().trim().min(1)).min(1, 'Select at least one permission option.'),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin update.' });
    return;
  }

  try {
    await ensureSystemSeeded();
    const [existingAdmin] = await db
      .select({ id: admins.id, userId: admins.userId, email: users.email, fullName: users.fullName })
      .from(admins)
      .innerJoin(users, eq(admins.userId, users.id))
      .where(eq(admins.userId, targetUserId))
      .limit(1);

    if (!existingAdmin) {
      res.status(404).json({ error: 'Administrator record not found.' });
      return;
    }

    const allPerms = await db.select({ id: permissions.id, code: permissions.code }).from(permissions);
    const permCodeToId = new Map(allPerms.map((p) => [p.code, p.id]));
    const requestedCodes = [...new Set(parsed.data.permissions)];

    const unknownCodes = requestedCodes.filter((c) => !permCodeToId.has(c));
    if (unknownCodes.length > 0) {
      res.status(400).json({ error: `Unknown permission option: ${unknownCodes[0]}` });
      return;
    }

    const callerPerms = new Set(req.authUser!.admin?.permissions || []);
    const forbiddenCodes = requestedCodes.filter((c) => !callerPerms.has(c));
    if (forbiddenCodes.length > 0) {
      res.status(403).json({ error: 'You cannot grant permissions that you do not hold yourself.' });
      return;
    }

    const isSelf = targetUserId === req.authUser!.id;
    const keepsManage = parsed.data.isActive && requestedCodes.includes('admins:manage');
    if (isSelf && !keepsManage) {
      res.status(400).json({ error: 'You cannot deactivate your own admin account or remove your own admin management permission.' });
      return;
    }

    if (!keepsManage) {
      const remainingManagers = await countActiveAdminsWithManage(targetUserId);
      if (remainingManagers === 0) {
        res.status(400).json({ error: 'At least one active administrator must keep admin management permission.' });
        return;
      }
    }

    const updated = await db.transaction(async (tx) => {
      const { roleId, roleName } = await resolveRoleIdForAdminPermissions(
        tx,
        targetUserId,
        requestedCodes,
        permCodeToId,
        parsed.data.rolePreset,
      );

      await tx
        .update(admins)
        .set({
          roleId,
          department: parsed.data.department,
          isActive: parsed.data.isActive,
        })
        .where(eq(admins.userId, targetUserId));

      return { roleName };
    });

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: 'admin.permissions_updated',
      resourceType: 'admin',
      resourceId: String(targetUserId),
      details: {
        email: existingAdmin.email,
        department: parsed.data.department,
        isActive: parsed.data.isActive,
        role: updated.roleName,
        permissions: requestedCodes,
      },
      req,
    });

    await createNotification({
      userId: targetUserId,
      title: 'Message from Admin: Admin Permissions Updated',
      message: parsed.data.isActive
        ? `Your administrator permissions were updated (${requestedCodes.length} option${requestedCodes.length === 1 ? '' : 's'} enabled).`
        : 'Your administrator access has been paused by an administrator.',
      type: parsed.data.isActive ? 'info' : 'warning',
    });

    res.json({
      ok: true,
      message: `Updated ${existingAdmin.fullName} (${requestedCodes.length} permission${requestedCodes.length === 1 ? '' : 's'}).`,
    });
  } catch (error) {
    console.error('Update admin error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to update administrator permissions.' });
  }
});

// Remove admin privileges and revert account back to customer
router.delete('/admins/:userId', requireAdmin('admins:manage'), async (req: AuthRequest, res) => {
  const targetUserId = Number(req.params.userId);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    res.status(400).json({ error: 'Invalid administrator ID.' });
    return;
  }

  if (targetUserId === req.authUser!.id) {
    res.status(400).json({ error: 'You cannot remove your own administrator access.' });
    return;
  }

  try {
    const [existingAdmin] = await db
      .select({ id: admins.id, roleId: admins.roleId, email: users.email, fullName: users.fullName })
      .from(admins)
      .innerJoin(users, eq(admins.userId, users.id))
      .where(eq(admins.userId, targetUserId))
      .limit(1);

    if (!existingAdmin) {
      res.status(404).json({ error: 'Administrator record not found.' });
      return;
    }

    const remainingManagers = await countActiveAdminsWithManage(targetUserId);
    if (remainingManagers === 0) {
      res.status(400).json({ error: 'Cannot remove the last active administrator with admin management access.' });
      return;
    }

    await db.transaction(async (tx) => {
      await tx.delete(admins).where(eq(admins.userId, targetUserId));
      await tx
        .update(users)
        .set({ accountRole: 'customer', updatedAt: new Date() })
        .where(eq(users.id, targetUserId));

      // Clean up per-admin custom role if no longer used
      const [roleRow] = await tx
        .select({ id: roles.id, name: roles.name, isSystem: roles.isSystem })
        .from(roles)
        .where(eq(roles.id, existingAdmin.roleId))
        .limit(1);
      if (roleRow && !roleRow.isSystem && roleRow.name === `Custom Admin #${targetUserId}`) {
        await tx.delete(roles).where(eq(roles.id, roleRow.id));
      }
    });

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: 'admin.demoted',
      resourceType: 'admin',
      resourceId: String(targetUserId),
      details: { email: existingAdmin.email },
      req,
    });

    await createNotification({
      userId: targetUserId,
      title: 'Message from Admin: Admin Access Removed',
      message: 'Your administrator access was removed and your account is now a standard customer account.',
      type: 'warning',
    });

    res.json({
      ok: true,
      message: `${existingAdmin.fullName} has been reverted to a standard customer account.`,
    });
  } catch (error) {
    console.error('Remove admin error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to remove administrator access.' });
  }
});

// --- Website Theme & Brand Colors ---
router.get('/theme', requireAdmin('api_config:manage'), async (_req, res) => {
  try {
    const theme = await loadSiteTheme();
    res.json({ ok: true, theme, presets: THEME_PRESETS });
  } catch (error) {
    console.error('Get site theme error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load website theme.' });
  }
});

router.put('/theme', requireAdmin('api_config:manage'), async (req: AuthRequest, res) => {
  const parsed = siteThemeUpdateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid theme color values.' });
    return;
  }

  try {
    const theme = await saveSiteTheme(parsed.data, req.authUser?.admin?.adminId ?? null);

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: 'site_theme.updated',
      resourceType: 'site_theme',
      resourceId: 'global',
      details: { presetId: theme.presetId, primary: theme.primary, primaryDark: theme.primaryDark },
      req,
    });

    res.json({ ok: true, theme });
  } catch (error) {
    console.error('Save site theme error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to save website theme.' });
  }
});

export default router;
