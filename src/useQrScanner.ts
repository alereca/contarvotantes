import { useEffect, useRef, useState } from 'react';

export type ScannerState = 'starting' | 'ready' | 'denied' | 'failed';

/**
 * Reads QR codes from the rear camera while `active`, and releases the camera
 * when it stops, when the app is hidden and when the component goes away.
 */
export const useQrScanner = (
  active: boolean,
  onRead: (text: string) => void,
) => {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<ScannerState>('starting');
  const [visible, setVisible] = useState(
    () => document.visibilityState !== 'hidden',
  );
  const [attempt, setAttempt] = useState(0);
  const read = useRef(onRead);
  useEffect(() => {
    read.current = onRead;
  });

  useEffect(() => {
    // Phones cut the camera off in the background and leave a frozen picture.
    const refresh = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  useEffect(() => {
    if (!active || !visible) return;
    let stopped = false;
    let release = () => {};
    const run = async () => {
      setState('starting');
      try {
        const { QRCanvas, rearCamera } = await import('qr/dom.js');
        if (stopped || !video.current) return;
        const camera = await rearCamera(video.current);
        release = () => camera.stop();
        if (stopped) {
          release();
          return;
        }
        setState('ready');
        const canvas = new QRCanvas();
        while (!stopped) {
          const text = await camera.readFrame(canvas, true);
          if (stopped) return;
          if (typeof text === 'string') read.current(text);
          await new Promise(requestAnimationFrame);
        }
      } catch (error) {
        release();
        if (!stopped)
          setState(
            error instanceof DOMException && error.name === 'NotAllowedError'
              ? 'denied'
              : 'failed',
          );
      }
    };
    void run();
    return () => {
      stopped = true;
      release();
    };
  }, [active, visible, attempt]);

  return { video, state, retry: () => setAttempt((current) => current + 1) };
};
