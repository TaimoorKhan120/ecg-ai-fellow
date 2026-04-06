export default function Disclaimer({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <p className="text-xs text-slate-400 text-center leading-relaxed">
        AI output is decision support only and does not replace physician judgement.
        Clinical correlation required.
      </p>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex gap-3">
        <div className="flex-shrink-0 mt-0.5">
          <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-600 mb-1">Medical Disclaimer</p>
          <p className="text-xs text-slate-500 leading-relaxed">
            This AI-generated output is intended as decision support only. It does not replace the
            clinical judgement of a qualified physician. All findings must be interpreted in the
            context of the patient's clinical presentation. The treating physician remains solely
            responsible for all clinical decisions. Do not use this tool as the sole basis for
            diagnosis or treatment.
          </p>
        </div>
      </div>
    </div>
  );
}
