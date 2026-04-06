'use client';
import { useState, useRef, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import BottomNav from '@/components/BottomNav';

type Step = 'capture' | 'context' | 'processing';
type Quality = 'good' | 'dark' | 'bright' | 'unknown';

export default function ScanPage() {
  const router = useRouter();
  const [step, setStep]             = useState<Step>('capture');
  const [imageFile, setImageFile]   = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [error, setError]           = useState('');

  // Camera refs
  const videoRef    = useRef<HTMLVideoElement>(null);
  const canvasRef   = useRef<HTMLCanvasElement>(null);
  const fileRef     = useRef<HTMLInputElement>(null);
  const streamRef   = useRef<MediaStream | null>(null);
  const [cameraOn, setCameraOn]     = useState(false);
  const [cameraError, setCameraError] = useState('');

  // Overlay controls
  const [showGrid, setShowGrid]     = useState(false);
  const [tilt, setTilt]             = useState(0);         // degrees from level
  const [quality, setQuality]       = useState<Quality>('unknown');
  const [cameraReady, setCameraReady] = useState(false);
  const qualityTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Patient context
  const [age, setAge]           = useState('');
  const [sex, setSex]           = useState('');
  const [complaint, setComplaint] = useState('');
  const [onset, setOnset]       = useState('');
  const [processing, setProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState(0);

  // ── Device orientation (tilt) ───────────────────────────────────────────
  useEffect(() => {
    function handleOrientation(e: DeviceOrientationEvent) {
      // gamma = left/right tilt (-90 to 90)
      if (e.gamma !== null) setTilt(Math.round(e.gamma));
    }
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, []);

  // ── Live brightness check ───────────────────────────────────────────────
  const checkBrightness = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Sample a small region (faster)
    canvas.width = 80; canvas.height = 60;
    ctx.drawImage(videoRef.current, 0, 0, 80, 60);
    const data = ctx.getImageData(0, 0, 80, 60).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
    }
    const avg = sum / (data.length / 4);
    if (avg < 55) setQuality('dark');
    else if (avg > 220) setQuality('bright');
    else setQuality('good');
  }, []);

  // ── Camera ──────────────────────────────────────────────────────────────
  const startCamera = useCallback(async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setCameraOn(true);
      setCameraReady(false);
      // Start brightness polling
      qualityTimerRef.current = setInterval(checkBrightness, 800);
    } catch {
      setCameraError('Camera access denied. Please use file upload instead.');
    }
  }, [checkBrightness]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
    setCameraReady(false);
    if (qualityTimerRef.current) {
      clearInterval(qualityTimerRef.current);
      qualityTimerRef.current = null;
    }
    setQuality('unknown');
  }, []);

  // Resize image to max 1600px wide and compress to keep under 4MB
  const compressImage = useCallback((sourceCanvas: HTMLCanvasElement): Promise<Blob> => {
    return new Promise((resolve) => {
      const MAX_W = 1600;
      let { width, height } = sourceCanvas;
      if (width > MAX_W) { height = Math.round(height * MAX_W / width); width = MAX_W; }
      const out = document.createElement('canvas');
      out.width = width; out.height = height;
      out.getContext('2d')?.drawImage(sourceCanvas, 0, 0, width, height);
      out.toBlob((b) => resolve(b!), 'image/jpeg', 0.85);
    });
  }, []);

  const capturePhoto = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const blob = await compressImage(canvas);
    const file = new File([blob], 'ecg-capture.jpg', { type: 'image/jpeg' });
    setImageFile(file);
    setImagePreview(URL.createObjectURL(blob));
    stopCamera();
    setStep('context');
  }, [stopCamera, compressImage]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Please select an image file'); return; }
    if (file.size > 20 * 1024 * 1024) { setError('Image too large (max 20 MB)'); return; }
    // Compress via canvas before upload
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = async () => {
      const canvas = document.createElement('canvas');
      const MAX_W = 1600;
      let { width, height } = img;
      if (width > MAX_W) { height = Math.round(height * MAX_W / width); width = MAX_W; }
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d')?.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.85));
      const compressed = new File([blob], 'ecg-upload.jpg', { type: 'image/jpeg' });
      setImageFile(compressed);
      setImagePreview(URL.createObjectURL(blob));
      stopCamera();
      setStep('context');
    };
    img.src = url;
  };

  const retake = () => {
    setImageFile(null);
    setImagePreview(null);
    setError('');
    setStep('capture');
  };

  // ── Submit ───────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!imageFile) return;
    setStep('processing');
    setProcessing(true);
    setError('');

    const steps = ['Uploading image…', 'Analysing waveforms…', 'Checking STEMI criteria…', 'Generating report…'];
    let i = 0;
    const timer = setInterval(() => {
      i = Math.min(i + 1, steps.length - 1);
      setProcessingStep(i);
    }, 3000);

    try {
      const form = new FormData();
      form.append('image', imageFile);
      if (age)       form.append('age', age);
      if (sex)       form.append('sex', sex);
      if (complaint) form.append('complaint', complaint);
      if (onset)     form.append('onset', onset);

      const res = await fetch('/api/scan', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed');
      router.push(`/report/${data.scanId}`);
    } catch (err) {
      clearInterval(timer);
      setError(err instanceof Error ? err.message : 'Analysis failed. Please try again.');
      setStep('context');
      setProcessing(false);
    } finally {
      clearInterval(timer);
    }
  };

  const processingSteps = [
    'Uploading image…',
    'Analysing waveforms…',
    'Checking STEMI criteria…',
    'Generating report…',
  ];

  const isLevel = Math.abs(tilt) <= 5;
  const qualityConfig = {
    good:    { text: 'Good lighting', color: 'text-emerald-400', icon: '✓' },
    dark:    { text: 'Too dark — add light', color: 'text-amber-400', icon: '⚠' },
    bright:  { text: 'Too bright — reduce glare', color: 'text-amber-400', icon: '⚠' },
    unknown: { text: 'Checking…', color: 'text-white/50', icon: '·' },
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top bar */}
      <div className="bg-white border-b border-slate-100 px-4 py-4 flex items-center gap-3">
        <button onClick={() => { stopCamera(); router.push('/dashboard'); }}
          className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-colors">
          <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div>
          <h1 className="font-bold text-slate-900 text-base">
            {step === 'capture' ? 'Capture ECG' : step === 'context' ? 'Patient Context' : 'Analysing ECG'}
          </h1>
          <p className="text-xs text-slate-400">
            {step === 'capture' ? 'Step 1 of 3' : step === 'context' ? 'Step 2 of 3' : 'Step 3 of 3'}
          </p>
        </div>
        <div className="flex gap-1.5 ml-auto">
          {['capture', 'context', 'processing'].map((s, idx) => (
            <div key={s} className={`h-1.5 rounded-full transition-all ${
              s === step ? 'w-6 bg-brand-600' :
              ['capture', 'context', 'processing'].indexOf(step) > idx ? 'w-3 bg-brand-300' : 'w-3 bg-slate-200'
            }`} />
          ))}
        </div>
      </div>

      {/* ── Step 1: Capture ── */}
      {step === 'capture' && (
        <div className="flex-1 flex flex-col p-4 gap-3">

          {/* Camera view */}
          <div className="relative bg-black rounded-2xl overflow-hidden" style={{ aspectRatio: '4/3', maxHeight: '54vh' }}>
            <video ref={videoRef}
              className={`w-full h-full object-cover transition-opacity duration-300 ${cameraOn ? 'block' : 'hidden'} ${cameraReady ? 'opacity-100' : 'opacity-0'}`}
              playsInline muted autoPlay
              onLoadedMetadata={() => setCameraReady(true)} />
            <canvas ref={canvasRef} className="hidden" />

            {/* Camera loading state */}
            {cameraOn && !cameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black">
                <svg className="w-8 h-8 text-white/40 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                <p className="text-white/40 text-xs">Starting camera…</p>
              </div>
            )}

            {/* Idle state */}
            {!cameraOn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center">
                  <svg className="w-9 h-9 text-white/60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round"
                      d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <p className="text-white/50 text-sm">Tap &quot;Open Camera&quot; below</p>
              </div>
            )}

            {/* ── Overlay: frame + grid + quality ── */}
            {cameraOn && (
              <div className="absolute inset-0 pointer-events-none select-none">

                {/* Corner bracket frame */}
                {/* Top-left */}
                <div className="absolute top-5 left-5 w-8 h-8 border-t-2 border-l-2 border-white rounded-tl-md" />
                {/* Top-right */}
                <div className="absolute top-5 right-5 w-8 h-8 border-t-2 border-r-2 border-white rounded-tr-md" />
                {/* Bottom-left */}
                <div className="absolute bottom-12 left-5 w-8 h-8 border-b-2 border-l-2 border-white rounded-bl-md" />
                {/* Bottom-right */}
                <div className="absolute bottom-12 right-5 w-8 h-8 border-b-2 border-r-2 border-white rounded-br-md" />

                {/* Subtle full frame */}
                <div className="absolute top-5 left-5 right-5 bottom-12 border border-white/20 rounded-md" />

                {/* Grid (3 rows — limb leads / augmented / precordial) */}
                {showGrid && (
                  <>
                    {/* 2 horizontal dividers splitting into 3 rows */}
                    <div className="absolute left-5 right-5 border-t border-dashed border-white/35"
                      style={{ top: 'calc(5px + (100% - 48px - 10px) * 0.33)' }} />
                    <div className="absolute left-5 right-5 border-t border-dashed border-white/35"
                      style={{ top: 'calc(5px + (100% - 48px - 10px) * 0.67)' }} />
                    {/* 3 vertical dividers for 4 columns */}
                    <div className="absolute top-5 bottom-12 border-l border-dashed border-white/25"
                      style={{ left: 'calc(20px + (100% - 40px) * 0.25)' }} />
                    <div className="absolute top-5 bottom-12 border-l border-dashed border-white/25"
                      style={{ left: 'calc(20px + (100% - 40px) * 0.50)' }} />
                    <div className="absolute top-5 bottom-12 border-l border-dashed border-white/25"
                      style={{ left: 'calc(20px + (100% - 40px) * 0.75)' }} />
                    {/* Row labels */}
                    <span className="absolute left-7 text-white/40 text-[9px] font-mono" style={{ top: 'calc(5px + (100% - 48px - 10px) * 0.05)' }}>I·II·III</span>
                    <span className="absolute left-7 text-white/40 text-[9px] font-mono" style={{ top: 'calc(5px + (100% - 48px - 10px) * 0.37)' }}>aVR·aVL·aVF</span>
                    <span className="absolute left-7 text-white/40 text-[9px] font-mono" style={{ top: 'calc(5px + (100% - 48px - 10px) * 0.70)' }}>V1–V6</span>
                  </>
                )}

                {/* Tilt indicator (only when slightly off) */}
                {Math.abs(tilt) > 3 && (
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur-sm rounded-full px-3 py-1 flex items-center gap-2">
                    {/* Mini level bar */}
                    <div className="relative w-16 h-2 bg-white/20 rounded-full overflow-hidden">
                      <div
                        className={`absolute top-0 bottom-0 w-2 rounded-full transition-all ${isLevel ? 'bg-emerald-400' : 'bg-amber-400'}`}
                        style={{ left: `calc(50% + ${Math.max(-28, Math.min(28, tilt * 0.6))}px - 4px)` }}
                      />
                      <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/40 -translate-x-1/2" />
                    </div>
                    <span className="text-xs text-amber-300 font-medium">
                      {tilt > 0 ? 'Tilt left' : 'Tilt right'}
                    </span>
                  </div>
                )}

                {/* Bottom status bar */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent pt-4 pb-2 px-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-xs font-medium ${qualityConfig[quality].color}`}>
                        {qualityConfig[quality].icon} {qualityConfig[quality].text}
                      </span>
                    </div>
                    {isLevel && quality === 'good' && (
                      <span className="text-xs text-emerald-400 font-semibold animate-pulse">Ready</span>
                    )}
                  </div>
                  <p className="text-center text-white/60 text-[11px] mt-1">
                    Align ECG paper within the corner markers
                  </p>
                </div>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="bg-amber-50 border border-amber-200 text-amber-700 rounded-xl px-4 py-3 text-sm">
              {cameraError}
            </div>
          )}

          {/* Action buttons row */}
          <div className="flex gap-3">
            {!cameraOn ? (
              <button onClick={startCamera} className="btn-primary flex-1">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round"
                    d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Open Camera
              </button>
            ) : (
              <>
                {/* Grid toggle */}
                <button
                  onClick={() => setShowGrid(g => !g)}
                  className={`w-12 h-12 rounded-xl border flex items-center justify-center transition-all flex-shrink-0 ${
                    showGrid
                      ? 'bg-brand-600 border-brand-600 text-white'
                      : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                  }`}
                  title="Toggle grid overlay"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round"
                      d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z" />
                  </svg>
                </button>

                {/* Capture */}
                <button onClick={capturePhoto} className="btn-primary flex-1">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <circle cx="12" cy="12" r="9" />
                    <circle cx="12" cy="12" r="4" fill="currentColor" />
                  </svg>
                  Capture
                </button>
              </>
            )}

            <button onClick={() => fileRef.current?.click()}
              className="btn-ghost border border-slate-200 flex-1">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Upload
            </button>
          </div>

          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />

          {error && (
            <div className="bg-critical-50 border border-critical-200 text-critical-700 rounded-xl px-4 py-3 text-sm">
              {error}
            </div>
          )}

          {/* Quick tips */}
          <div className="bg-slate-100 rounded-xl p-4 grid grid-cols-2 gap-x-4 gap-y-2">
            {[
              { icon: '📄', tip: 'ECG flat, no crumples' },
              { icon: '💡', tip: 'Overhead light, no glare' },
              { icon: '📐', tip: 'Phone parallel to paper' },
              { icon: '🔍', tip: 'All 12 leads in frame' },
            ].map(({ icon, tip }) => (
              <div key={tip} className="flex items-center gap-2 text-xs text-slate-500">
                <span>{icon}</span>
                <span>{tip}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Step 2: Patient Context ── */}
      {step === 'context' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-28">
          {imagePreview && (
            <div className="relative rounded-2xl overflow-hidden bg-black" style={{ aspectRatio: '4/3', maxHeight: '40vh' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imagePreview} alt="ECG preview" className="w-full h-full object-cover" />
              <button onClick={retake}
                className="absolute top-3 right-3 bg-black/60 text-white text-xs px-3 py-1.5 rounded-full
                  hover:bg-black/80 transition-colors flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Retake
              </button>
            </div>
          )}

          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <h2 className="font-bold text-slate-800">Patient Context</h2>
              <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">Optional — improves accuracy</span>
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">Age</label>
                <input type="number" className="input" placeholder="e.g. 55"
                  value={age} onChange={(e) => setAge(e.target.value)} min="1" max="120" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">Sex</label>
                <select className="input appearance-none" value={sex} onChange={(e) => setSex(e.target.value)}>
                  <option value="">Select…</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>
            </div>
            <div className="mb-3">
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">Chief Complaint</label>
              <input type="text" className="input" placeholder="e.g. Chest pain, SOB, syncope"
                value={complaint} onChange={(e) => setComplaint(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">Pain / Symptom Onset</label>
              <input type="text" className="input" placeholder="e.g. 2 hours ago, sudden onset"
                value={onset} onChange={(e) => setOnset(e.target.value)} />
            </div>
          </div>

          {error && (
            <div className="bg-critical-50 border border-critical-200 text-critical-700 rounded-xl px-4 py-3 text-sm">
              {error}
            </div>
          )}

          <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 p-4 nav-safe">
            <div className="max-w-lg mx-auto">
              <button onClick={handleSubmit} disabled={processing} className="btn-primary w-full text-base py-4">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round"
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
                Analyse ECG
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Step 3: Processing ── */}
      {step === 'processing' && (
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center gap-8">
          <div className="relative">
            <div className="w-24 h-24 rounded-3xl bg-brand-50 flex items-center justify-center mb-2">
              <svg viewBox="0 0 80 40" className="w-16 h-8" fill="none">
                <polyline
                  className="ecg-path"
                  points="0,20 15,20 20,5 25,35 30,12 35,26 40,18 45,20 80,20"
                  stroke="#2563EB" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
                  strokeDasharray="300"
                />
              </svg>
            </div>
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Analysing ECG</h2>
            <p className="text-slate-500 text-sm mb-6">
              AI is reviewing for STEMI, STEMI equivalents,<br />and arrhythmias…
            </p>
            <div className="space-y-3 text-left">
              {processingSteps.map((s, idx) => (
                <div key={s} className={`flex items-center gap-3 transition-all ${
                  idx < processingStep ? 'opacity-40' :
                  idx === processingStep ? 'opacity-100' : 'opacity-20'
                }`}>
                  {idx < processingStep ? (
                    <svg className="w-5 h-5 text-success-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd" />
                    </svg>
                  ) : idx === processingStep ? (
                    <svg className="w-5 h-5 text-brand-600 animate-spin flex-shrink-0" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg>
                  ) : (
                    <div className="w-5 h-5 rounded-full border-2 border-slate-200 flex-shrink-0" />
                  )}
                  <span className={`text-sm ${idx === processingStep ? 'font-semibold text-brand-700' : 'text-slate-500'}`}>
                    {s}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-400">This typically takes 10–20 seconds</p>
        </div>
      )}

      {step === 'capture' && <BottomNav />}
    </div>
  );
}
