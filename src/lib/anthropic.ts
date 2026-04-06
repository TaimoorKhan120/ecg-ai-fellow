import Anthropic from '@anthropic-ai/sdk';
import { getSystemPrompt, type PatientContext } from './prompt';

export interface ECGResult {
  rate: number;
  rhythm: string;
  pr_interval_ms: number | null;
  qrs_duration_ms: number | null;
  qtc_ms: number | null;
  axis: string;
  st_changes: {
    anterior: string;
    inferior: string;
    lateral: string;
    posterior_signs: string;
    avr: string;
  };
  t_wave_changes: string;
  pattern_flags: string[];
  impression: string;
  confidence: 1 | 2 | 3 | 4 | 5;
  escalate: boolean;
  escalation_reason: string | null;
  image_quality: 'good' | 'acceptable' | 'poor';
  caveat: string;
  model_used?: string;
}

const PRIMARY_MODEL =
  process.env.ANTHROPIC_MODEL_PRIMARY || 'claude-opus-4-6';
const FAST_MODEL =
  process.env.ANTHROPIC_MODEL_FAST || 'claude-sonnet-4-6';
const CONFIDENCE_THRESHOLD = parseInt(
  process.env.CONFIDENCE_THRESHOLD_FOR_OPUS || '3'
);

function getClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY environment variable is not set');
  return new Anthropic({ apiKey });
}

async function callModel(
  client: Anthropic,
  imageBase64: string,
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif',
  systemPrompt: string,
  model: string
): Promise<ECGResult> {
  const response = await client.messages.create({
    model,
    max_tokens: 1200,
    system: systemPrompt,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: mediaType, data: imageBase64 },
          },
          {
            type: 'text',
            text: 'Analyse this ECG and respond with your interpretation in the specified JSON format only.',
          },
        ],
      },
    ],
  });

  const block = response.content[0];
  if (block.type !== 'text') throw new Error('Unexpected response type from AI model');

  const jsonMatch = block.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('AI response did not contain valid JSON');

  const result = JSON.parse(jsonMatch[0]) as ECGResult;
  result.model_used = model;
  return result;
}

export async function analyzeECG(
  imageBase64: string,
  mediaType: string,
  patientContext: PatientContext
): Promise<ECGResult> {
  const client = getClient();
  const systemPrompt = getSystemPrompt(patientContext);
  const mtype = (mediaType || 'image/jpeg') as
    'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';

  // Single-pass analysis with fast model (Sonnet) — keeps response under serverless timeout
  const result = await callModel(client, imageBase64, mtype, systemPrompt, FAST_MODEL);
  result.model_used = FAST_MODEL;
  return result;
}
