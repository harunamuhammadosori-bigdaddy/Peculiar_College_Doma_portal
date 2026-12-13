import nodemailer from 'nodemailer';

export interface EmailDeliveryResult {
  sent: boolean;
  provider?: 'resend' | 'smtp';
  error?: string;
  notConfigured?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isValidEmailAddress(email: string | undefined): email is string {
  if (!email) return false;
  const trimmed = email.trim();
  return trimmed.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function maskEmailAddress(email: string): string {
  const clean = email.trim();
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0) return clean;
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex);
  if (local.length <= 2) return `${local[0] || ''}•••${domain}`;
  return `${local.slice(0, 2)}•••${local.slice(-1)}${domain}`;
}

export function isEmailGatewayConfigured(): boolean {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  return Boolean(resendKey || (smtpUser && smtpPass));
}

export async function sendOtpEmail(
  recipientEmail: string,
  otp: string,
  recipientName: string
): Promise<EmailDeliveryResult> {
  const to = recipientEmail.trim().toLowerCase();
  if (!isValidEmailAddress(to)) {
    return { sent: false, error: 'The registered email address on file is invalid for OTP delivery.' };
  }

  const safeName = escapeHtml(recipientName.slice(0, 60));
  const subject = 'Peculiar College Doma — Password Reset Code';
  const textBody = [
    `Hello ${recipientName.slice(0, 60)},`,
    '',
    `Your Peculiar College Doma password reset verification code (OTP) is: ${otp}`,
    '',
    'This code expires in 10 minutes. Do not share it with anyone.',
    'If you did not request a password reset, you can safely ignore this email.',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; color: #0f172a;">
      <div style="background: #065f46; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px; letter-spacing: -0.01em;">Peculiar College Doma</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #a7f3d0;">Portal Password Reset Verification</p>
      </div>
      <div style="padding: 24px; background: #ffffff;">
        <p style="margin: 0 0 12px; font-size: 14px;">Hello <strong>${safeName}</strong>,</p>
        <p style="margin: 0 0 18px; font-size: 14px; color: #475569; line-height: 1.5;">
          Use the 6-digit verification code below to reset your portal password:
        </p>
        <div style="text-align: center; margin: 20px 0; padding: 16px; background: #f8fafc; border: 1px dashed #94a3b8; border-radius: 10px;">
          <span style="font-size: 28px; font-weight: 800; letter-spacing: 0.28em; color: #065f46; font-family: monospace;">${otp}</span>
        </div>
        <p style="margin: 16px 0 0; font-size: 12px; color: #64748b; line-height: 1.5;">
          This code expires in <strong>10 minutes</strong>. Never share this code with anyone. If you did not request a password reset, you can safely ignore this email.
        </p>
      </div>
    </div>
  `;

  // Option 1: Resend HTTP API (recommended if configured — works over HTTPS on all cloud hosts)
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const from = (process.env.EMAIL_FROM || 'Peculiar College Doma <onboarding@resend.dev>').trim();
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject,
          text: textBody,
          html: htmlBody,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        console.error('[Email:Resend] Delivery failed with status', response.status, errText.slice(0, 200));
        return { sent: false, provider: 'resend', error: 'Email service could not send the verification code. Please check your sender settings and try again.' };
      }
      return { sent: true, provider: 'resend' };
    } catch (err: any) {
      console.error('[Email:Resend] Request error:', err?.message || err);
      return { sent: false, provider: 'resend', error: 'Unable to reach email service right now. Please try again shortly.' };
    }
  }

  // Option 2: Standard SMTP (e.g. Gmail App Password, Brevo SMTP, Zoho, etc.)
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  if (smtpUser && smtpPass) {
    const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const smtpSecure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : smtpPort === 465;
    const fromAddress = (process.env.EMAIL_FROM || `Peculiar College Doma <${smtpUser}>`).trim();

    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 15000,
      });

      await transporter.sendMail({
        from: fromAddress,
        to,
        subject,
        text: textBody,
        html: htmlBody,
      });
      return { sent: true, provider: 'smtp' };
    } catch (err: any) {
      console.error('[Email:SMTP] Delivery failed:', err?.message || err);
      return {
        sent: false,
        provider: 'smtp',
        error: 'Email server could not send the verification code. Verify SMTP_USER, SMTP_PASS (use a Gmail App Password), and SMTP settings on Render.',
      };
    }
  }

  return {
    sent: false,
    notConfigured: true,
    error: 'Email OTP delivery is not configured on the server yet. Add SMTP_USER and SMTP_PASS (Gmail App Password) or RESEND_API_KEY in your Render environment variables.',
  };
}
