'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

// Camera QR scanner — iPhone Safari first.
//
// The QR code encodes the 10-digit serial number (design number +
// 2-digit size suffix, e.g. "8901234501"). Scanning a QR code reads
// that serial number, exactly like typing it in.
//
// iPhone Safari notes (kept from the barcode version, which had the
// same black-camera faults):
//  1. Never return early before starting the camera when the browser
//     has no BarcodeDetector — iPhone Safari has NO BarcodeDetector.
//  2. Never ask getUserMedia with one hard constraint only
//     ({ facingMode: 'environment' }) — on iPhones that is often
//     rejected (OverconstrainedError), so fall back step by step.
//  3. Call video.play() with retries and check the track is live and
//     videoWidth > 0 — Safari often needs play() after loadedmetadata,
//     and without it the video stays black.
// This version opens its own camera stream with falling-back
// constraints, waits until the picture is actually live, and decodes
// QR codes with @zxing/browser's BrowserQRCodeReader (pure JavaScript,
// works in Safari). The camera preview stays live even if decoding is
// unavailable, so the user can still see the serial number and type
// it in manually.
export default function QrScanner({ onScan, onClose }: { onScan: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scannedRef = useRef(false);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const [error, setError] = useState('');
  const [decodeWarning, setDecodeWarning] = useState('');
  const [status, setStatus] = useState('Camera starting…');
  const [attempt, setAttempt] = useState(0);

  const start = useCallback(async () => {
    let cancelled = false;
    let myStream: MediaStream | null = null;
    let controls: { stop: () => void } | null = null;

    // The scanner only mounts after the user taps "Scan QR", so
    // this always runs from a user tap — which iPhone Safari requires
    // for getUserMedia.
    setError('');
    setDecodeWarning('');
    setStatus('Camera starting…');

    // Camera only works on a secure page: https, or http://localhost.
    // On iPhone that means Safari over HTTPS (or localhost on the laptop).
    const isLocalhost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    if (typeof window !== 'undefined' && !window.isSecureContext && !isLocalhost) {
      setStatus('Camera blocked');
      setError('Camera needs a secure page (HTTPS). This page is open over plain HTTP, so Safari blocks the camera. Open the POS over HTTPS, or on the laptop at http://localhost:3000. Or use the serial number field below — type the serial number, or use a USB / Bluetooth QR scanner.');
      return () => {};
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('Camera blocked');
      setError('Camera is not available in this browser. Use Safari on iPhone (over HTTPS) or Chrome / Edge on a laptop. Or use the serial number field below — type the serial number, or use a USB / Bluetooth QR scanner.');
      return () => {};
    }

    try {
      // Try the back camera first, then fall back step by step.
      // A single hard constraint is what left iPhones with a black
      // screen — the first constraint failing must NOT end the attempt.
      const tries: MediaStreamConstraints[] = [
        { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
        { video: { facingMode: 'environment' }, audio: false },
        { video: true, audio: false },
        { video: { facingMode: 'user' }, audio: false },
      ];
      let stream: MediaStream | null = null;
      let lastErr: unknown = null;
      for (const c of tries) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(c);
          break;
        } catch (e) {
          lastErr = e;
        }
      }
      if (!stream) throw lastErr || new Error('Could not start the camera');
      if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return () => {}; }
      myStream = stream;
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) return () => {};
      // muted + autoplay + playsInline are all required on iOS Safari:
      // without playsInline Safari goes fullscreen / shows black.
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      video.srcObject = stream;

      // Wait for the picture to actually arrive, then play — with
      // retries, because Safari often refuses the first play() call.
      await new Promise<void>((resolve) => {
        if (video.readyState >= 2) return resolve();
        const onMeta = () => resolve();
        video.addEventListener('loadedmetadata', onMeta, { once: true });
        setTimeout(resolve, 3000);
      });
      for (let i = 0; i < 3; i++) {
        try { await video.play(); } catch { /* retry below */ }
        if (!video.paused && video.videoWidth > 0) break;
        await new Promise((r) => setTimeout(r, 300));
      }
      // Confirm the track is live and the video really has a picture.
      const track = stream.getVideoTracks()[0];
      let waited = 0;
      while (waited < 3000 && (!track || track.readyState !== 'live' || video.videoWidth === 0)) {
        if (!video.paused || video.videoWidth === 0) { try { await video.play(); } catch { /* keep waiting */ } }
        await new Promise((r) => setTimeout(r, 500));
        waited += 500;
      }
      if (!track || track.readyState !== 'live' || video.videoWidth === 0) {
        setStatus('Camera blocked');
        setError('The camera started but no picture arrived (black screen). Close the scanner, check that no other app is using the camera, allow camera permission for this site, then tap Scan again. Or use the serial number field below — type the serial number, or use a USB / Bluetooth QR scanner.');
        return () => {};
      }
      setStatus('Camera live — point it at a QR code…');

      // Decode with ZXing (pure JavaScript) — works in Safari, where
      // Keep the preview live even if
      // decoding fails: the user can still see the label and type it in.
      try {
        // QR-only reader: the QR code encodes the 10-digit serial number.
        const { BrowserQRCodeReader } = await import('@zxing/browser');
        if (cancelled) return () => {};
        const reader = new BrowserQRCodeReader();
        controls = await reader.decodeFromStream(stream, video, (result) => {
          if (cancelled || scannedRef.current) return;
          const value = result?.getText()?.trim();
          if (value) {
            scannedRef.current = true;
            setStatus(`Scanned: ${value}`);
            onScanRef.current(value);
          }
        });
      } catch {
        setDecodeWarning('Camera is live, but automatic decoding is not available on this device. Point the camera at the label to read the number, then type it in the serial number field below — or use a USB / Bluetooth QR scanner.');
      }
    } catch (e) {
      const err = e as Error;
      const name = err?.name || '';
      const detail = err?.message ? ` (${err.message})` : '';
      setStatus('Camera blocked');
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setError(`Camera permission was denied${detail}. On iPhone: Settings > Safari > Camera > Allow, or tap the address-bar icon and allow the camera, then tap Try again. Or use the serial number field below — type the serial number, or use a USB / Bluetooth QR scanner.`);
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        setError(`No camera was found, or the camera could not be opened${detail}. Check no other app is using the camera, then tap Try again. Or use the serial number field below — type the serial number, or use a USB / Bluetooth QR scanner.`);
      } else if (name === 'NotReadableError' || name === 'AbortError') {
        setError(`The camera is busy or could not be opened${detail}. Close other apps using the camera and tap Try again. Or use the serial number field below — type the serial number, or use a USB / Bluetooth QR scanner.`);
      } else {
        setError(`Could not start the camera${detail}. Tap Try again, or use the serial number field below — type the serial number, or use a USB / Bluetooth QR scanner.`);
      }
    }

    // Stop ONLY this run's stream/decoder — not a stream started by a
    // later effect run (React StrictMode mounts the effect twice in dev).
    return () => {
      cancelled = true;
      try { controls?.stop(); } catch { /* already stopped */ }
      if (myStream && streamRef.current === myStream) {
        myStream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      } else if (myStream) {
        myStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let done = false;
    start().then((fn) => { if (!done) cleanup = fn; else fn?.(); });
    return () => { done = true; cleanup?.(); };
    // Re-run when the user taps "Try again".
  }, [start, attempt]);

  return (
    <div className="scanner-wrap">
      <div className="scanner-head">
        <b>Scan QR with camera</b>
        <button className="btn secondary small" onClick={onClose} type="button">Cancel</button>
      </div>
      {/* The video stays mounted and visible at all times, so a retry
          does not need a remount and the user can see whether the
          camera is actually live. */}
      <video ref={videoRef} className="scanner-video" playsInline muted autoPlay disablePictureInPicture />
      <div className="scanner-frame" aria-hidden="true" />
      <p className="muted" style={{ margin: '8px 0 0' }}><b>{status}</b></p>
      {decodeWarning && <p className="login-error" style={{ margin: '8px 0 0', background: '#fff8e1', color: '#7a5b00' }}>{decodeWarning}</p>}
      {error ? (
        <>
          <p className="login-error" style={{ margin: '10px 0 0' }}>{error}</p>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn" onClick={() => setAttempt((a) => a + 1)} type="button">Try again</button>
            <button className="btn secondary" onClick={onClose} type="button">Use manual entry instead</button>
          </div>
        </>
      ) : (
        <p className="muted" style={{ margin: '4px 0 0' }}>Hold the label steady inside the frame so the QR code is visible. On a successful scan the serial number is read from the QR code and the product is added automatically and the camera closes. On iPhone, use Safari over HTTPS and allow camera permission when asked.</p>
      )}
    </div>
  );
}
