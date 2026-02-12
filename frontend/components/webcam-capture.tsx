"use client";

import { useRef, useState, useCallback, useEffect } from "react";

export interface WebcamCaptureProps {
  /** Called with one blob (single capture) or array of blobs (liveness: two frames). */
  onCapture: (blob: Blob | Blob[]) => void;
  disabled?: boolean;
  className?: string;
  /** If true, camera starts automatically when component mounts. */
  autoStart?: boolean;
  /** If 8, capture 8 frames over ~1.2s for blink liveness (reject photo/screen). */
  livenessFrames?: 1 | 8;
}

const LIVENESS_FRAME_COUNT = 8;
const LIVENESS_INTERVAL_MS = 150;

export function WebcamCapture({ onCapture, disabled, className, autoStart, livenessFrames = 1 }: WebcamCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<"idle" | "active" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [capturing, setCapturing] = useState(false);

  // Attach stream to video once the video element is mounted (after status → "active")
  useEffect(() => {
    if (status !== "active" || !streamRef.current) return;
    const video = videoRef.current;
    if (video) {
      video.srcObject = streamRef.current;
      video.play().catch(() => {});
    }
  }, [status]);

  const startCamera = useCallback(async () => {
    setErrorMsg("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
      });
      streamRef.current = stream;
      setStatus("active");
    } catch (e) {
      setStatus("error");
      setErrorMsg("Could not access camera. Check permissions.");
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setStatus("idle");
  }, []);

  // Optionally auto-start camera when component mounts (e.g. attendance capture flow)
  useEffect(() => {
    if (autoStart && status === "idle" && !disabled) {
      // Fire and forget; error state will be handled by startCamera
      startCamera();
    }
  }, [autoStart, status, disabled, startCamera]);

  const captureFrame = useCallback((): Promise<Blob | null> => {
    const video = videoRef.current;
    if (!video || video.readyState !== 4) return Promise.resolve(null);
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return Promise.resolve(null);
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob ?? null), "image/jpeg", 0.92);
    });
  }, []);

  const capture = useCallback(async () => {
    if (disabled || status !== "active") return;
    if (livenessFrames === 8) {
      setCapturing(true);
      const blobs: Blob[] = [];
      for (let i = 0; i < LIVENESS_FRAME_COUNT; i++) {
        if (i > 0) await new Promise((r) => setTimeout(r, LIVENESS_INTERVAL_MS));
        const blob = await captureFrame();
        if (!blob) {
          setCapturing(false);
          return;
        }
        blobs.push(blob);
      }
      setCapturing(false);
      onCapture(blobs);
      return;
    }
    const blob = await captureFrame();
    if (blob) onCapture(blob);
  }, [onCapture, disabled, status, livenessFrames, captureFrame]);

  return (
    <div className={className}>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {status === "active" ? (
          <>
            <video ref={videoRef} autoPlay playsInline muted className="h-auto w-full max-w-lg" />
            <div className="flex gap-2 border-t border-border p-3">
              <button
                type="button"
                onClick={capture}
                disabled={disabled || capturing}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {capturing ? "Blink now…" : "Capture"}
              </button>
              <button type="button" onClick={stopCamera} className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted">
                Stop camera
              </button>
            </div>
          </>
        ) : status === "error" ? (
          <div className="p-6 text-center text-red-600">{errorMsg}</div>
        ) : (
          <div className="p-8 text-center">
            <button
              type="button"
              onClick={startCamera}
              disabled={disabled}
              className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              Start camera
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
