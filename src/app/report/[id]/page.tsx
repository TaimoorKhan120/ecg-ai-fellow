import { redirect, notFound } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getScanById } from '@/lib/db';
import BottomNav from '@/components/BottomNav';
import Disclaimer from '@/components/Disclaimer';
import ConfidenceIndicator from '@/components/ConfidenceIndicator';
import ConfirmButtons from './ConfirmButtons';
import type { ECGResult } from '@/lib/anthropic';

function IntervalTag({ label, value, unit }: { label: string; value: number | null; unit: string }) {
  if (value === null) return null;
  const isQtcHigh = label === 'QTc' && value > 460;
  return (
    <div className={`text-center p-3 rounded-xl ${isQtcHigh ? 'bg-warning-50 border border-warning-200' : 'bg-slate-50'}`}>
      <p className={`text-xs font-medium mb-1 ${isQtcHigh ? 'text-warning-600' : 'text-slate-400'}`}>{label}</p>
      <p className={`font-bold text-lg ${isQtcHigh ? 'text-warning-700' : 'text-slate-800'}`}>
        {value}
        <span className="text-xs font-normal ml-0.5">{unit}</span>
      </p>
    </div>
  );
}

function STField({ label, value }: { label: string; value: string }) {
  if (!value || value.toLowerCase().includes('normal') || value.toLowerCase().includes('no sig')) {
    return (
      <div className="flex items-start gap-3 py-2.5 border-b border-slate-50 last:border-0">
        <div className="w-2 h-2 rounded-full bg-success-400 mt-1.5 flex-shrink-0" />
        <div>
          <p className="text-xs font-semibold text-slate-400">{label}</p>
          <p className="text-sm text-slate-600 mt-0.5">{value || 'Normal'}</p>
        </div>
      </div>
    );
  }

  const isCritical = /elevation|stemi|depression|occlusion|ischae?mi/i.test(value);
  return (
    <div className={`flex items-start gap-3 py-2.5 border-b border-slate-50 last:border-0
      ${isCritical ? 'bg-critical-50 -mx-4 px-4 rounded-lg' : ''}`}>
      <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${isCritical ? 'bg-critical-500' : 'bg-warning-500'}`} />
      <div>
        <p className={`text-xs font-semibold ${isCritical ? 'text-critical-600' : 'text-warning-600'}`}>{label}</p>
        <p className="text-sm text-slate-800 mt-0.5 font-medium">{value}</p>
      </div>
    </div>
  );
}

export default async function ReportPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) redirect('/');

  const scan = await getScanById(params.id);
  if (!scan) notFound();

  if (session.role !== 'admin' && scan.user_id !== session.sub) redirect('/dashboard');

  const result: ECGResult | null = scan.ai_result ? JSON.parse(scan.ai_result) : null;
  if (!result) notFound();

  const escalated   = scan.escalated === 1;
  const lowQuality  = result.confidence <= 2;
  const midQuality  = result.confidence === 3;
  const confirmed   = scan.doctor_confirmed !== null;

  const scanDate = new Date(scan.created_at).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  const patientDesc = [
    scan.patient_age ? `${scan.patient_age}y` : null,
    scan.patient_sex || null,
    scan.complaint || null,
  ].filter(Boolean).join(' · ');

  return (
    <div className="min-h-screen bg-slate-50">
      {/* ── STEMI Alert Banner ── */}
      {escalated && (
        <div className="bg-critical-600 text-white px-4 py-4 animate-slide-up">
          <div className="max-w-lg mx-auto flex items-start gap-3">
            <div className="pulse-ring w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 mt-0.5">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd"
                  d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd" />
              </svg>
            </div>
            <div className="flex-1">
              <p className="font-bold text-lg">STEMI / Cardiac Alert</p>
              {result.escalation_reason && (
                <p className="text-white/80 text-sm mt-0.5">{result.escalation_reason}</p>
              )}
              <p className="text-white/60 text-xs mt-1">
                Cardiologist alert sent · Confirmation required below
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Quality Warnings ── */}
      {lowQuality && (
        <div className="bg-warning-500 text-white px-4 py-3 max-w-lg mx-auto mt-0">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                clipRule="evenodd" />
            </svg>
            <p className="text-sm font-semibold">
              Image quality insufficient for reliable interpretation — please retake and resubmit, or seek senior review immediately.
            </p>
          </div>
        </div>
      )}

      {midQuality && !lowQuality && (
        <div className="bg-yellow-50 border-b border-yellow-200 px-4 py-2.5">
          <div className="max-w-lg mx-auto flex items-center gap-2">
            <svg className="w-4 h-4 text-yellow-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                clipRule="evenodd" />
            </svg>
            <p className="text-xs text-yellow-700 font-medium">
              Moderate confidence — senior physician review recommended.
            </p>
          </div>
        </div>
      )}

      {/* ── Top bar ── */}
      <div className="bg-white border-b border-slate-100 px-4 py-3 flex items-center gap-3">
        <div className="max-w-lg mx-auto w-full flex items-center gap-3">
          <a href="/history"
            className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-colors flex-shrink-0">
            <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </a>
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-slate-900 text-base">ECG Report</h1>
            <p className="text-xs text-slate-400">{scanDate}</p>
          </div>
          {result.model_used?.includes('senior') && (
            <span className="badge-info text-xs">Senior AI Review</span>
          )}
        </div>
      </div>

      <div className="page-container pt-4 animate-slide-up">
        {/* ── Patient / Scan info ── */}
        {patientDesc && (
          <div className="card p-4 mb-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium">Patient</p>
              <p className="text-sm font-semibold text-slate-800">{patientDesc}</p>
              {scan.pain_onset && (
                <p className="text-xs text-slate-400">Onset: {scan.pain_onset}</p>
              )}
            </div>
          </div>
        )}

        {/* ── AI Impression ── */}
        <div className={`card p-5 mb-4 border-l-4 ${escalated ? 'border-l-critical-500' : 'border-l-brand-500'}`}>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">AI Impression</p>
          <p className="text-slate-800 leading-relaxed">{result.impression}</p>

          {result.pattern_flags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {result.pattern_flags.map((flag) => (
                <span key={flag}
                  className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    escalated ? 'bg-critical-100 text-critical-700' : 'bg-warning-100 text-warning-700'
                  }`}>
                  {flag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* ── Vitals ── */}
        <div className="card p-5 mb-4">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Rhythm &amp; Intervals</p>

          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="text-center p-3 bg-brand-50 rounded-xl">
              <p className="text-xs font-medium text-brand-600 mb-1">Rate</p>
              <p className="font-bold text-xl text-brand-800">
                {result.rate}
                <span className="text-xs font-normal ml-0.5">bpm</span>
              </p>
            </div>
            <IntervalTag label="PR"  value={result.pr_interval_ms}  unit="ms" />
            <IntervalTag label="QRS" value={result.qrs_duration_ms} unit="ms" />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <IntervalTag label="QTc" value={result.qtc_ms} unit="ms" />
            <div className="text-center p-3 bg-slate-50 rounded-xl">
              <p className="text-xs font-medium text-slate-400 mb-1">Axis</p>
              <p className="font-bold text-base text-slate-800 leading-tight">{result.axis}</p>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-50">
            <p className="text-xs font-medium text-slate-400 mb-1">Rhythm</p>
            <p className="text-sm font-semibold text-slate-800">{result.rhythm}</p>
          </div>
        </div>

        {/* ── ST Changes ── */}
        <div className="card p-5 mb-4">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">ST Segment Analysis</p>
          <STField label="Anterior (V1–V4)"         value={result.st_changes.anterior} />
          <STField label="Inferior (II, III, aVF)"  value={result.st_changes.inferior} />
          <STField label="Lateral (I, aVL, V5–V6)"  value={result.st_changes.lateral} />
          <STField label="Posterior signs (V1–V3)"  value={result.st_changes.posterior_signs} />
          <STField label="aVR"                       value={result.st_changes.avr} />
        </div>

        {/* ── T-wave changes ── */}
        {result.t_wave_changes && (
          <div className="card p-5 mb-4">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">T-Wave Morphology</p>
            <p className="text-sm text-slate-700">{result.t_wave_changes}</p>
          </div>
        )}

        {/* ── Confidence ── */}
        <div className="card p-5 mb-4">
          <ConfidenceIndicator confidence={result.confidence} quality={result.image_quality} />
        </div>

        {/* ── Doctor Confirmation (STEMI cases) ── */}
        {escalated && (
          <div className="card p-5 mb-4">
            <p className="text-sm font-bold text-slate-800 mb-1">Physician Decision Required</p>
            <p className="text-xs text-slate-500 mb-4">
              This ECG has triggered a cardiac alert. Your decision is logged for audit.
            </p>

            {confirmed ? (
              <div className={`rounded-xl px-4 py-3 text-sm font-semibold flex items-center gap-2 ${
                scan.doctor_overrode === 1
                  ? 'bg-slate-100 text-slate-600'
                  : 'bg-success-50 text-success-700 border border-success-200'
              }`}>
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd" />
                </svg>
                {scan.doctor_overrode === 1
                  ? `Decision recorded: Override — Not STEMI${scan.override_reason ? ` (${scan.override_reason})` : ''}`
                  : 'Decision recorded: STEMI Confirmed — Cath lab notified'}
              </div>
            ) : (
              <ConfirmButtons scanId={scan.id} />
            )}
          </div>
        )}

        {/* ── Disclaimer ── */}
        <Disclaimer />

        {/* Ref */}
        <p className="text-center text-xs text-slate-300 mt-4 mb-2">
          Ref: {params.id.slice(0, 8).toUpperCase()} · {scan.model_used || 'AI'}
        </p>
      </div>

      <BottomNav />
    </div>
  );
}
