import { useCallback, useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import {
  DEFAULT_GCM_CONFIG,
  triggerGcmHaptic,
  type GcmCommandId,
  type GcmConfig,
} from '../../sok/gcmConfig';

export type GcmGestureMode =
  | 'off'
  | 'initializing'
  | 'tracking'
  | 'clicking'
  | 'double_click'
  | 'dragging'
  | 'right_click'
  | 'scrolling'
  | 'denied'
  | 'error';

export interface GcmPointer {
  x: number;
  y: number;
  visible: boolean;
}

export interface GcmCallbacks {
  onClickAt: (x: number, y: number) => void;
  onDoubleClickRenameAt: (x: number, y: number) => void;
  onDragStartAt: (x: number, y: number) => void;
  onDragMoveAt: (x: number, y: number, dy: number) => void;
  onDragEndAt: (x: number, y: number) => void;
  onRightClickAt: (x: number, y: number) => void;
  onPeaceHelp?: () => void;
  onToggleVoice?: () => void;
  onScrollDelta?: (x: number, y: number, dy: number) => void;
}

const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

function dist2d(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function useHandGestures(
  callbacks: GcmCallbacks,
  gcmConfig: GcmConfig = DEFAULT_GCM_CONFIG
) {
  const [isActive, setIsActive] = useState(false);
  const [gestureMode, setGestureMode] = useState<GcmGestureMode>('off');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [pointer, setPointer] = useState<GcmPointer>({ x: 0, y: 0, visible: false });
  const [cameraPermission, setCameraPermission] = useState<'unknown' | 'granted' | 'denied'>(() => {
    try {
      const saved = localStorage.getItem('sok_cam_perm_v1');
      if (saved === 'granted' || saved === 'denied') return saved;
    } catch {
      // Ignore storage error
    }
    return 'unknown';
  });

  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef(false);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;
  const configRef = useRef(gcmConfig);
  configRef.current = gcmConfig;

  const smoothPosRef = useRef({ x: 300, y: 300 });
  const fistClosedRef = useRef(false);
  const fistStartAtRef = useRef(0);
  const fistHoldTriggeredRef = useRef(false);
  const dragActiveRef = useRef(false);
  const lastDragYRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const lastScrollHapticRef = useRef(0);
  const pinchActiveRef = useRef(false);
  const clickCountRef = useRef(0);
  const singleClickTimerRef = useRef<number | null>(null);
  const lastFlapHistoryRef = useRef<Array<{ t: number; angle: number }>>([]);
  const lastFlapTriggerRef = useRef(0);
  const peaceStartRef = useRef(0);
  const lastPeaceTriggerRef = useRef(0);
  const openPalmAnchorRef = useRef<{ x: number; y: number; since: number }>({
    x: 0,
    y: 0,
    since: 0,
  });
  const lastOpenPalmTriggerRef = useRef(0);

  const executeCommand = useCallback(
    (command: GcmCommandId, px: number, py: number, sourceLabel?: string) => {
      if (command === 'none' || command === 'pointer_only') return;
      const hapticOn = configRef.current.hapticEnabled;

      switch (command) {
        case 'click':
          triggerGcmHaptic('click', hapticOn);
          setGestureMode('clicking');
          setStatusMessage(sourceLabel ? `${sourceLabel}: clique` : 'Clique executado');
          callbacksRef.current.onClickAt(px, py);
          setTimeout(() => {
            if (activeRef.current) setGestureMode('tracking');
          }, 420);
          break;
        case 'double_click_rename':
          triggerGcmHaptic('double_click_rename', hapticOn);
          setGestureMode('double_click');
          setStatusMessage(sourceLabel ? `${sourceLabel}: editar nome` : 'Editar nome');
          callbacksRef.current.onDoubleClickRenameAt(px, py);
          setTimeout(() => {
            if (activeRef.current) setGestureMode('tracking');
          }, 560);
          break;
        case 'right_click':
          triggerGcmHaptic('right_click', hapticOn);
          setGestureMode('right_click');
          setStatusMessage(sourceLabel ? `${sourceLabel}: botão direito` : 'Menu de botão direito');
          callbacksRef.current.onRightClickAt(px, py);
          setTimeout(() => {
            if (activeRef.current) setGestureMode('tracking');
          }, 500);
          break;
        case 'speak_help':
          triggerGcmHaptic('speak_help', hapticOn);
          setStatusMessage('K-AI falando guia de gestos');
          callbacksRef.current.onPeaceHelp?.();
          break;
        case 'toggle_voice':
          triggerGcmHaptic('toggle_voice', hapticOn);
          setStatusMessage('Microfone da K-AI acionado');
          callbacksRef.current.onToggleVoice?.();
          break;
        case 'scroll':
          triggerGcmHaptic('scroll', hapticOn);
          setGestureMode('scrolling');
          callbacksRef.current.onScrollDelta?.(px, py, 96);
          setTimeout(() => {
            if (activeRef.current) setGestureMode('tracking');
          }, 300);
          break;
        case 'drag':
          // When a discrete gesture is mapped to drag, toggle/nudge drag start+end cleanly
          triggerGcmHaptic('drag_start', hapticOn);
          setGestureMode('dragging');
          callbacksRef.current.onDragStartAt(px, py);
          setTimeout(() => {
            callbacksRef.current.onDragEndAt(px, py);
            triggerGcmHaptic('drag_end', hapticOn);
            if (activeRef.current) setGestureMode('tracking');
          }, 350);
          break;
      }
    },
    []
  );

  const stopGcm = useCallback(() => {
    activeRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (singleClickTimerRef.current) {
      window.clearTimeout(singleClickTimerRef.current);
      singleClickTimerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (hiddenVideoRef.current) {
      hiddenVideoRef.current.srcObject = null;
    }
    fistClosedRef.current = false;
    fistHoldTriggeredRef.current = false;
    dragActiveRef.current = false;
    pinchActiveRef.current = false;
    clickCountRef.current = 0;
    openPalmAnchorRef.current = { x: 0, y: 0, since: 0 };
    setIsActive(false);
    setPointer((p) => ({ ...p, visible: false }));
    setGestureMode('off');
    setStatusMessage('');
  }, []);

  const startGcm = useCallback(async (): Promise<boolean> => {
    if (activeRef.current) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      setGestureMode('error');
      setStatusMessage('Câmera indisponível neste dispositivo. O S.O.K continua funcionando normal.');
      return false;
    }

    setGestureMode('initializing');
    setStatusMessage('Iniciando câmera frontal oculta para gestos GCM...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 320 },
          height: { ideal: 240 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraPermission('granted');
      try {
        localStorage.setItem('sok_cam_perm_v1', 'granted');
      } catch {
        // Ignore
      }

      if (!hiddenVideoRef.current) {
        const video = document.createElement('video');
        video.playsInline = true;
        video.muted = true;
        video.className = 'sr-only';
        video.style.position = 'fixed';
        video.style.left = '-9999px';
        video.style.width = '1px';
        video.style.height = '1px';
        video.style.opacity = '0';
        video.style.pointerEvents = 'none';
        document.body.appendChild(video);
        hiddenVideoRef.current = video;
      }

      const videoEl = hiddenVideoRef.current;
      videoEl.srcObject = stream;
      await videoEl.play();

      if (!landmarkerRef.current) {
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
        landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAND_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        });
      }

      activeRef.current = true;
      setIsActive(true);
      setGestureMode('tracking');
      setStatusMessage('GCM ativo (câmera oculta) — mova a mão para controlar.');
      triggerGcmHaptic('activate', configRef.current.hapticEnabled);

      let lastVideoTime = -1;
      const loop = () => {
        if (!activeRef.current || !videoEl || !landmarkerRef.current) return;
        const now = performance.now();

        if (videoEl.readyState >= 2 && videoEl.currentTime !== lastVideoTime) {
          lastVideoTime = videoEl.currentTime;
          const result = landmarkerRef.current.detectForVideo(videoEl, now);
          const lm = result.landmarks?.[0];
          const mappings = configRef.current.mappings;
          const hapticOn = configRef.current.hapticEnabled;

          if (lm && lm.length >= 21) {
            // Smooth mirrored pointer following palm center (landmark 9)
            const targetX = Math.max(8, Math.min(window.innerWidth - 8, (1 - lm[9].x) * window.innerWidth));
            const targetY = Math.max(8, Math.min(window.innerHeight - 8, lm[9].y * window.innerHeight));
            smoothPosRef.current.x += (targetX - smoothPosRef.current.x) * 0.34;
            smoothPosRef.current.y += (targetY - smoothPosRef.current.y) * 0.34;
            const px = Math.round(smoothPosRef.current.x);
            const py = Math.round(smoothPosRef.current.y);
            setPointer({ x: px, y: py, visible: true });

            const wrist = lm[0];
            const indexOpen = dist2d(lm[8], wrist) > dist2d(lm[6], wrist) * 1.1;
            const middleOpen = dist2d(lm[12], wrist) > dist2d(lm[10], wrist) * 1.1;
            const ringOpen = dist2d(lm[16], wrist) > dist2d(lm[14], wrist) * 1.1;
            const pinkyOpen = dist2d(lm[20], wrist) > dist2d(lm[18], wrist) * 1.1;
            const openCount = [indexOpen, middleOpen, ringOpen, pinkyOpen].filter(Boolean).length;

            const isClosedFist = openCount === 0 || (!indexOpen && !middleOpen && !ringOpen);
            const isOpenPalm = openCount >= 3;
            const isPeaceSign = indexOpen && middleOpen && !ringOpen && !pinkyOpen;
            const palmWidth = Math.max(0.03, dist2d(lm[5], lm[17]));
            const isPinch = !isClosedFist && !isOpenPalm && dist2d(lm[4], lm[8]) < palmWidth * 0.48;

            // Peace sign (2 fingers) -> customized command (default: speak_help)
            if (isPeaceSign && mappings.peace !== 'none') {
              if (!peaceStartRef.current) peaceStartRef.current = now;
              if (now - peaceStartRef.current > 650 && now - lastPeaceTriggerRef.current > 3200) {
                lastPeaceTriggerRef.current = now;
                executeCommand(mappings.peace, px, py, 'Dois dedos');
              }
            } else {
              peaceStartRef.current = 0;
            }

            // Pinch gesture -> continuous scroll or discrete customized command
            if (isPinch && !fistClosedRef.current && mappings.pinch !== 'none') {
              if (mappings.pinch === 'scroll') {
                if (lastScrollYRef.current !== 0) {
                  const dy = (py - lastScrollYRef.current) * 1.8;
                  if (Math.abs(dy) > 2) {
                    callbacksRef.current.onScrollDelta?.(px, py, dy);
                    setGestureMode('scrolling');
                    if (now - lastScrollHapticRef.current > 220) {
                      lastScrollHapticRef.current = now;
                      triggerGcmHaptic('scroll', hapticOn);
                    }
                  }
                }
                lastScrollYRef.current = py;
              } else if (!pinchActiveRef.current) {
                pinchActiveRef.current = true;
                executeCommand(mappings.pinch, px, py, 'Pinça');
              }
            } else {
              lastScrollYRef.current = 0;
              pinchActiveRef.current = false;
            }

            // Flap rotation detection while palm is open
            if (isOpenPalm && !fistClosedRef.current && mappings.flap_rotate !== 'none') {
              const angle = Math.atan2(lm[17].y - lm[5].y, lm[17].x - lm[5].x) * (180 / Math.PI);
              lastFlapHistoryRef.current.push({ t: now, angle });
              lastFlapHistoryRef.current = lastFlapHistoryRef.current.filter((p) => now - p.t <= 650);
              if (lastFlapHistoryRef.current.length >= 4 && now - lastFlapTriggerRef.current > 1100) {
                const angles = lastFlapHistoryRef.current.map((p) => p.angle);
                const swing = Math.max(...angles) - Math.min(...angles);
                if (swing >= 34 && swing < 160) {
                  lastFlapTriggerRef.current = now;
                  lastFlapHistoryRef.current = [];
                  openPalmAnchorRef.current.since = now;
                  executeCommand(mappings.flap_rotate, px, py, 'Flap na palma');
                }
              }
            }

            // Steady open-palm dwell command (if customized away from pointer_only/none)
            if (
              isOpenPalm &&
              !fistClosedRef.current &&
              mappings.open_palm !== 'pointer_only' &&
              mappings.open_palm !== 'none'
            ) {
              const anchor = openPalmAnchorRef.current;
              const movedDist = Math.hypot(px - anchor.x, py - anchor.y);
              if (!anchor.since || movedDist > 22) {
                openPalmAnchorRef.current = { x: px, y: py, since: now };
              } else if (now - anchor.since > 900 && now - lastOpenPalmTriggerRef.current > 1800) {
                lastOpenPalmTriggerRef.current = now;
                openPalmAnchorRef.current.since = now + 900;
                executeCommand(mappings.open_palm, px, py, 'Palma aberta');
              }
            } else if (!isOpenPalm) {
              openPalmAnchorRef.current.since = 0;
            }

            // Fist closed -> Drag hold or customized hold command or Click / Double-Click cycle
            if (isClosedFist) {
              if (!fistClosedRef.current) {
                fistClosedRef.current = true;
                fistStartAtRef.current = now;
                fistHoldTriggeredRef.current = false;
                dragActiveRef.current = false;
                lastDragYRef.current = py;
              } else if (now - fistStartAtRef.current > 430) {
                if (mappings.fist_hold === 'drag') {
                  if (!dragActiveRef.current) {
                    dragActiveRef.current = true;
                    triggerGcmHaptic('drag_start', hapticOn);
                    setGestureMode('dragging');
                    setStatusMessage('Arrastando — abra a mão para soltar');
                    callbacksRef.current.onDragStartAt(px, py);
                  } else {
                    const dy = py - lastDragYRef.current;
                    lastDragYRef.current = py;
                    callbacksRef.current.onDragMoveAt(px, py, dy);
                  }
                } else if (!fistHoldTriggeredRef.current && mappings.fist_hold !== 'none') {
                  fistHoldTriggeredRef.current = true;
                  executeCommand(mappings.fist_hold, px, py, 'Segurar mão');
                }
              }
            } else if (isOpenPalm && fistClosedRef.current) {
              fistClosedRef.current = false;
              if (dragActiveRef.current) {
                dragActiveRef.current = false;
                triggerGcmHaptic('drag_end', hapticOn);
                callbacksRef.current.onDragEndAt(px, py);
                setGestureMode('tracking');
                setStatusMessage('Item solto');
              } else if (!fistHoldTriggeredRef.current) {
                // Short close + open cycle
                clickCountRef.current += 1;
                if (clickCountRef.current >= 2) {
                  if (singleClickTimerRef.current) {
                    window.clearTimeout(singleClickTimerRef.current);
                    singleClickTimerRef.current = null;
                  }
                  clickCountRef.current = 0;
                  executeCommand(mappings.double_close_open, px, py, 'Clique duplo');
                } else {
                  singleClickTimerRef.current = window.setTimeout(() => {
                    if (clickCountRef.current === 1) {
                      clickCountRef.current = 0;
                      executeCommand(mappings.single_close_open, px, py);
                    }
                  }, 380);
                }
              }
            }
          } else {
            setPointer((p) => (p.visible ? { ...p, visible: false } : p));
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };

      rafRef.current = requestAnimationFrame(loop);
      return true;
    } catch {
      setCameraPermission('denied');
      try {
        localStorage.setItem('sok_cam_perm_v1', 'denied');
      } catch {
        // Ignore
      }
      stopGcm();
      setGestureMode('denied');
      setStatusMessage('Permissão de câmera negada ou indisponível. O S.O.K continua funcionando normalmente sem gestos.');
      return false;
    }
  }, [executeCommand, stopGcm]);

  useEffect(() => {
    return () => {
      stopGcm();
      if (hiddenVideoRef.current && hiddenVideoRef.current.parentNode) {
        hiddenVideoRef.current.parentNode.removeChild(hiddenVideoRef.current);
      }
    };
  }, [stopGcm]);

  return {
    isActive,
    gestureMode,
    statusMessage,
    pointer,
    cameraPermission,
    startGcm,
    stopGcm,
  };
}
