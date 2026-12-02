import { useCallback, useEffect, useRef, useState } from 'react';
import {
  extractStrictWakeInvocation,
  normalizeKorvilNames,
  pickBestVoiceForGender,
  pickVariedKaiGreeting,
} from '../../sok/index';
import type { SokKaiVoiceProfile } from '../../sok/types';
import { requestSokTranscribe, requestSokTts } from '../services/sokApiClient';

function isLikelySelfEcho(heard: string, spoken: string): boolean {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const h = norm(heard);
  const sp = norm(spoken);
  if (!h || !sp) return false;
  if (h.length >= 6 && sp.includes(h)) return true;

  const hWords = h.split(' ').filter((w) => w.length >= 3);
  if (hWords.length === 0 || hWords.length > 5) return false;
  const spSet = new Set(sp.split(' ').filter((w) => w.length >= 3));
  let matched = 0;
  for (const w of hWords) {
    if (spSet.has(w)) matched += 1;
  }
  return matched / hWords.length >= 0.65;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: Event) => void) | null;
  onend: (() => void) | null;
}

export type WakeState = 'off' | 'standby' | 'listening_command';
export type WakeTriggerSource = 'kai' | 'manual' | null;
export type AiVoiceStatus = 'off' | 'standby' | 'greeting' | 'listening' | 'speaking';

function pcmFloatTo16BitBase64(input: Float32Array): string {
  const buf = new ArrayBuffer(input.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToFloat32Pcm(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = new Float32Array(bytes.length / 2);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = view.getInt16(i * 2, true) / 32768;
  }
  return samples;
}

export function playAcousticBeeps(count = 1, frequency = 920): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    for (let i = 0; i < count; i++) {
      const start = ctx.currentTime + i * 0.17;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.13);
    }
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, count * 180 + 250);
  } catch {
    // Ignore audio context blocks
  }
}

export function useSpeechAndVoice(
  onWakeCommand?: (exactTranscript: string) => void,
  onWakeInterimTranscript?: (liveText: string) => void,
  voiceProfile?: Partial<SokKaiVoiceProfile>
) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isGreetingSpeaking, setIsGreetingSpeaking] = useState(false);
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [wakeState, setWakeState] = useState<WakeState>('off');
  const [wakeTranscript, setWakeTranscript] = useState('');
  const [wakeTriggerSource, setWakeTriggerSource] = useState<WakeTriggerSource>(null);
  const [wakeOverlayVisible, setWakeOverlayVisible] = useState(false);
  const [tvReplySubtitle, setTvReplySubtitle] = useState('');
  const [activeKaiGreeting, setActiveKaiGreeting] = useState('');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const voiceProfileRef = useRef(voiceProfile);
  voiceProfileRef.current = voiceProfile;

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRecRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeEnabledRef = useRef(false);
  const wakeActiveCommandRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const wakeWatchdogRef = useRef<number | null>(null);
  const wakeCommandBufferRef = useRef('');
  const wakeTriggerSourceRef = useRef<WakeTriggerSource>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const executeTimerRef = useRef<number | null>(null);
  const onWakeCommandRef = useRef(onWakeCommand);
  onWakeCommandRef.current = onWakeCommand;
  const onWakeInterimRef = useRef(onWakeInterimTranscript);
  onWakeInterimRef.current = onWakeInterimTranscript;

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastSpokenTextRef = useRef('');
  const speakStartedAtRef = useRef(0);

  const liveWsRef = useRef<WebSocket | null>(null);
  const liveInputCtxRef = useRef<AudioContext | null>(null);
  const liveOutputCtxRef = useRef<AudioContext | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const liveNextStartRef = useRef<number>(0);
  const liveActiveSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) {
        setAvailableVoices(
          [...list].sort((a, b) => {
            const aPt = a.lang.toLowerCase().startsWith('pt') ? 0 : 1;
            const bPt = b.lang.toLowerCase().startsWith('pt') ? 0 : 1;
            if (aPt !== bPt) return aPt - bPt;
            return a.name.localeCompare(b.name);
          })
        );
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    setIsGreetingSpeaking(false);
  }, []);

  const speakText = useCallback(
    async (text: string, opts?: { preferNativeSpeed?: boolean }): Promise<void> => {
      stopSpeaking();
      const clean = text.replace(/```[\s\S]*?```/g, 'código gerado na tela.').replace(/[#*_`]/g, '').trim();
      if (!clean) return;

      lastSpokenTextRef.current = clean;
      speakStartedAtRef.current = Date.now();
      isSpeakingRef.current = true;
      setIsSpeaking(true);
      setTvReplySubtitle(clean.slice(0, 260));
      setVoiceError(null);

      const finishSpeaking = (resolve: () => void) => {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        if (wakeEnabledRef.current && wakeRecRef.current) {
          try {
            wakeRecRef.current.start();
          } catch {
            // Already active
          }
        }
        resolve();
      };

      const vp = voiceProfileRef.current;
      const gender = vp?.voiceGender || 'male';
      const preferredTtsVoice =
        vp?.ttsVoiceName || (gender === 'female' ? 'Kore' : 'Orus');
      const customBrowserVoiceSelected = Boolean(vp?.voiceName && vp.voiceName.trim());

      // Use neural masculine TTS ("Orus" by default) unless user explicitly chose a local browser voice or fast greeting
      if (!opts?.preferNativeSpeed && !customBrowserVoiceSelected) {
        const ttsResult = await requestSokTts(clean.slice(0, 1200), {
          voice: preferredTtsVoice,
          gender,
        });
        if (!isSpeakingRef.current) {
          return;
        }
        if (ttsResult) {
          await new Promise<void>((resolve) => {
            try {
              const audio = new Audio(`data:${ttsResult.mimeType};base64,${ttsResult.audioBase64}`);
              audio.playbackRate = Math.min(1.45, Math.max(0.75, vp?.voiceRate || 1.03));
              currentAudioRef.current = audio;
              audio.onended = () => finishSpeaking(resolve);
              audio.onerror = () => finishSpeaking(resolve);
              audio.play().catch(() => finishSpeaking(resolve));
            } catch {
              finishSpeaking(resolve);
            }
          });
          return;
        }
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const safeFinish = () => {
            if (settled) return;
            settled = true;
            finishSpeaking(resolve);
          };

          const utterance = new SpeechSynthesisUtterance(clean.slice(0, 1400));
          utterance.lang = 'pt-BR';
          utterance.rate = Math.min(1.5, Math.max(0.7, vp?.voiceRate || 1.03));
          const voices = window.speechSynthesis.getVoices();
          const picked = pickBestVoiceForGender(voices, gender, vp?.voiceName);
          if (picked.voice) utterance.voice = picked.voice;

          const basePitch = vp?.voicePitch || (gender === 'male' ? 0.86 : 1.0);
          utterance.pitch =
            gender === 'male' && !picked.isNativeMale
              ? Math.min(0.84, Math.max(0.68, basePitch))
              : Math.min(1.5, Math.max(0.65, basePitch));

          utterance.onend = safeFinish;
          utterance.onerror = safeFinish;
          // Guard timeout in case browser speechSynthesis stalls without firing onend
          window.setTimeout(safeFinish, Math.max(3200, clean.length * 95));
          window.speechSynthesis.speak(utterance);
        });
      } else {
        await new Promise<void>((resolve) => finishSpeaking(resolve));
      }
    },
    [stopSpeaking]
  );

  const clearWakeTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (executeTimerRef.current) {
      window.clearTimeout(executeTimerRef.current);
      executeTimerRef.current = null;
    }
  }, []);

  const deactivateWakeCommandWindow = useCallback(
    (playOffTone: boolean) => {
      clearWakeTimers();
      wakeActiveCommandRef.current = false;
      wakeCommandBufferRef.current = '';
      wakeTriggerSourceRef.current = null;
      setWakeTriggerSource(null);
      setWakeOverlayVisible(false);
      setWakeTranscript('');
      setActiveKaiGreeting('');
      setIsGreetingSpeaking(false);
      setWakeState(wakeEnabledRef.current ? 'standby' : 'off');
      if (playOffTone) {
        onWakeInterimRef.current?.('');
        playAcousticBeeps(1, 440);
      }
    },
    [clearWakeTimers]
  );

  const dismissWakeOverlay = useCallback(() => {
    deactivateWakeCommandWindow(false);
  }, [deactivateWakeCommandWindow]);

  const triggerWakeActivation = useCallback(
    async (source: WakeTriggerSource = 'kai') => {
      clearWakeTimers();
      wakeActiveCommandRef.current = true;
      wakeCommandBufferRef.current = '';
      wakeTriggerSourceRef.current = source;
      setWakeTriggerSource(source);
      setWakeOverlayVisible(true);
      setWakeTranscript('');
      setWakeState('listening_command');

      // Always plays 3 distinct beeps when "Kai" is called
      playAcousticBeeps(3, 980);

      const vp = voiceProfileRef.current;
      const greeting = pickVariedKaiGreeting(
        vp?.creatorCallName || 'Criador',
        vp?.personalityStyle || 'playful_tv'
      );
      setActiveKaiGreeting(greeting);
      setIsGreetingSpeaking(true);

      // Pause 520ms for the 3 beeps, then speak the varied personality greeting cleanly without mic echo
      await new Promise<void>((resolve) => window.setTimeout(resolve, 480));
      if (!wakeActiveCommandRef.current) {
        setIsGreetingSpeaking(false);
        return;
      }
      await speakText(greeting, { preferNativeSpeed: true });
      setIsGreetingSpeaking(false);

      if (!wakeActiveCommandRef.current) return;
      silenceTimerRef.current = window.setTimeout(() => {
        if (wakeActiveCommandRef.current && !wakeCommandBufferRef.current.trim()) {
          deactivateWakeCommandWindow(true);
        }
      }, 9500);
    },
    [clearWakeTimers, deactivateWakeCommandWindow, speakText]
  );

  const stopWakeWordMode = useCallback(() => {
    wakeEnabledRef.current = false;
    clearWakeTimers();
    if (wakeWatchdogRef.current) {
      window.clearInterval(wakeWatchdogRef.current);
      wakeWatchdogRef.current = null;
    }
    wakeActiveCommandRef.current = false;
    wakeCommandBufferRef.current = '';
    wakeTriggerSourceRef.current = null;
    try {
      wakeRecRef.current?.stop();
    } catch {
      // Ignore already stopped
    }
    wakeRecRef.current = null;
    setWakeTriggerSource(null);
    setWakeOverlayVisible(false);
    setWakeTranscript('');
    setWakeState('off');
  }, [clearWakeTimers]);

  const ensureWakeWordStandby = useCallback(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setVoiceError('Reconhecimento contínuo em standby exige navegador compatível com SpeechRecognition.');
      return;
    }

    if (wakeEnabledRef.current && wakeRecRef.current) {
      try {
        wakeRecRef.current.start();
      } catch {
        // Already listening in continuous standby
      }
      return;
    }

    wakeEnabledRef.current = true;
    setWakeState((prev) => (prev === 'listening_command' ? prev : 'standby'));
    setVoiceError(null);

    const startLoop = () => {
      if (!wakeEnabledRef.current) return;
      const rec = new SpeechCtor();
      rec.lang = 'pt-BR';
      rec.interimResults = true;
      rec.continuous = true;

      rec.onresult = (event) => {
        const lastIdx = event.results.length - 1;
        if (lastIdx < 0) return;
        const resultItem = event.results[lastIdx];
        const transcript = resultItem[0].transcript.trim();
        if (!transcript) return;

        const isFinal = Boolean(resultItem.isFinal);

        // Real-time Barge-In: if user speaks while Kai is talking, immediately stop talking and listen
        if (isSpeakingRef.current) {
          if (Date.now() - speakStartedAtRef.current < 280) return;
          if (isLikelySelfEcho(transcript, lastSpokenTextRef.current)) return;

          stopSpeaking();

          if (/^(?:para|pare|sil[eê]ncio|calma|chega|espera\s+a[ií]?|quieto)[!?.]*$/i.test(transcript)) {
            deactivateWakeCommandWindow(false);
            playAcousticBeeps(1, 520);
            return;
          }

          clearWakeTimers();
          wakeActiveCommandRef.current = true;
          wakeTriggerSourceRef.current = 'kai';
          setWakeTriggerSource('kai');
          setWakeOverlayVisible(true);
          setWakeState('listening_command');
          playAcousticBeeps(1, 780);

          const bargeWakeCheck = extractStrictWakeInvocation(transcript);
          if (bargeWakeCheck.isWakeCall && !bargeWakeCheck.inlineCommand) {
            wakeCommandBufferRef.current = '';
            setWakeTranscript('');
            silenceTimerRef.current = window.setTimeout(() => {
              if (wakeActiveCommandRef.current && !wakeCommandBufferRef.current.trim()) {
                deactivateWakeCommandWindow(true);
              }
            }, 9000);
            return;
          }
          // Fall through directly into active command listening with the user's interrupting utterance
        }

        if (!wakeActiveCommandRef.current) {
          if (/\b(ativa|ativar|liga|ligar|desativa|desativar|desliga|desligar)\s+(o\s+)?gcm\b/i.test(transcript)) {
            onWakeCommandRef.current?.(transcript);
            return;
          }

          const wakeCheck = extractStrictWakeInvocation(transcript);
          if (!wakeCheck.isWakeCall) {
            return;
          }

          // Bare "Kai" -> 3 beeps + varied greeting + listen for command
          if (!wakeCheck.inlineCommand) {
            void triggerWakeActivation('kai');
            return;
          }

          // Inline invocation like "Kai, cria um editor de vídeos" -> 3 beeps, types live into chat and executes patiently after full phrase
          clearWakeTimers();
          const inlineCmd = normalizeKorvilNames(
            wakeCheck.inlineCommand,
            voiceProfileRef.current?.recognizedNames || []
          );
          wakeActiveCommandRef.current = true;
          wakeCommandBufferRef.current = inlineCmd;
          wakeTriggerSourceRef.current = 'kai';
          setWakeTriggerSource('kai');
          setWakeOverlayVisible(true);
          setWakeTranscript(inlineCmd);
          onWakeInterimRef.current?.(inlineCmd);
          setWakeState('listening_command');
          playAcousticBeeps(3, 980);

          executeTimerRef.current = window.setTimeout(
            () => {
              const finalCommand = normalizeKorvilNames(
                wakeCommandBufferRef.current.trim(),
                voiceProfileRef.current?.recognizedNames || []
              );
              deactivateWakeCommandWindow(false);
              onWakeInterimRef.current?.('');
              if (finalCommand) {
                playAcousticBeeps(1, 1180);
                onWakeCommandRef.current?.(finalCommand);
              }
            },
            isFinal ? 1350 : 2750
          );
          return;
        }

        // User is speaking inside the active "Kai" command listening window (or barge-in continuation)
        const wakeCheck = extractStrictWakeInvocation(transcript);
        if (wakeCheck.isWakeCall && !wakeCheck.inlineCommand) {
          if (silenceTimerRef.current) {
            window.clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = window.setTimeout(() => {
              if (wakeActiveCommandRef.current && !wakeCommandBufferRef.current.trim()) {
                deactivateWakeCommandWindow(true);
              }
            }, 9000);
          }
          return;
        }

        const rawCleaned = wakeCheck.isWakeCall ? wakeCheck.inlineCommand : transcript.trim();
        const cleaned = normalizeKorvilNames(
          rawCleaned,
          voiceProfileRef.current?.recognizedNames || []
        );
        if (!cleaned) return;

        setActiveKaiGreeting('');
        wakeCommandBufferRef.current = cleaned;
        setWakeTranscript(cleaned);
        onWakeInterimRef.current?.(cleaned);

        if (silenceTimerRef.current) {
          window.clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }

        if (executeTimerRef.current) {
          window.clearTimeout(executeTimerRef.current);
        }
        executeTimerRef.current = window.setTimeout(
          () => {
            const finalCommand = normalizeKorvilNames(
              wakeCommandBufferRef.current.trim(),
              voiceProfileRef.current?.recognizedNames || []
            );
            deactivateWakeCommandWindow(false);
            onWakeInterimRef.current?.('');
            if (finalCommand) {
              playAcousticBeeps(1, 1180);
              onWakeCommandRef.current?.(finalCommand);
            }
          },
          isFinal ? 1350 : 2750
        );
      };

      rec.onerror = () => {
        // Restart quietly while wake word standby stays active
      };

      rec.onend = () => {
        if (wakeEnabledRef.current) {
          setTimeout(() => startLoop(), 250);
        }
      };

      wakeRecRef.current = rec;
      try {
        rec.start();
      } catch {
        // Browser may require initial user gesture; listener in SokApp resumes cleanly
      }
    };

    startLoop();
    if (!wakeWatchdogRef.current) {
      wakeWatchdogRef.current = window.setInterval(() => {
        if (!wakeEnabledRef.current || isSpeakingRef.current) return;
        try {
          wakeRecRef.current?.start();
        } catch {
          // Already listening continuously
        }
      }, 6500);
    }
  }, [clearWakeTimers, deactivateWakeCommandWindow, triggerWakeActivation]);

  const startWakeWordMode = useCallback(() => {
    if (wakeEnabledRef.current) {
      stopWakeWordMode();
      return;
    }
    ensureWakeWordStandby();
  }, [ensureWakeWordStandby, stopWakeWordMode]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    async (onTranscript: (text: string, isFinal: boolean) => void) => {
      setVoiceError(null);
      if (isListening) {
        stopListening();
        return;
      }

      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;

      if (SpeechCtor) {
        playAcousticBeeps(1, 880);
        const rec = new SpeechCtor();
        rec.lang = 'pt-BR';
        rec.interimResults = true;
        rec.continuous = false;
        rec.onresult = (event) => {
          let combined = '';
          let isFinal = false;
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript;
            if (event.results[i].isFinal) isFinal = true;
          }
          onTranscript(
            normalizeKorvilNames(
              combined.trim(),
              voiceProfileRef.current?.recognizedNames || []
            ),
            isFinal
          );
        };
        rec.onerror = () => {
          setIsListening(false);
        };
        rec.onend = () => {
          setIsListening(false);
        };
        recognitionRef.current = rec;
        setIsListening(true);
        rec.start();
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          const reader = new FileReader();
          reader.onloadend = async () => {
            const base64 = String(reader.result || '').split(',')[1];
            if (!base64) return;
            try {
              const text = await requestSokTranscribe(base64, blob.type);
              if (text) {
                onTranscript(
                  normalizeKorvilNames(text, voiceProfileRef.current?.recognizedNames || []),
                  true
                );
              }
            } catch (err) {
              setVoiceError(err instanceof Error ? err.message : 'Erro ao transcrever áudio.');
            }
          };
          reader.readAsDataURL(blob);
          setIsListening(false);
        };
        mediaRecorderRef.current = recorder;
        setIsListening(true);
        recorder.start();
      } catch {
        setVoiceError('Permita o uso do microfone para falar com a K-AI.');
        setIsListening(false);
      }
    },
    [isListening, stopListening]
  );

  const stopLiveVoice = useCallback(() => {
    for (const src of liveActiveSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Already ended
      }
    }
    liveActiveSourcesRef.current = [];
    liveWsRef.current?.close();
    liveWsRef.current = null;
    liveStreamRef.current?.getTracks().forEach((t) => t.stop());
    liveStreamRef.current = null;
    liveInputCtxRef.current?.close().catch(() => {});
    liveInputCtxRef.current = null;
    liveOutputCtxRef.current?.close().catch(() => {});
    liveOutputCtxRef.current = null;
    liveNextStartRef.current = 0;
    setIsLiveActive(false);
  }, []);

  const startLiveVoice = useCallback(async () => {
    setVoiceError(null);
    if (isLiveActive) {
      stopLiveVoice();
      return;
    }

    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/live`);
      liveWsRef.current = ws;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      liveInputCtxRef.current = inputCtx;
      liveOutputCtxRef.current = outputCtx;
      liveNextStartRef.current = outputCtx.currentTime;

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      liveStreamRef.current = stream;

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      source.connect(processor);
      processor.connect(inputCtx.destination);

      processor.onaudioprocess = (e) => {
        if (ws.readyState === WebSocket.OPEN) {
          const base64 = pcmFloatTo16BitBase64(e.inputBuffer.getChannelData(0));
          ws.send(JSON.stringify({ audio: base64 }));
        }
      };

      ws.onopen = () => {
        playAcousticBeeps(3, 980);
        setIsLiveActive(true);
        setLiveTranscript('K-AI ouvindo em tempo real (pode interromper quando quiser)...');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            error?: string;
          };
          if (msg.error) {
            setVoiceError(msg.error);
            stopLiveVoice();
            return;
          }
          if (msg.inputTranscript) {
            setLiveTranscript(`Você: ${msg.inputTranscript}`);
          }
          if (msg.outputTranscript) {
            setLiveTranscript(`K-AI: ${msg.outputTranscript}`);
          }
          if (msg.interrupted) {
            for (const src of liveActiveSourcesRef.current) {
              try {
                src.stop();
                src.disconnect();
              } catch {
                // Ignore
              }
            }
            liveActiveSourcesRef.current = [];
            liveNextStartRef.current = outputCtx.currentTime;
          }
          if (msg.audio) {
            const floatData = base64ToFloat32Pcm(msg.audio);
            const buffer = outputCtx.createBuffer(1, floatData.length, 24000);
            buffer.getChannelData(0).set(floatData);
            const srcNode = outputCtx.createBufferSource();
            srcNode.buffer = buffer;
            srcNode.connect(outputCtx.destination);
            srcNode.onended = () => {
              liveActiveSourcesRef.current = liveActiveSourcesRef.current.filter((n) => n !== srcNode);
            };
            liveActiveSourcesRef.current.push(srcNode);
            const startAt = Math.max(outputCtx.currentTime, liveNextStartRef.current);
            srcNode.start(startAt);
            liveNextStartRef.current = startAt + buffer.duration;
          }
        } catch {
          // Ignore invalid packet
        }
      };

      ws.onerror = () => {
        setVoiceError('Modo voz ao vivo indisponível neste servidor; use o Modo Jarvis ("Kai") ou microfone.');
        stopLiveVoice();
      };

      ws.onclose = () => {
        stopLiveVoice();
      };
    } catch {
      setVoiceError('Não foi possível iniciar a conversa de voz ao vivo.');
      stopLiveVoice();
    }
  }, [isLiveActive, stopLiveVoice]);

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
      stopLiveVoice();
      stopWakeWordMode();
    };
  }, [stopListening, stopSpeaking, stopLiveVoice, stopWakeWordMode]);

  const aiVoiceStatus: AiVoiceStatus = isGreetingSpeaking
    ? 'greeting'
    : wakeState === 'listening_command' || isListening || isLiveActive
      ? 'listening'
      : isSpeaking
        ? 'speaking'
        : wakeState === 'standby'
          ? 'standby'
          : 'off';

  return {
    isListening,
    isSpeaking,
    isGreetingSpeaking,
    isLiveActive,
    liveTranscript,
    voiceError,
    wakeState,
    wakeTranscript,
    wakeTriggerSource,
    wakeOverlayVisible,
    tvReplySubtitle,
    activeKaiGreeting,
    availableVoices,
    aiVoiceStatus,
    clearTvSubtitle: () => setTvReplySubtitle(''),
    speakText,
    stopSpeaking,
    startListening,
    stopListening,
    startLiveVoice,
    stopLiveVoice,
    startWakeWordMode,
    ensureWakeWordStandby,
    stopWakeWordMode,
    triggerWakeActivation,
    dismissWakeOverlay,
  };
}
