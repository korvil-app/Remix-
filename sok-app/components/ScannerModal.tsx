import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Cpu,
  Film,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  SwitchCamera,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import type {
  SokScannerAnalysisResult,
  SokScannerConfig,
  SokScannerInputKind,
} from '../../sok/types';
import { analyzeSokScannerFrames } from '../services/sokApiClient';

interface ScannerModalProps {
  open: boolean;
  config: SokScannerConfig;
  memoryContext: string[];
  onUpdateConfig: (next: SokScannerConfig) => void;
  onAnalysisComplete: (result: SokScannerAnalysisResult, userNote?: string) => void;
  onClose: () => void;
}

const FOCUS_OPTIONS: Array<{
  id: SokScannerConfig['focusMode'];
  label: string;
  desc: string;
}> = [
  {
    id: 'auto',
    label: 'Automático Completo',
    desc: 'Identifica tudo e separa o que o K-AI faz por dentro e por fora.',
  },
  {
    id: 'hardware_automation',
    label: 'Hardware & Automação',
    desc: 'Foca em USB energia vs dados, botões, relé, tomada Wi-Fi e ESP32.',
  },
  {
    id: 'app_idea',
    label: 'Criar App / Painel',
    desc: 'Transforma o que foi visto em aplicativo, catálogo ou controle no K-AI.',
  },
  {
    id: 'diagnostics',
    label: 'Diagnóstico Técnico',
    desc: 'Avalia defeitos, peças visíveis, conexões e solução passo a passo.',
  },
];

async function imageFileToCompressedBase64(file: File): Promise<{ mimeType: string; dataBase64: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível abrir esta imagem.'));
      el.src = objectUrl;
    });

    const maxEdge = 960;
    const scale = Math.min(1, maxEdge / Math.max(img.width || maxEdge, img.height || maxEdge));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponível neste dispositivo.');
    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    return { mimeType: 'image/jpeg', dataBase64: dataUrl.split(',')[1] || '' };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function videoFileToLightweightKeyframes(
  file: File
): Promise<Array<{ mimeType: string; dataBase64: string }>> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Não foi possível ler este vídeo.'));
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const sampleFractions = duration > 1.5 ? [0.15, 0.5, 0.82] : [0.25, 0.75];
    const frames: Array<{ mimeType: string; dataBase64: string }> = [];

    const maxEdge = 720;
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const scale = Math.min(1, maxEdge / Math.max(vw, vh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vw * scale));
    canvas.height = Math.max(1, Math.round(vh * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponível para extrair quadros.');

    for (const frac of sampleFractions) {
      const targetTime = Math.min(Math.max(0.05, duration * frac), Math.max(0.1, duration - 0.05));
      await new Promise<void>((resolve) => {
        const done = () => {
          video.removeEventListener('seeked', done);
          resolve();
        };
        video.addEventListener('seeked', done);
        video.currentTime = targetTime;
        setTimeout(done, 1200);
      });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.76);
      const base64 = dataUrl.split(',')[1] || '';
      if (base64) {
        frames.push({ mimeType: 'image/jpeg', dataBase64: base64 });
      }
    }

    return frames;
  } finally {
    // Discard video immediately so zero heavy media is retained
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

export const ScannerModal: React.FC<ScannerModalProps> = ({
  open,
  config,
  memoryContext,
  onUpdateConfig,
  onAnalysisComplete,
  onClose,
}) => {
  const [tab, setTab] = useState<SokScannerInputKind>('camera');
  const [showSettings, setShowSettings] = useState(false);
  const [userNote, setUserNote] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [recordingBurst, setRecordingBurst] = useState(false);
  const [frames, setFrames] = useState<Array<{ mimeType: string; dataBase64: string }>>([]);
  const [previewLabel, setPreviewLabel] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [result, setResult] = useState<SokScannerAnalysisResult | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (facing: 'environment' | 'user' = config.preferredCamera) => {
      stopCamera();
      setCameraError(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
      } catch {
        setCameraError(
          'Câmera não liberada neste aparelho/navegador. Você pode enviar imagem ou vídeo pelas outras abas.'
        );
        setCameraActive(false);
      }
    },
    [config.preferredCamera, stopCamera]
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    if (tab === 'camera') {
      void startCamera(config.preferredCamera);
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [open, tab, config.preferredCamera, startCamera, stopCamera]);

  const grabCurrentCameraFrame = (): { mimeType: string; dataBase64: string } | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;
    const maxEdge = 768;
    const scale = Math.min(1, maxEdge / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const base64 = dataUrl.split(',')[1] || '';
    return base64 ? { mimeType: 'image/jpeg', dataBase64: base64 } : null;
  };

  const runAnalysis = useCallback(
    async (
      targetKind: SokScannerInputKind,
      targetFrames: Array<{ mimeType: string; dataBase64: string }>
    ) => {
      if (targetFrames.length === 0) return;
      setAnalyzing(true);
      setAnalyzeError(null);
      try {
        const res = await analyzeSokScannerFrames({
          inputKind: targetKind,
          frames: targetFrames,
          userNote: userNote.trim() || undefined,
          config,
          memoryContext,
        });
        setResult(res);
        onAnalysisComplete(res, userNote.trim() || undefined);
      } catch (err) {
        setAnalyzeError(
          err instanceof Error ? err.message : 'Não foi possível concluir a leitura do Scanner.'
        );
      } finally {
        setAnalyzing(false);
      }
    },
    [config, memoryContext, onAnalysisComplete, userNote]
  );

  const handleCaptureCameraNow = () => {
    const frame = grabCurrentCameraFrame();
    if (!frame) {
      setCameraError('Aguarde a imagem da câmera estabilizar antes de capturar.');
      return;
    }
    const nextFrames = [frame];
    setFrames(nextFrames);
    setPreviewLabel('1 quadro capturado da câmera');
    stopCamera();
    void runAnalysis('camera', nextFrames);
  };

  const handleCameraShortScan = async () => {
    if (!cameraActive) return;
    setRecordingBurst(true);
    setAnalyzeError(null);
    const collected: Array<{ mimeType: string; dataBase64: string }> = [];
    for (let i = 0; i < 3; i++) {
      const f = grabCurrentCameraFrame();
      if (f) collected.push(f);
      if (i < 2) {
        await new Promise((r) => setTimeout(r, 900));
      }
    }
    setRecordingBurst(false);
    if (collected.length === 0) {
      setCameraError('Não foi possível capturar quadros da câmera.');
      return;
    }
    setFrames(collected);
    setPreviewLabel(`${collected.length} quadros leves capturados (vídeo descartado)`);
    stopCamera();
    void runAnalysis('camera', collected);
  };

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAnalyzeError(null);
    setResult(null);
    try {
      const compressed = await imageFileToCompressedBase64(file);
      const nextFrames = [compressed];
      setFrames(nextFrames);
      setPreviewLabel(`Imagem pronta: ${file.name}`);
      void runAnalysis('image', nextFrames);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Falha ao processar imagem.');
    }
  };

  const handlePickVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAnalyzeError(null);
    setResult(null);
    try {
      const extracted = await videoFileToLightweightKeyframes(file);
      setFrames(extracted);
      setPreviewLabel(
        `${extracted.length} quadros-chave extraídos de "${file.name}" (vídeo descartado — zero peso extra)`
      );
      void runAnalysis('video', extracted);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Falha ao extrair quadros do vídeo.');
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sok-scanner-title"
    >
      <div className="w-full max-w-2xl max-h-[94dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1320] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <ScanLine className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="sok-scanner-title"
                className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate"
              >
                Scanner K-AI (Pollinations Visão)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Leve na memória: analisa sem guardar vídeos pesados e continua na conversa.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                showSettings
                  ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Personalizar Scanner"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Personalizar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Fechar Scanner"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* 3 Mandatory Input Tabs */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('camera');
                setResult(null);
                setAnalyzeError(null);
              }}
              className={`min-h-[44px] px-2.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'camera'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] text-slate-700 dark:text-slate-200'
              }`}
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span>Câmera</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTab('video');
                setResult(null);
                setAnalyzeError(null);
              }}
              className={`min-h-[44px] px-2.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'video'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] text-slate-700 dark:text-slate-200'
              }`}
            >
              <Film className="w-4 h-4 shrink-0" />
              <span>Enviar Vídeo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTab('image');
                setResult(null);
                setAnalyzeError(null);
              }}
              className={`min-h-[44px] px-2.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'image'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] text-slate-700 dark:text-slate-200'
              }`}
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>Enviar Imagem</span>
            </button>
          </div>

          {/* Personalization Drawer */}
          {showSettings && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Modo de leitura e personalização do Scanner
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FOCUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateConfig({ ...config, focusMode: opt.id })}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      config.focusMode === opt.id
                        ? 'border-blue-600 bg-blue-600/10'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1320]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Instruções personalizadas (também mudam quando você fala &quot;Cai, mude o scanner...&quot;)
                </label>
                <textarea
                  rows={2}
                  value={config.customInstructions}
                  onChange={(e) =>
                    onUpdateConfig({ ...config, customInstructions: e.target.value })
                  }
                  placeholder="Ex: Sempre explique voltagem, se precisa de relé Wi-Fi ou ESP32 e preço médio."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090D16] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.autoSpeakResult}
                  onChange={(e) =>
                    onUpdateConfig({ ...config, autoSpeakResult: e.target.checked })
                  }
                  className="rounded border-slate-300"
                />
                <span>Ler resposta resumida em voz alta ao concluir leitura</span>
              </label>
            </div>
          )}

          {/* Optional note/question */}
          <div>
            <input
              type="text"
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
              placeholder='Opcional: "O que é isso? Dá para controlar pelo K-AI?"'
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
            />
          </div>

          {/* Mode Views */}
          {tab === 'camera' && (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-800">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`w-full h-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-20'}`}
                />
                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center gap-2.5">
                    <Camera className="w-8 h-8 text-slate-400" />
                    <p className="text-xs text-slate-300 max-w-xs">
                      {cameraError || 'Toque abaixo para abrir a câmera no Scanner K-AI.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void startCamera(config.preferredCamera)}
                      className="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Ativar Câmera
                    </button>
                  </div>
                )}

                {cameraActive && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextCam =
                        config.preferredCamera === 'environment' ? 'user' : 'environment';
                      onUpdateConfig({ ...config, preferredCamera: nextCam });
                      void startCamera(nextCam);
                    }}
                    className="absolute top-3 right-3 min-w-[40px] min-h-[40px] rounded-xl bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
                    title="Trocar câmera frontal / traseira"
                  >
                    <SwitchCamera className="w-4 h-4" />
                  </button>
                )}
              </div>

              {cameraActive && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={analyzing || recordingBurst}
                    onClick={handleCaptureCameraNow}
                    className="min-h-[46px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Escanear Agora</span>
                  </button>

                  <button
                    type="button"
                    disabled={analyzing || recordingBurst}
                    onClick={() => void handleCameraShortScan()}
                    className="min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] hover:border-blue-600/60 disabled:opacity-50 text-sm font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {recordingBurst ? (
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                    ) : (
                      <Film className="w-4 h-4 text-blue-600" />
                    )}
                    <span>{recordingBurst ? 'Gravando 3 quadros...' : 'Gravar Scan Curto (3s)'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'video' && (
            <div className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] p-6 text-center space-y-3">
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                onChange={(e) => void handlePickVideo(e)}
                className="hidden"
              />
              <Film className="w-9 h-9 text-blue-600 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Enviar Vídeo para o Scanner
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  O Scanner extrai apenas 3 quadros leves para o Pollinations enxergar, descarta o vídeo inteiro e salva somente o texto na memória.
                </p>
              </div>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => videoInputRef.current?.click()}
                className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Escolher Vídeo</span>
              </button>
            </div>
          )}

          {tab === 'image' && (
            <div className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] p-6 text-center space-y-3">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePickImage(e)}
                className="hidden"
              />
              <ImageIcon className="w-9 h-9 text-blue-600 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Enviar Imagem ou Foto
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Tire ou escolha uma foto de produto, cabo, placa, tela ou aparelho para saber o que o K-AI faz por dentro e por fora.
                </p>
              </div>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => imageInputRef.current?.click()}
                className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Escolher Imagem</span>
              </button>
            </div>
          )}

          {/* Thumbnails preview of current lightweight frames */}
          {frames.length > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] p-2.5">
              <div className="flex items-center gap-2 overflow-x-auto">
                {frames.map((fr, idx) => (
                  <img
                    key={idx}
                    src={`data:${fr.mimeType};base64,${fr.dataBase64}`}
                    alt={`Quadro ${idx + 1}`}
                    className="w-14 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ))}
                {previewLabel && (
                  <span className="text-xs text-slate-600 dark:text-slate-300 px-1">
                    {previewLabel}
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => void runAnalysis(tab, frames)}
                className="min-h-[36px] px-3 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                title="Reanalisar estes quadros"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reanalisar</span>
              </button>
            </div>
          )}

          {analyzing && (
            <div className="rounded-2xl border border-blue-600/30 bg-blue-600/10 p-4 flex items-center gap-3 text-sm text-blue-700 dark:text-blue-300">
              <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              <span>Pollinations Visão analisando e gerando possibilidades dentro e fora do K-AI...</span>
            </div>
          )}

          {analyzeError && (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-600 dark:text-red-400">
              {analyzeError}
            </div>
          )}

          {/* Structured Analysis Result */}
          {result && (
            <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {result.title}
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {result.engine}
                </span>
              </div>

              <div className="space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-3">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center gap-1.5">
                    <ScanLine className="w-3.5 h-3.5 text-blue-600" />
                    <span>Descrição e funcionamento real</span>
                  </div>
                  <p className="whitespace-pre-line">{result.description}</p>
                </div>

                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-3">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    <span>O que dá para fazer por dentro do K-AI</span>
                  </div>
                  <p className="whitespace-pre-line">{result.insideKaiCapabilities}</p>
                </div>

                <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-3">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-amber-500" />
                    <span>O que dá para fazer por fora (sistema / hardware externo)</span>
                  </div>
                  <p className="whitespace-pre-line">{result.outsideSystemCapabilities}</p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onClose();
                  }}
                  className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Wrench className="w-4 h-4" />
                  <span>Continuar Conversando no Chat</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
