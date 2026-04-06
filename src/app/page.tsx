'use client';
import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail]       = useState('doctor@ecgfellow.app');
  const [pin, setPin]           = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const pinInputs               = useRef<(HTMLInputElement | null)[]>([]);

  const handlePinChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const digits = value.slice(-1);
    const newPin = pin.split('');
    newPin[index] = digits;
    const joined = newPin.join('').slice(0, 6);
    setPin(joined);
    setError('');

    if (digits && index < 5) {
      pinInputs.current[index + 1]?.focus();
    }
  };

  const handlePinKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      const newPin = pin.slice(0, index);
      setPin(newPin);
      pinInputs.current[index - 1]?.focus();
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 6) { setError('Enter your 6-digit PIN'); return; }

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), pin }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
        setPin('');
        pinInputs.current[0]?.focus();
      } else {
        router.push('/dashboard');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-900 via-brand-800 to-brand-700 flex flex-col">
      {/* Header */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 pt-16 pb-8">
        {/* Logo */}
        <div className="mb-8 animate-slide-up">
          <div className="w-24 h-24 rounded-3xl bg-white/10 backdrop-blur flex items-center justify-center mb-6 mx-auto">
            <svg viewBox="0 0 80 80" className="w-16 h-16" fill="none">
              <polyline
                points="8,40 22,40 28,18 34,62 40,28 46,48 52,38 58,40 72,40"
                stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
              />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white text-center tracking-tight">
            ECG AI Fellow
          </h1>
          <p className="text-brand-200 text-center mt-2 text-sm font-medium">
            AI-Assisted Cardiac Interpretation
          </p>
        </div>

        {/* Login card */}
        <div className="w-full max-w-sm animate-slide-up" style={{ animationDelay: '0.1s' }}>
          <div className="bg-white rounded-3xl shadow-2xl p-8">
            <form onSubmit={handleLogin} className="space-y-6">
              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-2 uppercase tracking-wider">
                  Doctor Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(''); }}
                  className="input"
                  placeholder="doctor@hospital.com"
                  autoComplete="email"
                  required
                />
              </div>

              {/* PIN */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-3 uppercase tracking-wider">
                  6-Digit PIN
                </label>
                <div className="flex gap-2 justify-center">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <input
                      key={i}
                      ref={(el) => { pinInputs.current[i] = el; }}
                      type="password"
                      inputMode="numeric"
                      maxLength={1}
                      value={pin[i] || ''}
                      onChange={(e) => handlePinChange(i, e.target.value)}
                      onKeyDown={(e) => handlePinKeyDown(i, e)}
                      className={`w-11 h-14 text-center text-xl font-bold rounded-xl border-2
                        transition-all duration-150 focus:outline-none
                        ${error
                          ? 'border-critical-400 bg-critical-50 focus:border-critical-500'
                          : pin[i]
                            ? 'border-brand-500 bg-brand-50 focus:border-brand-600'
                            : 'border-slate-200 bg-slate-50 focus:border-brand-400'
                        }`}
                    />
                  ))}
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="flex items-center gap-2 bg-critical-50 border border-critical-200
                  text-critical-700 rounded-xl px-4 py-3">
                  <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd"
                      d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                      clipRule="evenodd" />
                  </svg>
                  <span className="text-sm">{error}</span>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading || pin.length < 6}
                className="btn-primary w-full text-base py-4"
              >
                {loading ? (
                  <>
                    <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg>
                    Signing in…
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round"
                        d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                    </svg>
                    Sign In
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Legal footer */}
      <div className="px-6 pb-10 text-center animate-slide-up" style={{ animationDelay: '0.2s' }}>
        <p className="text-brand-300 text-xs leading-relaxed max-w-sm mx-auto">
          For authorised emergency department staff only.
          AI output is decision support only — does not replace physician judgement.
          Clinical correlation is mandatory.
        </p>
        <p className="text-brand-400 text-xs mt-3">
          Default login: doctor@ecgfellow.app &nbsp;|&nbsp; PIN: 123456
        </p>
      </div>
    </div>
  );
}
