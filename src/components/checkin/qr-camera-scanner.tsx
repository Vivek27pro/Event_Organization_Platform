"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import jsQR from "jsqr";
import { Button } from "@/components/ui/button";
import { Camera, CameraOff, RefreshCw, AlertCircle } from "lucide-react";

interface BrowserBarcodeDetector {
  detect(source: HTMLVideoElement | HTMLCanvasElement): Promise<Array<{ rawValue: string }>>;
}

interface WindowWithBarcodeDetector {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
  BarcodeDetector?: new (options?: { formats: string[] }) => BrowserBarcodeDetector;
}

interface QrCameraScannerProps {
  onScan: (code: string) => void;
  isPaused?: boolean;
}

export function QrCameraScanner({ onScan, isPaused = false }: QrCameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isActive, setIsActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");

  // Sound feedback on successful scan
  const playBeep = useCallback(() => {
    try {
      const win = typeof window !== "undefined" ? (window as unknown as WindowWithBarcodeDetector) : null;
      const AudioContextClass = win?.AudioContext || win?.webkitAudioContext;
      if (!AudioContextClass) return;
      const audioCtx = new AudioContextClass();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 note
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } catch {}

    try {
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate(120);
      }
    } catch {}
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setErrorMessage(null);

    // Camera access requires HTTPS or localhost
    if (
      typeof window !== "undefined" &&
      !window.isSecureContext &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ) {
      setErrorMessage(
        "Camera scanning requires a secure connection (HTTPS or localhost). Please use the manual code input below."
      );
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMessage("Camera access is not supported by this browser. Please use the manual code input.");
      return;
    }

    try {
      stopCamera();

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute("playsinline", "true");
        await videoRef.current.play();
      }

      setIsActive(true);
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Camera permission was denied. Please allow camera permissions in your browser or use manual code entry."
          : "Unable to access camera device. Please use manual code entry.";
      setErrorMessage(message);
      setIsActive(false);
    }
  }, [facingMode, stopCamera]);

  // Frame processing loop using Native BarcodeDetector or jsQR
  useEffect(() => {
    if (!isActive || isPaused) return;

    let animationFrameId: number;
    let lastScanTime = 0;

    const win = typeof window !== "undefined" ? (window as unknown as WindowWithBarcodeDetector) : null;
    const barcodeDetector =
      win?.BarcodeDetector
        ? new win.BarcodeDetector({ formats: ["qr_code"] })
        : null;

    const processFrame = async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
        animationFrameId = requestAnimationFrame(processFrame);
        return;
      }

      const now = Date.now();
      // Throttle scanning to every 120ms to save CPU & battery
      if (now - lastScanTime > 120) {
        lastScanTime = now;

        try {
          if (barcodeDetector) {
            // Hardware-accelerated browser detection
            const barcodes = await barcodeDetector.detect(video);
            if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
              const code = barcodes[0].rawValue.trim();
              if (code) {
                playBeep();
                onScan(code);
                return;
              }
            }
          }
        } catch {
          // Fall through to jsQR
        }

        // Software fallback with jsQR
        try {
          const width = video.videoWidth;
          const height = video.videoHeight;

          if (width > 0 && height > 0) {
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, width, height);
              const imageData = ctx.getImageData(0, 0, width, height);
              const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: "dontInvert",
              });

              if (code && code.data && code.data.trim()) {
                playBeep();
                onScan(code.data.trim());
                return;
              }
            }
          }
        } catch {}
      }

      animationFrameId = requestAnimationFrame(processFrame);
    };

    animationFrameId = requestAnimationFrame(processFrame);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isActive, isPaused, onScan, playBeep]);

  // Stop camera stream on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return (
    <div className="space-y-3">
      {/* Viewfinder Card */}
      <div className="relative aspect-square max-w-sm mx-auto bg-black rounded-2xl overflow-hidden border border-border shadow-inner flex items-center justify-center">
        {/* Hidden Canvas for Frame Capture */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Live Video Element */}
        <video
          ref={videoRef}
          className={`w-full h-full object-cover ${isActive ? "block" : "hidden"}`}
        />

        {/* Viewfinder Target Reticle */}
        {isActive && !isPaused && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-56 h-56 border-2 border-primary/80 rounded-2xl relative shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
              {/* Corner accents */}
              <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-primary rounded-tl-lg" />
              <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-primary rounded-tr-lg" />
              <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-primary rounded-bl-lg" />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-primary rounded-br-lg" />
              {/* Animated scan line */}
              <div className="absolute left-2 right-2 h-0.5 bg-primary/80 top-1/2 -translate-y-1/2 animate-pulse" />
            </div>
          </div>
        )}

        {/* Idle / Off / Paused State */}
        {!isActive && (
          <div className="text-center p-6 space-y-3 text-muted-foreground">
            <div className="w-12 h-12 rounded-full bg-muted/30 flex items-center justify-center mx-auto text-muted-foreground/80">
              <Camera className="h-6 w-6" />
            </div>
            <p className="text-xs text-muted-foreground max-w-[220px] mx-auto">
              Camera is currently off. Turn on camera to scan QR passes at the door.
            </p>
            <Button size="sm" onClick={startCamera} className="text-xs gap-1.5">
              <Camera className="h-3.5 w-3.5" />
              <span>Turn On Camera</span>
            </Button>
          </div>
        )}

        {/* Camera Paused Overlay during Check-in Processing */}
        {isActive && isPaused && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center text-white text-xs font-semibold">
            <span>Processing Scan...</span>
          </div>
        )}
      </div>

      {/* Camera Controls & Alerts */}
      {errorMessage && (
        <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs rounded-xl flex items-start gap-2 max-w-sm mx-auto text-left">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <p className="leading-tight">{errorMessage}</p>
        </div>
      )}

      {isActive && (
        <div className="flex items-center justify-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="text-xs gap-1.5 h-8"
            onClick={() => setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))}
          >
            <RefreshCw className="h-3 w-3" />
            <span>Flip Camera</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-xs gap-1.5 h-8 text-muted-foreground hover:text-foreground"
            onClick={stopCamera}
          >
            <CameraOff className="h-3 w-3" />
            <span>Stop Camera</span>
          </Button>
        </div>
      )}
    </div>
  );
}
