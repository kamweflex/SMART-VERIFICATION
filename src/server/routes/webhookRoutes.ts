import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { dedicatedVirtualAccounts, users } from '../../db/schema.ts';
import { getPaystackConfig, verifyPaystackSignature } from '../paymentAdapter.ts';
import { settleVerifiedPayment, settleDedicatedAccountTransfer } from './customerRoutes.ts';
import { writeAuditLog } from '../audit.ts';

const router = Router();

interface RawBodyRequest {
  rawBody?: string;
}

// Verified server-to-server Paystack payment webhook
router.post('/payments', async (req, res) => {
  try {
    const paystack = await getPaystackConfig();
    if (process.env['NODE_ENV'] === 'production' && paystack.mode !== 'live_configured') {
      res.status(503).json({ error: 'Live Paystack credentials are required to accept production payment webhooks.' });
      return;
    }
    if (!paystack.webhookSecret) {
      res.status(503).json({ error: 'Paystack secret key is not configured.' });
      return;
    }

    const rawBody = (req as unknown as RawBodyRequest).rawBody || JSON.stringify(req.body || {});
    const signature = req.headers['x-paystack-signature'] as string | undefined;

    if (!verifyPaystackSignature(rawBody, signature, paystack.webhookSecret)) {
      res.status(401).json({ error: 'Invalid Paystack webhook signature.' });
      return;
    }

    const payload = (req.body || {}) as Record<string, unknown>;
    const eventName = String(payload.event || '').toLowerCase();
    const data = (payload.data || {}) as Record<string, unknown>;
    const reference = String(data.reference || '');
    const amountKobo = Number(data.amount || 0);
    const currency = String(data.currency || '').toUpperCase();
    const eventId = String(payload.id || data.id || `paystack:${reference}`);
    const status = String(data.status || '').toLowerCase();

    if (eventName === 'dedicatedaccount.assign.success' || eventName === 'dedicatedaccount.assign.failed' || eventName === 'customeridentification.failed') {
      const customer = (data.customer || {}) as Record<string, unknown>;
      const email = String(customer.email || data.email || '').trim().toLowerCase();
      if (email) {
        const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
        if (user) {
          const dedicated = (data.dedicated_account || {}) as Record<string, unknown>;
          const bank = (dedicated.bank || {}) as Record<string, unknown>;
          if (eventName === 'dedicatedaccount.assign.success' && dedicated.assigned === true && dedicated.active === true && String(dedicated.currency || '').toUpperCase() === 'NGN' && /^\d{10}$/.test(String(dedicated.account_number || ''))) {
            await db.update(dedicatedVirtualAccounts).set({
              customerCode: String(customer.customer_code || '') || null,
              providerAccountId: String(dedicated.id || '') || null,
              accountName: String(dedicated.account_name || ''),
              accountNumber: String(dedicated.account_number),
              bankName: String(bank.name || ''),
              bankSlug: String(bank.slug || ''),
              currency: 'NGN',
              status: 'active',
              failureReason: null,
              assignedAt: new Date(),
              lastWebhookEventId: eventId,
              updatedAt: new Date(),
            }).where(eq(dedicatedVirtualAccounts.userId, user.id));
          } else {
            await db.update(dedicatedVirtualAccounts).set({
              status: 'failed',
              failureReason: eventName === 'customeridentification.failed' ? 'Paystack could not validate the submitted bank identity details.' : 'Paystack could not assign the dedicated bank account.',
              lastWebhookEventId: eventId,
              updatedAt: new Date(),
            }).where(eq(dedicatedVirtualAccounts.userId, user.id));
          }
        }
      }
    }

    if (eventName === 'charge.success' && !reference) {
      res.status(400).json({ error: 'Missing payment reference in Paystack webhook payload.' });
      return;
    }

    if (eventName === 'charge.success' && status === 'success' && currency === 'NGN' && amountKobo > 0) {
      const authorization = (data.authorization || {}) as Record<string, unknown>;
      if (String(authorization.channel || '') === 'dedicated_nuban') {
        const receiverAccount = String(authorization.receiver_bank_account_number || '');
        const result = await settleDedicatedAccountTransfer({
          accountNumber: receiverAccount,
          reference,
          amountKobo,
          currency,
          gatewayReference: String(data.id || reference),
          webhookEventId: eventId,
        });
        if (result.settled) {
          await writeAuditLog({
            actorRole: 'webhook',
            action: 'wallet.dedicated_account_credited',
            resourceType: 'payment_transaction',
            resourceId: reference,
            details: { gateway: 'paystack', settled: true, duplicate: Boolean(result.duplicate) },
            req,
          });
        } else {
          await writeAuditLog({
            actorRole: 'webhook',
            action: 'wallet.dedicated_account_unmatched',
            resourceType: 'payment_transaction',
            resourceId: reference,
            details: { gateway: 'paystack', settled: false, reason: result.error || 'unmatched_account' },
            req,
          });
        }
        res.status(200).json({ received: true, credited: Boolean(result.settled) });
        return;
      }
      const result = await settleVerifiedPayment({
        reference,
        webhookEventId: eventId,
        gatewayReference: String(data.id || reference),
        rawStatusRedacted: `webhook:paystack:${status}`,
        expectedAmountKobo: amountKobo,
        expectedGateway: 'paystack',
      });

      if (!result.settled) {
        res.status(400).json({ error: result.error || 'Webhook amount or reference mismatch.' });
        return;
      }

      await writeAuditLog({
        actorRole: 'webhook',
        action: 'wallet.webhook_credited',
        resourceType: 'payment_transaction',
        resourceId: reference,
        details: { gateway: 'paystack', settled: result.settled, duplicate: Boolean(result.duplicate) },
        req,
      });
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Paystack webhook error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Webhook processing error.' });
  }
});

export default router;
