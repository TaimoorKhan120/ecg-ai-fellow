import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { getSession } from '@/lib/auth';
import { createScan, createAlert } from '@/lib/db';
import { analyzeECG } from '@/lib/anthropic';
import { sendSTEMIAlert } from '@/lib/twilio';

export const maxDuration = 60; // Allow up to 60s for AI response

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid form data' }, { status: 400 });
  }

  const imageFile = formData.get('image') as File | null;
  if (!imageFile) {
    return NextResponse.json({ error: 'No image provided' }, { status: 400 });
  }

  // Check file size (max 12 MB)
  if (imageFile.size > 12 * 1024 * 1024) {
    return NextResponse.json({ error: 'Image too large (max 12 MB)' }, { status: 413 });
  }

  const patientAge    = formData.get('age')       ? Number(formData.get('age'))       : null;
  const patientSex    = (formData.get('sex')      as string | null) || null;
  const complaint     = (formData.get('complaint') as string | null) || null;
  const painOnset     = (formData.get('onset')    as string | null) || null;

  // Convert image to base64
  const imageBuffer = await imageFile.arrayBuffer();
  const imageBase64 = Buffer.from(imageBuffer).toString('base64');
  const mediaType   = imageFile.type || 'image/jpeg';

  // Run AI analysis
  let aiResult;
  try {
    aiResult = await analyzeECG(imageBase64, mediaType, {
      age: patientAge,
      sex: patientSex,
      complaint,
      onset: painOnset,
    });
  } catch (err) {
    console.error('[scan] AI analysis failed:', err);
    return NextResponse.json(
      { error: 'AI analysis failed. Please check your Anthropic API key and try again.' },
      { status: 502 }
    );
  }

  const scanId = randomUUID();

  // Persist to database
  try {
    await createScan({
      id: scanId,
      user_id: session.sub,
      image_path: null,
      patient_age: patientAge,
      patient_sex: patientSex,
      complaint,
      pain_onset: painOnset,
      ai_result: JSON.stringify(aiResult),
      confidence: aiResult.confidence,
      escalated: aiResult.escalate ? 1 : 0,
      doctor_confirmed: null,
      doctor_overrode: null,
      override_reason: null,
      model_used: aiResult.model_used || null,
    });
  } catch (err) {
    console.error('[scan] DB write failed:', err);
    return NextResponse.json({ error: 'Failed to save scan. Please try again.' }, { status: 500 });
  }

  // Send WhatsApp alert if STEMI flagged
  if (aiResult.escalate) {
    try {
      const alertResult = await sendSTEMIAlert({
        impression: aiResult.impression,
        escalationReason: aiResult.escalation_reason,
        patientAge,
        patientSex,
        doctorName: session.name,
        scanId,
      });

      if (alertResult) {
        await createAlert({
          id: randomUUID(),
          scan_id: scanId,
          recipient_number: process.env.CARDIOLOGIST_ONCALL_WHATSAPP || null,
          message_body: aiResult.impression,
          twilio_status: alertResult.status,
        });
      }
    } catch (err) {
      console.error('[scan] WhatsApp alert failed:', err);
      // Non-fatal — scan result still returned
    }
  }

  return NextResponse.json({ scanId, result: aiResult });
}
