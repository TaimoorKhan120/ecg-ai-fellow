import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSession } from '@/lib/auth';
import { getScansByUser } from '@/lib/db';
import BottomNav from '@/components/BottomNav';
import type { ECGScan } from '@/lib/db';
import type { ECGResult } from '@/lib/anthropic';

function ScanCard({ scan }: { scan: ECGScan }) {
  const result: ECGResult | null = scan.ai_result ? JSON.parse(scan.ai_result) : null;
  const escalated = scan.escalated === 1;

  const dateLabel = new Date(scan.created_at).toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short',
  });
  const timeLabel = new Date(scan.created_at).toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit',
  });

  const patientDesc = [
    scan.patient_age ? `${scan.patient_age}y` : null,
    scan.patient_sex || null,
  ].filter(Boolean).join(' · ');

  const doctorOverride  = scan.doctor_overrode === 1;
  const doctorConfirmed = scan.doctor_confirmed === 1;

  return (
    <Link href={`/report/${scan.id}`}
      className="card p-4 flex gap-4 hover:shadow-md transition-all active:scale-[0.98] animate-slide-up">
      {/* Left accent */}
      <div className={`w-1 rounded-full flex-shrink-0 self-stretch ${escalated ? 'bg-critical-500' : 'bg-success-500'}`} />

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 mb-1.5">
          <div>
            <p className="font-bold text-slate-900 text-sm truncate">
              {result?.rhythm || 'Unknown Rhythm'}
            </p>
            {patientDesc && (
              <p className="text-xs text-slate-400">{patientDesc}</p>
            )}
          </div>
          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            {escalated && !doctorOverride && (
              <span className="badge-critical">STEMI Alert</span>
            )}
            {doctorOverride && (
              <span className="badge-warning">Overridden</span>
            )}
            {doctorConfirmed && !doctorOverride && (
              <span className="badge-success">Confirmed</span>
            )}
          </div>
        </div>

        <p className="text-sm text-slate-600 line-clamp-2 mb-2">
          {result?.impression}
        </p>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span>{dateLabel} at {timeLabel}</span>
          {result?.rate && <span>· {result.rate} bpm</span>}
          {result?.confidence && (
            <span className={`font-medium ${
              result.confidence <= 2 ? 'text-critical-500' :
              result.confidence === 3 ? 'text-warning-500' : 'text-success-600'
            }`}>
              Conf: {result.confidence}/5
            </span>
          )}
        </div>
      </div>

      <svg className="w-4 h-4 text-slate-300 self-center flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
    </Link>
  );
}

// Group scans by date
function groupByDate(scans: ECGScan[]): Map<string, ECGScan[]> {
  const groups = new Map<string, ECGScan[]>();
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  for (const scan of scans) {
    const d = new Date(scan.created_at);
    let key: string;
    if (d.toDateString() === today.toDateString())     key = 'Today';
    else if (d.toDateString() === yesterday.toDateString()) key = 'Yesterday';
    else key = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(scan);
  }

  return groups;
}

export default async function HistoryPage() {
  const session = await getSession();
  if (!session) redirect('/');

  const scans  = await getScansByUser(session.sub, 100);
  const groups = groupByDate(scans);
  const totalSTEMI = scans.filter((s) => s.escalated === 1).length;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 px-4 py-5">
        <div className="max-w-lg mx-auto">
          <h1 className="font-bold text-xl text-slate-900">Scan History</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            {scans.length} total · {totalSTEMI} STEMI alerts
          </p>
        </div>
      </div>

      <div className="page-container pt-4">
        {scans.length === 0 && (
          <div className="card p-12 text-center">
            <div className="w-20 h-20 bg-slate-100 rounded-3xl mx-auto flex items-center justify-center mb-5">
              <svg className="w-10 h-10 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-slate-400 font-medium">No scan history yet</p>
            <p className="text-slate-300 text-sm mt-1">Your ECG analyses will appear here</p>
            <Link href="/scan" className="btn-primary mt-6 inline-flex">
              Scan First ECG
            </Link>
          </div>
        )}

        {Array.from(groups.entries()).map(([dateLabel, dayScans]) => (
          <div key={dateLabel} className="mb-6">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 px-1">
              {dateLabel}
            </p>
            <div className="space-y-3">
              {dayScans.map((scan) => (
                <ScanCard key={scan.id} scan={scan} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <BottomNav />
    </div>
  );
}
