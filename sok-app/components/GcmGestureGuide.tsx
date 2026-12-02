import React, { useEffect, useState } from 'react';
import { SlidersHorizontal, Smartphone, Volume2 } from 'lucide-react';
import {
  GCM_COMMAND_META,
  GCM_GESTURE_DEFINITIONS,
  isHapticSupported,
  triggerGcmHaptic,
  type GcmCommandId,
  type GcmConfig,
  type GcmGestureId,
} from '../../sok/gcmConfig';
import type { GcmGestureMode } from '../hooks/useHandGestures';

export const GestureHandDiagram: React.FC<{
  gestureId: GcmGestureId;
  active?: boolean;
  size?: 'sm' | 'lg';
}> = ({ gestureId, active = false, size = 'sm' }) => {
  const dim = size === 'lg' ? 116 : 48;
  const strokeMain = active ? '#2563EB' : 'currentColor';

  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-200 ${
        active ? 'scale-105 text-blue-600 dark:text-blue-400' : 'text-slate-700 dark:text-slate-200'
      }`}
    >
      {gestureId === 'single_close_open' && (
        <>
          <circle
            cx="40"
            cy="38"
            r="26"
            stroke="#2563EB"
            strokeWidth="1.75"
            strokeDasharray="4 4"
            opacity={active ? 0.95 : 0.45}
          />
          <rect x="25" y="34" width="30" height="24" rx="10" stroke={strokeMain} strokeWidth="2.4" fill="currentColor" fillOpacity="0.08" />
          <path d="M29 34V22a3 3 0 0 1 6 0v12M36 34V18a3 3 0 0 1 6 0v16M43 34V20a3 3 0 0 1 6 0v14M50 36V25a3 3 0 0 1 6 0v13" stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M18 46c2-5 6-8 10-8" stroke="#2563EB" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M62 24l-5 4m0-4l5 4" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" opacity="0" />
          <text x="40" y="72" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#2563EB">
            1x
          </text>
        </>
      )}

      {gestureId === 'double_close_open' && (
        <>
          <circle cx="40" cy="37" r="28" stroke="#7C3AED" strokeWidth="1.5" strokeDasharray="3 3" opacity={active ? 0.95 : 0.45} />
          <circle cx="40" cy="37" r="21" stroke="#7C3AED" strokeWidth="1.5" opacity={active ? 0.85 : 0.35} />
          <rect x="26" y="36" width="28" height="22" rx="9" stroke={strokeMain} strokeWidth="2.4" fill="currentColor" fillOpacity="0.1" />
          <path d="M28 36v-6a3 3 0 0 1 6 0v6M35 36v-7a3 3 0 0 1 6 0v7M42 36v-7a3 3 0 0 1 6 0v7M49 36v-5a3 3 0 0 1 5 0v5" stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" />
          <text x="40" y="73" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#7C3AED">
            2x
          </text>
        </>
      )}

      {gestureId === 'fist_hold' && (
        <>
          <rect x="24" y="29" width="32" height="26" rx="11" stroke={strokeMain} strokeWidth="2.5" fill="currentColor" fillOpacity="0.14" />
          <path d="M28 35h24M24 44c0-5 5-7 10-7h6" stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M40 12v10m0 0l-4-4m4 4l4-4M40 68V58m0 10l-4-4m4 4l4-4" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {gestureId === 'flap_rotate' && (
        <>
          <path d="M16 32c3-10 13-16 24-16s21 6 24 16" stroke="#0891B2" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M60 27l4 5 4-5" stroke="#0891B2" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M20 27l-4 5-4-5" stroke="#0891B2" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="24" y="38" width="32" height="22" rx="9" stroke={strokeMain} strokeWidth="2.4" fill="currentColor" fillOpacity="0.08" />
          <path d="M27 38V27a2.5 2.5 0 0 1 5 0v11M34 38V24a2.5 2.5 0 0 1 5 0v14M41 38V25a2.5 2.5 0 0 1 5 0v13M48 38V29a2.5 2.5 0 0 1 5 0v9" stroke={strokeMain} strokeWidth="2" strokeLinecap="round" />
        </>
      )}

      {gestureId === 'open_palm' && (
        <>
          <rect x="25" y="38" width="30" height="23" rx="10" stroke={strokeMain} strokeWidth="2.4" fill="currentColor" fillOpacity="0.08" />
          <path d="M28 38V21a2.7 2.7 0 0 1 5.4 0V38M35 38V16a2.7 2.7 0 0 1 5.4 0V38M42 38V18a2.7 2.7 0 0 1 5.4 0V38M49 38V24a2.7 2.7 0 0 1 5.2 0V38" stroke={strokeMain} strokeWidth="2.1" strokeLinecap="round" />
          <path d="M25 49l-7-7a2.8 2.8 0 0 1 4-4l4 4" stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="40" cy="49" r="3.5" fill="#2563EB" />
        </>
      )}

      {gestureId === 'pinch' && (
        <>
          <path d="M26 50c0-11 7-17 15-17h9a7 7 0 0 1 7 7v11a11 11 0 0 1-11 11H35a9 9 0 0 1-9-9v-3z" stroke={strokeMain} strokeWidth="2.4" fill="currentColor" fillOpacity="0.08" />
          <path d="M34 34c-2-8 1-14 6-14 4 0 5 5 2 10" stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M26 43c-5-6-3-13 3-13 4 0 6 4 6 8" stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="37" cy="30" r="4" stroke="#2563EB" strokeWidth="2" fill="#2563EB" fillOpacity="0.2" />
          <path d="M65 26v28m0-28l-3 4m3-4l3 4m-3 24l-3-4m3 4l3-4" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {gestureId === 'peace' && (
        <>
          <rect x="25" y="40" width="30" height="23" rx="10" stroke={strokeMain} strokeWidth="2.4" fill="currentColor" fillOpacity="0.08" />
          <path d="M31 40L26 17a3 3 0 0 1 5.8-1.4L37 40M43 40l4-24a3 3 0 0 1 5.9 1.1L48 40" stroke={strokeMain} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M25 50l-6-5a2.6 2.6 0 0 1 3.5-3.8l4.5 3.8" stroke={strokeMain} strokeWidth="2.1" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};

interface GcmGestureGuideProps {
  config: GcmConfig;
  activeGestureMode?: GcmGestureMode;
  onSpeak?: (text: string) => void;
  onOpenConfig?: () => void;
  onSimulateCommand?: (cmd: GcmCommandId) => void;
}

function isGestureCurrentlyDetected(
  gestureId: GcmGestureId,
  mode?: GcmGestureMode
): boolean {
  if (!mode) return false;
  switch (gestureId) {
    case 'single_close_open':
      return mode === 'clicking';
    case 'double_close_open':
      return mode === 'double_click';
    case 'fist_hold':
      return mode === 'dragging';
    case 'flap_rotate':
      return mode === 'right_click';
    case 'pinch':
      return mode === 'scrolling';
    case 'open_palm':
      return mode === 'tracking';
    default:
      return false;
  }
}

export const GcmGestureGuide: React.FC<GcmGestureGuideProps> = ({
  config,
  activeGestureMode,
  onSpeak,
  onOpenConfig,
  onSimulateCommand,
}) => {
  const [selectedId, setSelectedId] = useState<GcmGestureId>('single_close_open');
  const [testNotice, setTestNotice] = useState<string | null>(null);

  const selectedGesture =
    GCM_GESTURE_DEFINITIONS.find((g) => g.id === selectedId) ||
    GCM_GESTURE_DEFINITIONS[0];

  const mappedCommand = config.mappings[selectedGesture.id];
  const commandInfo = GCM_COMMAND_META[mappedCommand];
  const hapticReady = isHapticSupported();

  useEffect(() => {
    setTestNotice(null);
  }, [selectedId]);

  const handlePracticeFeedback = () => {
    const vibrated = triggerGcmHaptic(
      mappedCommand === 'drag'
        ? 'drag_start'
        : mappedCommand === 'double_click_rename'
        ? 'double_click_rename'
        : mappedCommand === 'right_click'
        ? 'right_click'
        : mappedCommand === 'scroll'
        ? 'scroll'
        : 'click',
      config.hapticEnabled
    );
    onSimulateCommand?.(mappedCommand);
    if (vibrated) {
      setTestNotice(`Vibração e ação "${commandInfo.label}" confirmadas.`);
    } else if (!config.hapticEnabled) {
      setTestNotice('Vibração desativada nas preferências do GCM.');
    } else if (!hapticReady) {
      setTestNotice('Ação confirmada visualmente (este dispositivo não possui motor de vibração).');
    } else {
      setTestNotice(`Ação "${commandInfo.label}" testada.`);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
      {/* Gesture Catalog List */}
      <div className="md:col-span-6 space-y-2">
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Gestos reconhecidos pelo S.O.K ({GCM_GESTURE_DEFINITIONS.length})
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-[#0B1120]">
          {GCM_GESTURE_DEFINITIONS.map((gesture) => {
            const isSelected = gesture.id === selectedId;
            const isDetected = isGestureCurrentlyDetected(gesture.id, activeGestureMode);
            const cmdLabel = GCM_COMMAND_META[config.mappings[gesture.id]].label;
            return (
              <button
                key={gesture.id}
                type="button"
                onClick={() => setSelectedId(gesture.id)}
                className={`w-full min-h-[58px] px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-blue-600/10 text-slate-900 dark:text-white'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-900/70 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="w-11 h-11 rounded-lg bg-slate-100 dark:bg-slate-900 flex items-center justify-center shrink-0">
                  <GestureHandDiagram
                    gestureId={gesture.id}
                    active={isSelected || isDetected}
                    size="sm"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">
                    {gesture.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    <span>{cmdLabel}</span>
                    {isDetected && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          Detectado agora
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Visual Stage & Practice */}
      <div className="md:col-span-6 flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] p-5 space-y-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{selectedGesture.palmNote}</span>
            {onOpenConfig && (
              <button
                type="button"
                onClick={onOpenConfig}
                className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Personalizar comando</span>
              </button>
            )}
          </div>

          <div className="flex flex-col items-center justify-center py-5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <GestureHandDiagram gestureId={selectedGesture.id} active size="lg" />
            <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white text-center">
              {selectedGesture.title}
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 text-center leading-relaxed max-w-sm">
              {selectedGesture.howTo}
            </p>
          </div>

          <div className="space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Comando configurado atualmente
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              {commandInfo.label}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {commandInfo.description}
            </p>
          </div>

          {testNotice && (
            <div className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              {testNotice}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={handlePracticeFeedback}
            className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>Testar Vibração</span>
          </button>

          {onSpeak && (
            <button
              type="button"
              onClick={() =>
                onSpeak(`${selectedGesture.title}. ${selectedGesture.howTo} Ação atual: ${commandInfo.label}.`)
              }
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Volume2 className="w-4 h-4 shrink-0" />
              <span>Ouvir K-AI</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
