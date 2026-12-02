import React from 'react';
import { Mic, SlidersHorizontal, Sparkles, Volume2, X } from 'lucide-react';
import type { AiVoiceStatus } from '../hooks/useSpeechAndVoice';

interface ActiveKaiOrbProps {
  status: AiVoiceStatus;
  isEvolving: boolean;
  activeGreeting: string;
  wakeTranscript: string;
  replySubtitle: string;
  autonomousUpdateText: string | null;
  onActivateKai: () => void;
  onStopSpeaking: () => void;
  onDismissSubtitle: () => void;
  onOpenVoiceSettings: () => void;
}

export const ActiveKaiOrb: React.FC<ActiveKaiOrbProps> = ({
  status,
  isEvolving,
  activeGreeting,
  wakeTranscript,
  replySubtitle,
  autonomousUpdateText,
  onActivateKai,
  onStopSpeaking,
  onDismissSubtitle,
  onOpenVoiceSettings,
}) => {
  const effectiveState = isEvolving && status === 'standby' ? 'evolving' : status;

  const liveLine =
    autonomousUpdateText ||
    (status === 'greeting' && activeGreeting ? activeGreeting : '') ||
    (status === 'listening' && wakeTranscript ? `"${wakeTranscript}"` : '') ||
    (status === 'listening' && !wakeTranscript ? 'Ouvindo seu comando... pare de falar para executar.' : '') ||
    (status === 'speaking' && replySubtitle ? replySubtitle : '');

  const labelByState: Record<string, string> = {
    off: 'Kai em pausa',
    standby: 'Kai pronto · diga "Kai"',
    greeting: 'Kai respondendo',
    listening: 'Kai ouvindo',
    speaking: 'Kai falando',
    evolving: 'Orquestrador ativo',
  };

  const ringColor =
    effectiveState === 'listening'
      ? 'from-cyan-400 via-blue-500 to-indigo-500'
      : effectiveState === 'greeting' || effectiveState === 'speaking'
        ? 'from-emerald-400 via-teal-500 to-cyan-500'
        : effectiveState === 'evolving'
          ? 'from-amber-400 via-orange-500 to-blue-500'
          : effectiveState === 'standby'
            ? 'from-blue-500 via-indigo-500 to-cyan-500'
            : 'from-slate-500 to-slate-600';

  const isAnimated =
    effectiveState === 'listening' ||
    effectiveState === 'greeting' ||
    effectiveState === 'speaking' ||
    effectiveState === 'evolving';

  return (
    <div className="fixed bottom-24 right-3 sm:right-5 z-40 flex flex-col items-end gap-2 pointer-events-none">
      {liveLine && (
        <div className="pointer-events-auto max-w-[300px] sm:max-w-sm rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white/95 dark:bg-[#0D1424]/95 backdrop-blur-md shadow-xl px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-100 flex items-start gap-2.5">
          <div className="mt-0.5 shrink-0">
            {status === 'listening' ? (
              <Mic className="w-3.5 h-3.5 text-cyan-500" />
            ) : status === 'speaking' || status === 'greeting' ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            )}
          </div>
          <p className="flex-1 min-w-0 leading-relaxed line-clamp-3">{liveLine}</p>
          <button
            type="button"
            onClick={() => {
              if (status === 'speaking' || status === 'greeting') onStopSpeaking();
              onDismissSubtitle();
            }}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0 cursor-pointer"
            aria-label="Fechar aviso do Kai"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-slate-200/80 dark:border-slate-700/80 bg-white/90 dark:bg-[#0D1424]/90 backdrop-blur-md shadow-lg p-1 pr-2">
        <button
          type="button"
          onClick={onActivateKai}
          className="relative flex items-center gap-2 rounded-full pl-1 pr-2 py-0.5 cursor-pointer group"
          title={labelByState[effectiveState] || 'Ativar Kai'}
        >
          <span className="relative flex items-center justify-center w-9 h-9 rounded-full">
            {isAnimated && (
              <span
                className={`absolute inset-0 rounded-full bg-gradient-to-tr ${ringColor} opacity-55 animate-ping`}
                style={{ animationDuration: effectiveState === 'listening' ? '1.3s' : '2s' }}
              />
            )}
            <span
              className={`relative flex items-center justify-center w-9 h-9 rounded-full bg-gradient-to-tr ${ringColor} text-white shadow-inner transition-transform duration-300 ${
                isAnimated ? 'scale-105' : 'group-hover:scale-105'
              }`}
            >
              {effectiveState === 'listening' ? (
                <Mic className="w-4 h-4" />
              ) : effectiveState === 'speaking' || effectiveState === 'greeting' ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
            </span>
          </span>

          <span className="hidden sm:inline text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
            {labelByState[effectiveState]}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenVoiceSettings}
          className="w-7 h-7 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="Personalizar voz, nomes do Kai e PayPal"
          aria-label="Personalizar Kai e PayPal"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
