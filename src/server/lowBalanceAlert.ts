import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import { admins, apiConfigurations, notifications } from '../db/schema.ts';
import { sendEmail, type EmailSendResult } from './mailer.ts';

export const LOW_BALANCE_ALERT_STORAGE_KEY = '__low_balance_alert__';

export interface LowBalanceAlertConfig {
  enabled: boolean;
  thresholdNaira: number;
  alertEmail: string;
  cooldownMinutes: number;
  lastAlertSentAt: string | null;
  lastAlertBalanceNaira: number | null;
}

export const DEFAULT_LOW_BALANCE_ALERT_CONFIG: LowBalanceAlertConfig = {
  enabled: true,
  thresholdNaira: 5000,
  alertEmail: '',
  cooldownMinutes: 60,
  lastAlertSentAt: null,
  lastAlertBalanceNaira: null,
};

export const lowBalanceAlertUpdateSchema = z.object({
  enabled: z.boolean(),
  thresholdNaira: z.coerce
    .number()
    .finite('Enter a valid warning amount.')
    .min(0, 'Warning amount cannot be negative.')
    .max(100_000_000, 'Warning amount is too large.'),
  alertEmail: z
    .string()
    .trim()
    .max(180)
    .refine((val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: 'Enter a valid email address for low-balance alerts.',
    }),
  cooldownMinutes: z.coerce.number().int().min(5).max(1440).default(60),
});

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeLowBalanceAlertConfig(raw: unknown): LowBalanceAlertConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_LOW_BALANCE_ALERT_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  const threshold = Number(obj['thresholdNaira']);
  const cooldown = Number(obj['cooldownMinutes']);
  const lastBalance = obj['lastAlertBalanceNaira'];
  return {
    enabled: typeof obj['enabled'] === 'boolean' ? obj['enabled'] : true,
    thresholdNaira: Number.isFinite(threshold) && threshold >= 0 ? Math.round(threshold * 100) / 100 : 5000,
    alertEmail: typeof obj['alertEmail'] === 'string' ? obj['alertEmail'].trim() : '',
    cooldownMinutes: Number.isFinite(cooldown) ? Math.min(1440, Math.max(5, Math.round(cooldown))) : 60,
    lastAlertSentAt: typeof obj['lastAlertSentAt'] === 'string' ? obj['lastAlertSentAt'] : null,
    lastAlertBalanceNaira:
      typeof lastBalance === 'number' && Number.isFinite(lastBalance) ? Math.round(lastBalance * 100) / 100 : null,
  };
}

export async function loadLowBalanceAlertConfig(): Promise<LowBalanceAlertConfig> {
  try {
    const [row] = await db
      .select({ endpointMappingsJson: apiConfigurations.endpointMappingsJson })
      .from(apiConfigurations)
      .orderBy(desc(apiConfigurations.id))
      .limit(1);

    const mappings =
      row?.endpointMappingsJson &&
      typeof row.endpointMappingsJson === 'object' &&
      !Array.isArray(row.endpointMappingsJson)
        ? (row.endpointMappingsJson as Record<string, unknown>)
        : {};
    return normalizeLowBalanceAlertConfig(mappings[LOW_BALANCE_ALERT_STORAGE_KEY]);
  } catch {
    return { ...DEFAULT_LOW_BALANCE_ALERT_CONFIG };
  }
}

export async function saveLowBalanceAlertConfig(
  next: LowBalanceAlertConfig,
  adminId: number | null,
): Promise<LowBalanceAlertConfig> {
  const [existing] = await db
    .select({ id: apiConfigurations.id, endpointMappingsJson: apiConfigurations.endpointMappingsJson })
    .from(apiConfigurations)
    .orderBy(desc(apiConfigurations.id))
    .limit(1);

  if (existing) {
    const currentMappings =
      existing.endpointMappingsJson &&
      typeof existing.endpointMappingsJson === 'object' &&
      !Array.isArray(existing.endpointMappingsJson)
        ? (existing.endpointMappingsJson as Record<string, unknown>)
        : {};
    await db
      .update(apiConfigurations)
      .set({
        endpointMappingsJson: {
          ...currentMappings,
          [LOW_BALANCE_ALERT_STORAGE_KEY]: next,
        },
        updatedByAdminId: adminId ?? undefined,
        updatedAt: new Date(),
      })
      .where(eq(apiConfigurations.id, existing.id));
  } else {
    await db.insert(apiConfigurations).values({
      providerName: 'Hubbu',
      endpointMappingsJson: {
        [LOW_BALANCE_ALERT_STORAGE_KEY]: next,
      },
      updatedByAdminId: adminId ?? undefined,
      updatedAt: new Date(),
    });
  }

  return next;
}

function formatNairaPlain(amount: number): string {
  return `₦${Number(amount).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export async function notifyAdminsInApp(title: string, message: string, type: 'warning' | 'info' | 'error' = 'warning') {
  try {
    const activeAdmins = await db
      .select({ userId: admins.userId })
      .from(admins)
      .where(eq(admins.isActive, true));

    if (activeAdmins.length === 0) return;

    await db.insert(notifications).values(
      activeAdmins.map((a) => ({
        userId: a.userId,
        title,
        message,
        type,
      })),
    );
  } catch (err) {
    console.error('Admin in-app notification error:', err instanceof Error ? err.message : 'unknown');
  }
}

function buildLowBalanceEmail(params: {
  balanceNaira: number | null;
  thresholdNaira: number;
  reason: string;
  isTest?: boolean;
}) {
  const balanceText = params.balanceNaira === null ? 'Unable to read live balance' : formatNairaPlain(params.balanceNaira);
  const thresholdText = formatNairaPlain(params.thresholdNaira);
  const heading = params.isTest
    ? 'Test Alert: Provider Balance Warning'
    : 'Low Provider Balance Warning';
  const subject = params.isTest
    ? `[SmartVarfy Test] Low Provider Balance Alert (${thresholdText} threshold)`
    : `SmartVarfy Alert: Provider balance below ${thresholdText}`;

  const text = [
    heading,
    '',
    `Current provider balance: ${balanceText}`,
    `Configured warning threshold: ${thresholdText}`,
    `Reason: ${params.reason}`,
    '',
    params.isTest
      ? 'This is a test notification from Admin Console -> Virtual Purchases.'
      : 'Please top up your Virtual Purchases provider wallet so customer orders continue without interruption. Customers are shown a friendly retry message and never see provider balance details.',
    '',
    '— SmartVarfy',
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: #083D1F; padding: 20px 24px; color: #ffffff;">
        <h1 style="margin: 0; font-size: 18px;">${escapeHtml(heading)}</h1>
      </div>
      <div style="padding: 24px; color: #0f172a; line-height: 1.55; font-size: 14px;">
        <p style="margin-top: 0;">${
          params.isTest
            ? 'This is a test email verifying your SmartVarfy low provider balance warning settings.'
            : 'Your Virtual Purchases provider wallet has dropped below your configured warning threshold.'
        }</p>
        <div style="margin: 18px 0; padding: 14px 16px; background: #FEF3C7; border: 1px solid #F59E0B; border-radius: 10px; color: #78350F;">
          <p style="margin: 0 0 6px;"><strong>Current Balance:</strong> ${escapeHtml(balanceText)}</p>
          <p style="margin: 0 0 6px;"><strong>Warning Threshold:</strong> ${escapeHtml(thresholdText)}</p>
          <p style="margin: 0;"><strong>Trigger:</strong> ${escapeHtml(params.reason)}</p>
        </div>
        <p style="color: #475569; font-size: 13px;">
          Customers never see your provider balance or server-side account messages. Top up your provider account when convenient so purchases keep processing smoothly.
        </p>
      </div>
    </div>
  `;

  return { subject, text, html };
}

let inFlightAlertCheck = false;

export async function checkAndAlertLowProviderBalance(options?: {
  balanceNaira?: number | null;
  reason?: string;
  force?: boolean;
  fetchBalance?: () => Promise<number | null>;
}): Promise<{
  checked: boolean;
  alerted: boolean;
  balanceNaira: number | null;
  emailResult?: EmailSendResult;
  skippedReason?: string;
}> {
  if (inFlightAlertCheck && !options?.force) {
    return { checked: false, alerted: false, balanceNaira: options?.balanceNaira ?? null, skippedReason: 'in_flight' };
  }
  inFlightAlertCheck = true;

  try {
    const config = await loadLowBalanceAlertConfig();
    if (!config.enabled && !options?.force) {
      return { checked: false, alerted: false, balanceNaira: options?.balanceNaira ?? null, skippedReason: 'disabled' };
    }

    let balanceNaira: number | null =
      typeof options?.balanceNaira === 'number' && Number.isFinite(options.balanceNaira)
        ? options.balanceNaira
        : null;

    if (balanceNaira === null && options?.fetchBalance) {
      balanceNaira = await options.fetchBalance().catch(() => null);
    }

    const belowThreshold = balanceNaira !== null && balanceNaira < config.thresholdNaira;
    const triggeredByError = Boolean(options?.force);

    if (!belowThreshold && !triggeredByError) {
      return { checked: true, alerted: false, balanceNaira, skippedReason: 'above_threshold' };
    }

    // Respect cooldown unless forced by an active customer rejection
    const nowMs = Date.now();
    const lastSentMs = config.lastAlertSentAt ? Date.parse(config.lastAlertSentAt) : 0;
    const cooldownMs = Math.max(5, config.cooldownMinutes) * 60_000;
    if (!options?.force && lastSentMs > 0 && nowMs - lastSentMs < cooldownMs) {
      return { checked: true, alerted: false, balanceNaira, skippedReason: 'cooldown' };
    }

    const reason =
      options?.reason ||
      (balanceNaira !== null
        ? `Provider balance (${formatNairaPlain(balanceNaira)}) is below warning threshold (${formatNairaPlain(config.thresholdNaira)}).`
        : 'Provider balance check indicated low funds.');

    const title = 'Low Provider Balance Warning';
    const bellMessage =
      balanceNaira !== null
        ? `Virtual Purchases wallet is ${formatNairaPlain(balanceNaira)} (below ${formatNairaPlain(config.thresholdNaira)}). ${reason}`
        : `Virtual Purchases provider reported a balance shortage. ${reason}`;

    await notifyAdminsInApp(title, bellMessage, 'warning');

    let emailResult: EmailSendResult | undefined;
    if (config.alertEmail) {
      const email = buildLowBalanceEmail({
        balanceNaira,
        thresholdNaira: config.thresholdNaira,
        reason,
      });
      emailResult = await sendEmail({
        to: config.alertEmail,
        subject: email.subject,
        text: email.text,
        html: email.html,
      });
    }

    await saveLowBalanceAlertConfig(
      {
        ...config,
        lastAlertSentAt: new Date(nowMs).toISOString(),
        lastAlertBalanceNaira: balanceNaira,
      },
      null,
    );

    return { checked: true, alerted: true, balanceNaira, emailResult };
  } catch (err) {
    console.error('Low balance alert check failed:', err instanceof Error ? err.message : 'unknown');
    return { checked: false, alerted: false, balanceNaira: null, skippedReason: 'error' };
  } finally {
    inFlightAlertCheck = false;
  }
}

export async function sendTestLowBalanceAlert(params: {
  recipientEmail: string;
  thresholdNaira: number;
  currentBalanceNaira: number | null;
}): Promise<EmailSendResult> {
  const email = buildLowBalanceEmail({
    balanceNaira: params.currentBalanceNaira,
    thresholdNaira: params.thresholdNaira,
    reason: 'Manual test triggered from Admin Console → Virtual Purchases.',
    isTest: true,
  });

  await notifyAdminsInApp(
    'Test Alert: Low Balance Warning',
    `Low provider balance warning test sent (threshold: ${formatNairaPlain(params.thresholdNaira)}${
      params.currentBalanceNaira !== null ? `, current balance: ${formatNairaPlain(params.currentBalanceNaira)}` : ''
    }).`,
    'info',
  );

  return sendEmail({
    to: params.recipientEmail,
    subject: email.subject,
    text: email.text,
    html: email.html,
  });
}
