import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSession } from '@/lib/auth';
import { getScansByUser, getTodayStats } from '@/lib/db';
import BottomNav from '@/components/BottomNav';
import Disclaimer from '@/components/Disclaimer';
import LogoutButton from './LogoutButton';
import type { ECGScan } from '@/lib/db';

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Today';
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function ScanRow({ scan }: { scan: ECGScan }) {
  const result = scan.ai_result ? JSON.parse(scan.ai_result) : null;
  const escalated = scan.escalated === 1;

  return (
    <Link href={`/report/${scan.id}`}
      className="flex items-center gap-4 p-4 hover:bg-slate-50 transition-colors rounded-xl -mx-1">
      {/* Icon */}
      <div className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center
        ${escalated ? 'bg-critical-100' : 'bg-success-100'}`}>
        {escalated ? (
          <svg className="w-5 h-5 text-critical-600" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd" />
          </svg>
        ) : (
          <svg className="w-5 h-5 text-success-600" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd" />
          </svg>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900 truncate">
          {result?.rhythm || 'ECG Analysis'}
        </p>
        <p className="text-xs text-slate-400 mt-0.5">
          {formatDate(scan.created_at)} at {formatTime(scan.created_at)}
          {result?.rate ? ` · ${result.rate} bpm` : ''}
        </p>
      </div>

      {/* Badge */}
      <div className="flex items-center gap-2">
        {escalated && (
          <span className="badge-critical">STEMI</span>
        )}
        <svg className="w-4 h-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
    </Link>
  );
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect('/');

  const [recentScans, todayStats] = await Promise.all([
    getScansByUser(session.sub, 5),
    getTodayStats(session.sub),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-gradient-to-br from-brand-800 to-brand-600 px-6 pt-8 pb-24">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-brand-200 text-xs font-medium uppercase tracking-wider">Welcome back</p>
              <h1 className="text-white text-xl font-bold mt-0.5">{session.name}</h1>
            </div>
            <LogoutButton />
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white/10 backdrop-blur rounded-2xl p-4">
              <p className="text-brand-200 text-xs font-medium">Today&apos;s Scans</p>
              <p className="text-white text-3xl font-bold mt-1">{todayStats.total}</p>
            </div>
            <div className="bg-white/10 backdrop-blur rounded-2xl p-4">
              <p className="text-brand-200 text-xs font-medium">STEMI Alerts</p>
              <p className={`text-3xl font-bold mt-1 ${todayStats.escalated > 0 ? 'text-red-300' : 'text-white'}`}>
                {todayStats.escalated}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main content — overlaps header */}
      <div className="page-container -mt-16">
        {/* Scan button */}
        <div className="card p-1 mb-4 shadow-lg shadow-brand-100">
          <Link href="/scan"
            className="flex items-center gap-4 p-5 rounded-xl bg-gradient-to-r from-brand-600 to-brand-500
              text-white hover:from-brand-700 hover:to-brand-600 transition-all active:scale-[0.98]">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
              <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div>
              <p className="font-bold text-lg">Scan New ECG</p>
              <p className="text-white/70 text-sm">Photo → AI report in ~15 seconds</p>
            </div>
            <svg className="w-5 h-5 text-white/60 ml-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </div>

        {/* Quick guidelines */}
        <div className="card p-5 mb-4">
          <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
            <svg className="w-4 h-4 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Capture Tips
          </h3>
          <ul className="space-y-2">
            {[
              'Place ECG flat on desk — no crumples or folds',
              'Ensure all 12 leads are visible in frame',
              'Use overhead light — avoid direct flash or window glare',
              'Hold phone perpendicular (not at an angle)',
            ].map((tip) => (
              <li key={tip} className="flex items-start gap-2 text-xs text-slate-500">
                <svg className="w-3.5 h-3.5 text-brand-400 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd" />
                </svg>
                {tip}
              </li>
            ))}
          </ul>
        </div>

        {/* Recent scans */}
        {recentScans.length > 0 && (
          <div className="card p-5 mb-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-700">Recent Scans</h3>
              <Link href="/history" className="text-xs text-brand-600 font-medium">View all</Link>
            </div>
            <div className="divide-y divide-slate-50">
              {recentScans.map((scan) => (
                <ScanRow key={scan.id} scan={scan} />
              ))}
            </div>
          </div>
        )}

        {recentScans.length === 0 && (
          <div className="card p-8 text-center mb-4">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl mx-auto flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-slate-400 text-sm">No scans yet — tap <strong>Scan New ECG</strong> to begin</p>
          </div>
        )}

        <Disclaimer compact />
      </div>

      <BottomNav />
    </div>
  );
}
