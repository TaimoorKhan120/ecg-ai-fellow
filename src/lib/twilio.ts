import type { ECGResult } from './anthropic';

export interface AlertData {
  impression: string;
  escalationReason: string | null;
  patientAge?: number | null;
  patientSex?: string | null;
  doctorName: string;
  scanId: string;
}

export async function sendSTEMIAlert(data: AlertData): Promise<{ sid: string; status: string } | null> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken  = process.env.TWILIO_AUTH_TOKEN;
  const from       = process.env.TWILIO_WHATSAPP_FROM;
  const to         = process.env.CARDIOLOGIST_ONCALL_WHATSAPP;
  const dept       = process.env.DEPARTMENT_NAME || 'Emergency Department';

  if (!accountSid || !authToken || !from || !to) {
    console.warn('[Twilio] WhatsApp alert skipped — Twilio credentials not configured');
    return null;
  }

  const patientDesc = [
    data.patientAge ? `${data.patientAge}y` : null,
    data.patientSex || null,
  ]
    .filter(Boolean)
    .join(' ');

  const now = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  const body = [
    `🚨 CARDIAC ALERT — ${dept}`,
    ``,
    `📋 *AI Impression:* ${data.impression}`,
    data.escalationReason ? `⚠️ *Reason:* ${data.escalationReason}` : null,
    patientDesc ? `👤 *Patient:* ${patientDesc}` : null,
    `👨‍⚕️ *Submitted by:* ${data.doctorName}`,
    `🕐 *Time:* ${now}`,
    ``,
    `Please call the Emergency Department immediately.`,
    `Ref: ${data.scanId.slice(0, 8).toUpperCase()}`,
  ]
    .filter((l) => l !== null)
    .join('\n');

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const params = new URLSearchParams({ From: from, To: to, Body: body });

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Twilio error ${response.status}: ${text}`);
  }

  const json = (await response.json()) as { sid: string; status: string };
  return json;
}
