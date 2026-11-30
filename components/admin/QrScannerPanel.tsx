"use client";

import React, { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, CameraOff, Upload, ScanLine, AlertCircle } from "lucide-react";

interface QrScannerPanelProps {
  onScan: (code: string) => void;
  isProcessing?: boolean;
}

/**
 * Live camera + image-upload QR code scanner for Venue Gate Check-In.
 * Uses getUserMedia + jsQR for cross-browser compatibility (iOS Safari, Android, Desktop).
 */
export function QrScannerPanel({ onScan, isProcessing = false }: QrScannerPanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastScanRef = useRef<{ code: string; time: number }>({ code: "", time: 0 });
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsScanning(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const emitScan = (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) return;
    const now = Date.now();
    if (lastScanRef.current.code === trimmed && now - lastScanRef.current.time < 2500) {
      return;
    }
    lastScanRef.current = { code: trimmed, time: now };
    setLastScannedCode(trimmed);
    onScanRef.current(trimmed);
  };

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0 && video.videoHeight > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "dontInvert",
        });
        if (result?.data) {
          emitScan(result.data);
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not supported in this browser or requires HTTPS.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setIsScanning(true);

      // Wait a tick for video element to mount/attach
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute("playsinline", "true");
          videoRef.current
            .play()
            .then(() => {
              rafRef.current = requestAnimationFrame(scanFrame);
            })
            .catch(() => {
              setCameraError("Unable to start camera preview. Please allow camera playback.");
              stopCamera();
            });
        }
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Camera permission denied. Please allow camera access in your browser settings."
          : err instanceof Error && err.name === "NotFoundError"
          ? "No camera detected on this device. You can upload a QR image instead."
          : "Could not access camera. Ensure no other app is using it and try again.";
      setCameraError(msg);
      stopCamera();
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setCameraError(null);
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      try {
        const canvas = canvasRef.current || document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          setCameraError("Could not process the uploaded image.");
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "attemptBoth",
        });
        if (result?.data) {
          emitScan(result.data);
        } else {
          setCameraError("No valid QR code found in the uploaded image.");
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      setCameraError("Failed to load the selected image file.");
    };

    img.src = url;
  };

  return (
    <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-pine/10 text-pine flex items-center justify-center">
            <ScanLine className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-pine">QR Code Camera Scanner</h4>
            <p className="text-[11px] text-neutral-500">
              Point camera at the attendee&apos;s Digital Pass QR code to verify &amp; check in automatically.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing}
            className="px-3 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload QR</span>
          </button>

          {!isScanning ? (
            <button
              type="button"
              onClick={startCamera}
              className="px-3.5 py-2 rounded-xl bg-pine hover:bg-pine/90 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Start Camera</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <CameraOff className="w-3.5 h-3.5" />
              <span>Stop Camera</span>
            </button>
          )}
        </div>
      </div>

      {cameraError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{cameraError}</span>
        </div>
      )}

      {isScanning && (
        <div className="relative rounded-2xl overflow-hidden bg-black aspect-video max-h-72 mx-auto border-2 border-pine/30">
          <video
            ref={videoRef}
            muted
            playsInline
            className="w-full h-full object-cover"
          />
          {/* Viewfinder overlay */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-2xl border-2 border-spring shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] relative">
              <span className="absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-black/70 text-spring text-[10px] font-mono uppercase tracking-wider">
                {isProcessing ? "Verifying..." : "Align QR Code"}
              </span>
            </div>
          </div>
        </div>
      )}

      {lastScannedCode && (
        <div className="text-[11px] text-neutral-500 flex items-center justify-between px-1">
          <span>
            Last scanned: <span className="font-mono font-bold text-pine">{lastScannedCode}</span>
          </span>
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
