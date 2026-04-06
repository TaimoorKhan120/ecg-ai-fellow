'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ConfirmButtons({ scanId }: { scanId: string }) {
  const router = useRouter();
  const [loading, setLoading]         = useState<string | null>(null);
  const [showOverride, setShowOverride] = useState(false);
  const [reason, setReason]           = useState('');
  const [done, setDone]               = useState(false);
  const [result, setResult]           = useState('');

  const handleAction = async (action: 'confirm' | 'override') => {
    if (action === 'override' && !showOverride) {
      setShowOverride(true);
      return;
    }

    setLoading(action);
    try {
      const res = await fetch(`/api/scans/${scanId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason: reason || undefined }),
      });
      if (res.ok) {
        setDone(true);
        setResult(action === 'confirm'
          ? 'STEMI Confirmed — Cath lab should be notified'
          : `Override recorded — Not STEMI${reason ? ` (${reason})` : ''}`);
        router.refresh();
      }
    } catch {
      /* silent */
    } finally {
      setLoading(null);
    }
  };

  if (done) {
    return (
      <div className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600 font-medium">
        ✓ {result}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {showOverride && (
        <div className="animate-slide-up">
          <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
            Override Reason (optional)
          </label>
          <input
            type="text"
            className="input"
            placeholder="e.g. Known LBBB, paced rhythm, LVH…"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            autoFocus
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => handleAction('confirm')}
          disabled={!!loading}
          className="btn-critical flex-col gap-1 py-4 text-center"
        >
          {loading === 'confirm' ? (
            <svg className="w-5 h-5 animate-spin mx-auto" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          ) : (
            <>
              <svg className="w-5 h-5 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              <span className="text-xs font-bold">Confirm STEMI</span>
              <span className="text-xs text-white/70">Notify cath lab</span>
            </>
          )}
        </button>

        <button
          onClick={() => handleAction('override')}
          disabled={!!loading}
          className="btn-ghost border border-slate-200 flex-col gap-1 py-4 text-center"
        >
          {loading === 'override' ? (
            <svg className="w-5 h-5 animate-spin mx-auto" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          ) : (
            <>
              <svg className="w-5 h-5 mx-auto text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span className="text-xs font-bold text-slate-700">Override</span>
              <span className="text-xs text-slate-400">Not STEMI</span>
            </>
          )}
        </button>
      </div>

      {showOverride && (
        <button
          onClick={() => handleAction('override')}
          disabled={!!loading}
          className="btn-ghost w-full border border-slate-200"
        >
          Confirm Override — Not STEMI
        </button>
      )}

      <p className="text-xs text-slate-400 text-center">
        Your decision is logged with timestamp for monthly audit
      </p>
    </div>
  );
}
