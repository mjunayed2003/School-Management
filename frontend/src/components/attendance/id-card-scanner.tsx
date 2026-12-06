'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface IdCardScanResponse {
  success: boolean;
  alreadyMarked: boolean;
  studentId: string;
  studentCode: string;
  nameEn: string;
  nameBn: string;
  rollNumber?: number | null;
  className?: string;
  sectionName?: string;
  date: string;
  period: string;
  status: 'PRESENT' | 'LATE';
  scannedAt: string;
}

interface IdCardCameraScannerProps {
  date: string;
  period: string;
  onScanSuccess?: () => void;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue?: string }>>;
}

function playSuccessBeep(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    // Ignore audio errors
  }
}

export function IdCardCameraScanner({ date, period, onScanSuccess }: IdCardCameraScannerProps) {
  const { bi } = useDashboardI18n();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const recentCodesRef = useRef<Map<string, number>>(new Map());

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detectorSupported, setDetectorSupported] = useState(true);
  const [markStatus, setMarkStatus] = useState<'PRESENT' | 'LATE'>('PRESENT');
  const [manualCode, setManualCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<IdCardScanResponse | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [recentScans, setRecentScans] = useState<IdCardScanResponse[]>([]);

  const submitScannedCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;

      // 3-second cooldown per code to avoid duplicate rapid scans
      const now = Date.now();
      const lastSeen = recentCodesRef.current.get(code) ?? 0;
      if (now - lastSeen < 3000) return;
      recentCodesRef.current.set(code, now);

      setSubmitting(true);
      setScanError(null);
      try {
        const res = await apiClient.post<IdCardScanResponse>(
          '/api/v1/attendance/students/id-card-scan',
          {
            code,
            date,
            period,
            status: markStatus,
          },
        );
        setLastResult(res);
        setRecentScans((prev) =>
          [res, ...prev.filter((r) => r.studentId !== res.studentId)].slice(0, 25),
        );
        playSuccessBeep();
        onScanSuccess?.();
      } catch (err) {
        setScanError(
          err instanceof ApiClientError
            ? err.userMessage
            : bi(
                'Could not mark attendance for scanned card.',
                'কার্ড স্ক্যান করে উপস্থিতি সেভ করা যায়নি।',
              ),
        );
      } finally {
        setSubmitting(false);
      }
    },
    [date, period, markStatus, bi, onScanSuccess],
  );

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setScanError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        bi(
          'Camera access is not available in this browser (HTTPS or localhost is required). Use the manual / USB scanner input below.',
          'এই ব্রাউজারে ক্যামেরা সাপোর্ট পাওয়া যায়নি (HTTPS বা localhost প্রয়োজন)। নিচের স্ক্যানার ইনপুট ব্যবহার করুন।',
        ),
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      // Attach stream once video element is rendered
      setTimeout(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }

        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike;
          }
        ).BarcodeDetector;

        if (!BarcodeDetectorCtor) {
          setDetectorSupported(false);
          return;
        }

        setDetectorSupported(true);
        const detector = new BarcodeDetectorCtor({
          formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8'],
        });

        scanTimerRef.current = window.setInterval(async () => {
          const video = videoRef.current;
          if (!video || video.readyState < 2) return;
          try {
            const barcodes = await detector.detect(video);
            const first = barcodes.find((b) => b.rawValue && b.rawValue.trim().length > 0);
            if (first?.rawValue) {
              void submitScannedCode(first.rawValue);
            }
          } catch {
            // Ignore transient frame decode errors
          }
        }, 250);
      }, 100);
    } catch {
      setCameraError(
        bi(
          'Camera permission denied or no camera found. Please allow camera permission and try again.',
          'ক্যামেরার অনুমতি পাওয়া যায়নি অথবা ক্যামেরা সংযুক্ত নেই। ক্যামেরা পারমিশন দিয়ে আবার চেষ্টা করুন।',
        ),
      );
      stopCamera();
    }
  }, [bi, stopCamera, submitScannedCode]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    const val = manualCode.trim();
    setManualCode('');
    await submitScannedCode(val);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left: Mobile Camera Scanner + Manual/USB Input */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi('Mobile Camera ID Card Scanner', 'মোবাইল ক্যামেরা দিয়ে আইডি কার্ড স্ক্যান')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Point your mobile rear camera at a student ID card QR or Barcode to mark Present automatically.',
                'শিক্ষার্থীর আইডি কার্ডের QR বা বারকোডের দিকে মোবাইল ক্যামেরা ধরলেই অটোমেটিক Present হয়ে যাবে।',
              )}
            </p>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Mark As', 'স্ট্যাটাস')}
            </label>
            <select
              value={markStatus}
              onChange={(e) => setMarkStatus(e.target.value as 'PRESENT' | 'LATE')}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
            >
              <option value="PRESENT">{bi('Present (উপস্থিত)', 'উপস্থিত (Present)')}</option>
              <option value="LATE">{bi('Late (দেরিতে)', 'দেরিতে (Late)')}</option>
            </select>
          </div>
        </div>

        {/* Camera Viewport */}
        <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-[4/3] flex items-center justify-center border border-slate-800">
          {cameraActive ? (
            <>
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              {/* Scanning reticle overlay */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-56 h-56 border-2 border-emerald-400 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
              </div>
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-emerald-600/90 text-white text-[11px] font-semibold">
                {bi('Scanning Live...', 'লাইভ স্ক্যান চলছে...')}
              </span>
            </>
          ) : (
            <div className="text-center p-6 space-y-3">
              <p className="text-xs text-slate-300">
                {bi(
                  'Camera is off. Tap "Start Camera" to scan student ID cards.',
                  'ক্যামেরা বন্ধ আছে। আইডি কার্ড স্ক্যান করতে "ক্যামেরা চালু করুন" চাপুন।',
                )}
              </p>
              <button
                type="button"
                onClick={() => void startCamera()}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
              >
                {bi('Start Camera Scanner', 'ক্যামেরা চালু করুন')}
              </button>
            </div>
          )}
        </div>

        {cameraActive && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              {bi(`Date: ${date} • Session: ${period}`, `তারিখ: ${date} • সেশন: ${period}`)}
            </span>
            <button
              type="button"
              onClick={stopCamera}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              {bi('Stop Camera', 'ক্যামেরা বন্ধ করুন')}
            </button>
          </div>
        )}

        {cameraError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {cameraError}
          </div>
        )}

        {!detectorSupported && cameraActive && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
            {bi(
              'Auto QR/Barcode detection is supported in Chrome / Edge / Android Chrome. In this browser, use a USB barcode scanner or type the Student ID below.',
              'অটো QR/বারকোড ডিটেকশন Chrome / Android Chrome-এ সাপোর্ট করে। এই ব্রাউজারে নিচের বক্সে Student ID লিখুন বা USB স্ক্যানার ব্যবহার করুন।',
            )}
          </div>
        )}

        {/* Manual / USB Barcode Scanner Fallback */}
        <form onSubmit={handleManualSubmit} className="pt-2 border-t border-slate-100 space-y-2">
          <label className="block text-[11px] font-semibold text-slate-600">
            {bi(
              'Student ID / USB Barcode Scanner Input',
              'শিক্ষার্থী আইডি কোড / ইউএসবি বারকোড স্ক্যানার ইনপুট',
            )}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder={bi(
                'Scan or type Student Code (e.g. STD-2026-0001)',
                'যেমন: STD-2026-0001',
              )}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <button
              type="submit"
              disabled={submitting || !manualCode.trim()}
              className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? bi('Saving...', 'সেভ হচ্ছে...') : bi('Mark Present', 'উপস্থিত দিন')}
            </button>
          </div>
        </form>
      </div>

      {/* Right: Last Scanned Result + Live Scanned Log */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">
          {bi(
            `Scanned Students (${recentScans.length})`,
            `স্ক্যান করা শিক্ষার্থী (${recentScans.length})`,
          )}
        </h2>

        {scanError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
            {scanError}
          </div>
        )}

        {lastResult && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-800">
                {lastResult.alreadyMarked
                  ? bi('✓ Already Marked Present', '✓ ইতিমধ্যে উপস্থিত রেকর্ড করা আছে')
                  : bi('✓ Attendance Marked Successfully!', '✓ উপস্থিতি সফলভাবে সংরক্ষিত হয়েছে!')}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600 text-white">
                {lastResult.status}
              </span>
            </div>
            <p className="text-sm font-bold text-slate-900">
              {lastResult.nameEn || lastResult.nameBn}
            </p>
            <p className="text-xs text-slate-600">
              {lastResult.studentCode}
              {lastResult.className ? ` • ${lastResult.className}` : ''}
              {lastResult.sectionName ? ` (${lastResult.sectionName})` : ''}
              {lastResult.rollNumber ? ` • Roll ${lastResult.rollNumber}` : ''}
            </p>
          </div>
        )}

        {recentScans.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
            {bi(
              'No ID cards scanned in this session yet.',
              'এই সেশনে এখনো কোনো আইডি কার্ড স্ক্যান করা হয়নি।',
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
            {recentScans.map((item) => (
              <div key={item.studentId} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    {item.nameEn || item.nameBn}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {item.studentCode}
                    {item.className ? ` • ${item.className}` : ''}
                    {item.sectionName ? ` (${item.sectionName})` : ''}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
