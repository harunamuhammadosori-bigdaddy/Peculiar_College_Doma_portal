export interface SmsDeliveryResult {
  sent: boolean;
  provider?: 'termii' | 'twilio';
  error?: string;
  notConfigured?: boolean;
}

/**
 * Normalize a phone number for Nigerian/international SMS gateways.
 * Defaults local Nigerian numbers (e.g. 08012345678) to country code 234.
 */
export function formatSmsPhoneNumber(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('234') && digits.length >= 13 && digits.length <= 15) {
    return digits;
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return `234${digits.slice(1)}`;
  }
  if (digits.length === 10 && /^[789]/.test(digits)) {
    return `234${digits}`;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function isSmsGatewayConfigured(): boolean {
  const termiiKey = (process.env.TERMII_API_KEY || '').trim();
  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioFrom = (process.env.TWILIO_FROM_NUMBER || '').trim();
  return Boolean(termiiKey || (twilioSid && twilioToken && twilioFrom));
}

export async function sendOtpSms(rawPhone: string, otp: string, recipientName: string): Promise<SmsDeliveryResult> {
  const normalizedDigits = formatSmsPhoneNumber(rawPhone);
  if (!normalizedDigits) {
    return { sent: false, error: 'The registered phone number on file is invalid for SMS delivery.' };
  }

  const message = `Peculiar College Doma: Hello ${recipientName.slice(0, 40)}, your password reset OTP is ${otp}. It expires in 10 minutes. Do not share this code.`;

  const termiiKey = (process.env.TERMII_API_KEY || '').trim();
  if (termiiKey) {
    const senderId = (process.env.TERMII_SENDER_ID || 'Peculiar').trim().slice(0, 11) || 'Peculiar';
    const channel = (process.env.TERMII_CHANNEL || 'dnd').trim() || 'dnd';
    try {
      const response = await fetch('https://api.ng.termii.com/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: termiiKey,
          to: normalizedDigits,
          from: senderId,
          sms: message,
          type: 'plain',
          channel,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        const bodyText = await response.text().catch(() => '');
        console.error('[SMS:Termii] Delivery failed with status', response.status, bodyText.slice(0, 200));
        return { sent: false, provider: 'termii', error: 'SMS gateway could not deliver the verification code. Please try again or contact the school admin.' };
      }
      return { sent: true, provider: 'termii' };
    } catch (err: any) {
      console.error('[SMS:Termii] Request error:', err?.message || err);
      return { sent: false, provider: 'termii', error: 'Unable to reach SMS gateway right now. Please try again shortly.' };
    }
  }

  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioFrom = (process.env.TWILIO_FROM_NUMBER || '').trim();
  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const formBody = new URLSearchParams({
        To: `+${normalizedDigits}`,
        From: twilioFrom,
        Body: message,
      });
      const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formBody.toString(),
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!response.ok) {
        const bodyText = await response.text().catch(() => '');
        console.error('[SMS:Twilio] Delivery failed with status', response.status, bodyText.slice(0, 200));
        return { sent: false, provider: 'twilio', error: 'SMS gateway could not deliver the verification code. Please try again or contact the school admin.' };
      }
      return { sent: true, provider: 'twilio' };
    } catch (err: any) {
      console.error('[SMS:Twilio] Request error:', err?.message || err);
      return { sent: false, provider: 'twilio', error: 'Unable to reach SMS gateway right now. Please try again shortly.' };
    }
  }

  return {
    sent: false,
    notConfigured: true,
    error: 'Real SMS delivery is not configured on the server yet. Add TERMII_API_KEY (or Twilio credentials) in your Render environment variables, or ask your school administrator to reset your password.',
  };
}
