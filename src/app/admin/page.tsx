'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNav from '@/components/BottomNav';

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  created_at: string;
  scan_count: number;
}

interface ScanRow {
  id: string;
  user_name: string;
  patient_age: number | null;
  patient_sex: string | null;
  complaint: string | null;
  confidence: number | null;
  escalated: number;
  doctor_confirmed: number | null;
  doctor_overrode: number | null;
  model_used: string | null;
  created_at: string;
}

type Tab = 'users' | 'scans';

export default function AdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('users');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [scans, setScans] = useState<ScanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  // Create user form
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', pin: '', role: 'doctor' });
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [uRes, sRes] = await Promise.all([
        fetch('/api/admin/users'),
        fetch('/api/scans'),
      ]);
      if (uRes.status === 403) { setForbidden(true); setLoading(false); return; }
      const uData = await uRes.json();
      setUsers(uData.users || []);

      if (sRes.ok) {
        const sData = await sRes.json();
        setScans(sData.scans || []);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setFormLoading(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { setFormError(data.error || 'Failed'); return; }
      setShowCreate(false);
      setForm({ name: '', email: '', pin: '', role: 'doctor' });
      await loadData();
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete(user: UserRow) {
    setDeleteLoading(true);
    try {
      await fetch(`/api/admin/users/${user.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadData();
    } finally {
      setDeleteLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4 p-6">
        <div className="text-6xl">🚫</div>
        <h1 className="text-xl font-semibold text-white">Admin access only</h1>
        <button onClick={() => router.push('/dashboard')} className="text-brand-400 underline text-sm">
          Back to dashboard
        </button>
      </div>
    );
  }

  const stemis = scans.filter(s => s.escalated === 1).length;
  const confirmed = scans.filter(s => s.doctor_confirmed === 1).length;

  return (
    <div className="min-h-screen bg-slate-950 pb-24">
      {/* Header */}
      <div className="bg-slate-900 border-b border-slate-800 px-4 py-4 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-white">Admin Panel</h1>
            <p className="text-xs text-slate-400">Manage access & review all activity</p>
          </div>
          <span className="text-xs bg-brand-900 text-brand-300 border border-brand-700 px-2 py-1 rounded-full font-medium">
            ADMIN
          </span>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 pt-4">
        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {[
            { label: 'Total Users', value: users.length, color: 'text-brand-400' },
            { label: 'Total Scans', value: scans.length, color: 'text-slate-300' },
            { label: 'STEMIs Flagged', value: stemis, color: 'text-critical-400' },
          ].map(c => (
            <div key={c.label} className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
              <div className={`text-2xl font-bold ${c.color}`}>{c.value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{c.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex bg-slate-900 border border-slate-800 rounded-xl p-1 mb-5">
          {(['users', 'scans'] as Tab[]).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === t
                  ? 'bg-brand-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t === 'users' ? `Users (${users.length})` : `All Scans (${scans.length})`}
            </button>
          ))}
        </div>

        {/* Users Tab */}
        {tab === 'users' && (
          <div className="space-y-3">
            <button
              onClick={() => setShowCreate(true)}
              className="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create New User
            </button>

            {users.map(u => (
              <div key={u.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-white truncate">{u.name}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        u.role === 'admin'
                          ? 'bg-brand-900 text-brand-300 border border-brand-700'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}>
                        {u.role.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-sm text-slate-400 truncate mt-0.5">{u.email}</p>
                    <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                      <span>{u.scan_count} scans</span>
                      <span>Joined {new Date(u.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => setDeleteTarget(u)}
                    className="flex-shrink-0 text-slate-500 hover:text-critical-400 transition-colors p-1"
                    title="Delete user"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}

            {users.length === 0 && (
              <p className="text-center text-slate-500 py-8">No users found.</p>
            )}
          </div>
        )}

        {/* Scans Tab */}
        {tab === 'scans' && (
          <div className="space-y-3">
            {scans.map(s => {
              const result = s as ScanRow & { ai_result?: string };
              let impression = '';
              try {
                if ((result as unknown as { ai_result: string }).ai_result) {
                  const parsed = JSON.parse((result as unknown as { ai_result: string }).ai_result);
                  impression = parsed.impression || '';
                }
              } catch { /* empty */ }

              return (
                <button
                  key={s.id}
                  onClick={() => router.push(`/report/${s.id}`)}
                  className="w-full text-left bg-slate-900 border border-slate-800 hover:border-slate-600 rounded-xl p-4 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        {s.escalated === 1 && (
                          <span className="text-xs bg-critical-950 text-critical-400 border border-critical-800 px-2 py-0.5 rounded-full font-bold">
                            STEMI
                          </span>
                        )}
                        {s.doctor_confirmed === 1 && (
                          <span className="text-xs bg-success-950 text-success-400 border border-success-800 px-2 py-0.5 rounded-full">
                            Confirmed
                          </span>
                        )}
                        {s.doctor_overrode === 1 && (
                          <span className="text-xs bg-warning-950 text-warning-400 border border-warning-800 px-2 py-0.5 rounded-full">
                            Overridden
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-white font-medium">{s.user_name}</p>
                      {impression && (
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">{impression}</p>
                      )}
                      <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                        {s.patient_age && <span>{s.patient_age}y {s.patient_sex || ''}</span>}
                        {s.complaint && <span className="truncate">{s.complaint}</span>}
                        <span className="ml-auto flex-shrink-0">{new Date(s.created_at).toLocaleString()}</span>
                      </div>
                    </div>
                    <svg className="w-4 h-4 text-slate-600 flex-shrink-0 mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </button>
              );
            })}

            {scans.length === 0 && (
              <p className="text-center text-slate-500 py-8">No scans yet.</p>
            )}
          </div>
        )}
      </div>

      {/* Create User Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-white mb-4">Create New User</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Dr. Jane Smith"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="jane@hospital.com"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">PIN (4–8 digits)</label>
                <input
                  type="password"
                  required
                  inputMode="numeric"
                  minLength={4}
                  maxLength={8}
                  value={form.pin}
                  onChange={e => setForm(f => ({ ...f, pin: e.target.value.replace(/\D/g, '') }))}
                  placeholder="••••"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Role</label>
                <select
                  value={form.role}
                  onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-500 text-sm"
                >
                  <option value="doctor">Doctor</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              {formError && <p className="text-critical-400 text-sm">{formError}</p>}
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => { setShowCreate(false); setFormError(''); }}
                  className="flex-1 py-3 rounded-xl border border-slate-700 text-slate-300 text-sm font-medium hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {formLoading ? 'Creating…' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-white mb-2">Delete User?</h2>
            <p className="text-slate-400 text-sm mb-1">
              <span className="text-white font-medium">{deleteTarget.name}</span> ({deleteTarget.email})
            </p>
            <p className="text-critical-400 text-sm mb-5">
              This will permanently delete the user and all {deleteTarget.scan_count} of their scans.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-3 rounded-xl border border-slate-700 text-slate-300 text-sm font-medium hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteTarget)}
                disabled={deleteLoading}
                className="flex-1 py-3 rounded-xl bg-critical-600 hover:bg-critical-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {deleteLoading ? 'Deleting…' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
