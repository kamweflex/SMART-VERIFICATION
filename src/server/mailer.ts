import nodemailer from 'nodemailer';

export interface EmailSendResult {
  delivered: boolean;
  provider: 'resend' | 'smtp' | 'none';
  reason?: string;
}

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export function getMailConfigStatus(): { configured: boolean; provider: 'resend' | 'smtp' | 'none' } {
  if (process.env['RESEND_API_KEY']?.trim()) {
    return { configured: true, provider: 'resend' };
  }
  if (process.env['SMTP_HOST']?.trim() && process.env['SMTP_USER']?.trim() && process.env['SMTP_PASS']?.trim()) {
    return { configured: true, provider: 'smtp' };
  }
  return { configured: false, provider: 'none' };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendEmail(payload: EmailPayload): Promise<EmailSendResult> {
  const resendKey = process.env['RESEND_API_KEY']?.trim();
  const fromAddress = process.env['SMTP_FROM']?.trim() || 'SmartVerify <no-reply@smartverify.ng>';

  // 1. Prefer Resend HTTP API when configured
  if (resendKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [payload.to],
          subject: payload.subject,
          text: payload.text,
          html: payload.html,
        }),
      });
      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        console.error('Resend email delivery failed:', response.status, errBody.slice(0, 200));
        return { delivered: false, provider: 'resend', reason: `Email gateway returned HTTP ${response.status}.` };
      }
      return { delivered: true, provider: 'resend' };
    } catch (err) {
      console.error('Resend email error:', err instanceof Error ? err.message : 'unknown');
      return { delivered: false, provider: 'resend', reason: 'Could not reach the email delivery service.' };
    }
  }

  // 2. Fallback to SMTP (Gmail, Zoho, Brevo, SendGrid, cPanel, etc.)
  const smtpHost = process.env['SMTP_HOST']?.trim();
  const smtpUser = process.env['SMTP_USER']?.trim();
  const smtpPass = process.env['SMTP_PASS']?.trim();
  if (smtpHost && smtpUser && smtpPass) {
    const smtpPort = Number(process.env['SMTP_PORT'] || 587);
    const smtpSecure =
      process.env['SMTP_SECURE']?.trim().toLowerCase() === 'true' || smtpPort === 465;

    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number.isFinite(smtpPort) ? smtpPort : 587,
        secure: smtpSecure,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      await transporter.sendMail({
        from: process.env['SMTP_FROM']?.trim() || smtpUser,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      });
      return { delivered: true, provider: 'smtp' };
    } catch (err) {
      console.error('SMTP email delivery failed:', err instanceof Error ? err.message : 'unknown');
      return { delivered: false, provider: 'smtp', reason: 'SMTP server rejected or failed to send the email.' };
    }
  }

  return {
    delivered: false,
    provider: 'none',
    reason: 'No email delivery provider (SMTP or Resend) is configured in server Secrets yet.',
  };
}

export function buildVerificationEmail(params: {
  fullName: string;
  otpCode: string;
  verifyUrl?: string;
}): { subject: string; text: string; html: string } {
  const safeName = escapeHtml(params.fullName || 'there');
  const safeCode = escapeHtml(params.otpCode);
  const safeUrl = params.verifyUrl && /^https?:\/\//i.test(params.verifyUrl) ? escapeHtml(params.verifyUrl) : '';

  const text = [
    `Hello ${params.fullName || 'there'},`,
    '',
    `Your SmartVerify verification code is: ${params.otpCode}`,
    ...(params.verifyUrl ? ['', `Or click this link to verify your email:`, params.verifyUrl] : []),
    '',
    'This verification expires in 20 minutes. If you did not request this, you can safely ignore this message.',
    '',
    '— SmartVerify',
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: #083D1F; padding: 20px 24px; color: #ffffff;">
        <h1 style="margin: 0; font-size: 18px; letter-spacing: -0.01em;">SmartVerify</h1>
      </div>
      <div style="padding: 24px; color: #0f172a; line-height: 1.5; font-size: 14px;">
        <p style="margin-top: 0;">Hello ${safeName},</p>
        <p>Use the 6-digit code below to verify your email address on SmartVerify:</p>
        <div style="margin: 18px 0; padding: 14px; background: #EEF6F1; border: 1px solid #C6E0D0; border-radius: 8px; text-align: center; font-family: monospace; font-size: 26px; font-weight: 700; letter-spacing: 0.25em; color: #083D1F;">
          ${safeCode}
        </div>
        ${
          safeUrl
            ? `<p style="text-align: center; margin: 22px 0;">
                 <a href="${safeUrl}" style="display: inline-block; background: #0D5C2F; color: #ffffff; text-decoration: none; font-weight: 600; padding: 11px 22px; border-radius: 8px; font-size: 14px;">Verify Email Address</a>
               </p>`
            : ''
        }
        <p style="color: #64748b; font-size: 12px;">This code expires in 20 minutes. If you did not request this email, please ignore it.</p>
      </div>
    </div>
  `;

  return {
    subject: `${params.otpCode} is your SmartVerify verification code`,
    text,
    html,
  };
}

export function buildPasswordResetEmail(params: {
  fullName: string;
  resetToken: string;
  resetUrl?: string;
}): { subject: string; text: string; html: string } {
  const safeName = escapeHtml(params.fullName || 'there');
  const safeToken = escapeHtml(params.resetToken);
  const safeUrl = params.resetUrl && /^https?:\/\//i.test(params.resetUrl) ? escapeHtml(params.resetUrl) : '';

  const text = [
    `Hello ${params.fullName || 'there'},`,
    '',
    `Use this password reset token on SmartVerify:`,
    params.resetToken,
    ...(params.resetUrl ? ['', `Or open: ${params.resetUrl}`] : []),
    '',
    'This reset token expires in 30 minutes.',
    '',
    '— SmartVerify',
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: #083D1F; padding: 20px 24px; color: #ffffff;">
        <h1 style="margin: 0; font-size: 18px;">SmartVerify Password Reset</h1>
      </div>
      <div style="padding: 24px; color: #0f172a; line-height: 1.5; font-size: 14px;">
        <p style="margin-top: 0;">Hello ${safeName},</p>
        <p>We received a request to reset your SmartVerify password. Copy the token below into the reset form:</p>
        <div style="margin: 16px 0; padding: 12px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; font-family: monospace; font-size: 12px; word-break: break-all; color: #0f172a;">
          ${safeToken}
        </div>
        ${
          safeUrl
            ? `<p style="text-align: center; margin: 20px 0;">
                 <a href="${safeUrl}" style="display: inline-block; background: #0D5C2F; color: #ffffff; text-decoration: none; font-weight: 600; padding: 11px 22px; border-radius: 8px; font-size: 14px;">Reset Password</a>
               </p>`
            : ''
        }
        <p style="color: #64748b; font-size: 12px;">This token expires in 30 minutes. If you did not request a reset, you can safely ignore this message.</p>
      </div>
    </div>
  `;

  return {
    subject: 'Reset your SmartVerify password',
    text,
    html,
  };
}
