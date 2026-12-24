import { Router } from 'express';
import { asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  apiConfigurations,
  apiRequestLogs,
  auditLogs,
  paymentTransactions,
  users,
  verificationRequests,
  verificationServices,
  wallets,
  walletTransactions,
} from '../../db/schema.ts';
import { ensureSystemSeeded } from '../../db/seed.ts';
import { requireAdmin, type AuthRequest } from '../auth.ts';
import { createNotification, writeAuditLog } from '../audit.ts';
import { encryptSecret, generateReference } from '../crypto.ts';
import { getPaystackConfig } from '../paymentAdapter.ts';
import {
  fetchLiveProviderBalance,
  getActiveProviderConfig,
  runProviderHealthCheck,
  validateProviderBaseUrl,
} from '../verificationAdapter.ts';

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
        message: `Your SmartVerify balance was updated from ₦${(result.beforeKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })} to ₦${(result.afterKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}. Reason: ${parsed.data.reason}`,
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
      if (status && status !== 'all' && r.status !== status) return false;
      return true;
    });

    res.json({ verifications: filtered });
  } catch (error) {
    console.error('Admin verifications error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load verification requests.' });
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
    const urlCheck = validateProviderBaseUrl(parsed.data.baseUrl);
    if (!urlCheck.valid) {
      res.status(400).json({ error: urlCheck.reason || 'Invalid Hubbu API base URL.' });
      return;
    }

    const [existing] = await db.select().from(apiConfigurations).orderBy(desc(apiConfigurations.id)).limit(1);
    const updateData: Record<string, unknown> = {
      providerName: parsed.data.providerName || 'Hubbu',
      baseUrl: urlCheck.normalized || '',
      environment: parsed.data.environment,
      authHeaderType: parsed.data.authHeaderType,
      authHeaderName: parsed.data.authHeaderName || 'Authorization',
      endpointMappingsJson: parsed.data.endpointMappings || {},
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
    res.setHeader('Content-Disposition', 'attachment; filename="smartverify-financial-report.csv"');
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

export default router;
