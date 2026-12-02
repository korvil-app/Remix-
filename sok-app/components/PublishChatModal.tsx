import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  Link2,
  Loader2,
  Rocket,
  Smartphone,
  UploadCloud,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  fetchApkOrArtifactBlobUrl,
  generateSokApkDownloadLink,
  type SokApkBlobDownloadResult,
  type SokGeneratedApkLinkResult,
} from '../services/sokApiClient';

interface PublishChatModalProps {
  open: boolean;
  onClose: () => void;
  onPreviewPublish: () => void;
  onUpdateApp: () => void;
  isPublishing: boolean;
  hasPendingUpdate: boolean;
}

export const PublishChatModal: React.FC<PublishChatModalProps> = ({
  open,
  onClose,
  onPreviewPublish,
  onUpdateApp,
  isPublishing,
  hasPendingUpdate,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [loadingApk, setLoadingApk] = useState(false);
  const [apkInfo, setApkInfo] = useState<SokGeneratedApkLinkResult | null>(null);
  const [blobResult, setBlobResult] = useState<SokApkBlobDownloadResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const currentHostInstallUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?autoinstall=1`
      : 'https://korvil-app.github.io/kai-app/?autoinstall=1';
  const officialPagesInstallUrl = 'https://korvil-app.github.io/kai-app/?autoinstall=1';

  useEffect(() => {
    if (!open) return;
    setStatusNote(null);
    let active = true;
    void generateSokApkDownloadLink().then((res) => {
      if (active) setApkInfo(res);
    });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    const urlToRevoke = blobResult?.blobUrl;
    return () => {
      if (urlToRevoke) {
        URL.revokeObjectURL(urlToRevoke);
      }
    };
  }, [blobResult]);

  const handleCopy = useCallback((key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }, []);

  const handleBuildAndDownloadDirect = useCallback(async () => {
    setLoadingApk(true);
    setStatusNote(null);
    try {
      const linkData = await generateSokApkDownloadLink();
      setApkInfo(linkData);
      const blobData = await fetchApkOrArtifactBlobUrl(linkData);
      if (blobData) {
        setBlobResult(blobData);
        const a = document.createElement('a');
        a.href = blobData.blobUrl;
        a.download = blobData.fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setStatusNote(
          blobData.isRealApk
            ? `APK real (${blobData.fileName}) compilado via npm run build:apk e baixado direto via link temporário blob!`
            : `Artefato assembleRelease (${blobData.fileName}, ${Math.max(1, Math.round(blobData.sizeBytes / 1024))} KB) gerado via npm run build:apk e baixado direto pelo link blob sem passar pelo GitHub.`
        );
      }
    } finally {
      setLoadingApk(false);
    }
  }, []);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-chat-modal-title"
    >
      <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Rocket className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="publish-chat-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Publicar App &amp; Link de Instalação no Celular
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Abra o link no celular para instalar direto, baixe o APK/artefato via <span className="font-mono">blob:</span> ou publique no GitHub.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1. Link direto para abrir no navegador do celular e instalar */}
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Link de Instalação Direta no Celular (1 Toque)</span>
            </span>
            {isInstalled && (
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                Já instalado neste aparelho
              </span>
            )}
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Envie ou abra este link no navegador do celular e toque em <strong>INSTALAR</strong> para instalar o K-AI APP na hora como aplicativo real:
          </p>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <a
                href={currentHostInstallUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-0 truncate rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090D16] px-2.5 py-2 text-xs font-mono text-blue-600 dark:text-blue-400 hover:underline"
              >
                {currentHostInstallUrl}
              </a>
              <button
                type="button"
                onClick={() => handleCopy('live', currentHostInstallUrl)}
                className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090D16] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedKey === 'live' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'live' ? 'Copiado' : 'Copiar'}</span>
              </button>
              <a
                href={currentHostInstallUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir e Instalar</span>
              </a>
            </div>

            {currentHostInstallUrl !== officialPagesInstallUrl && (
              <div className="flex items-center gap-2">
                <a
                  href={officialPagesInstallUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-0 truncate rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090D16] px-2.5 py-1.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 hover:underline"
                >
                  GitHub Pages: {officialPagesInstallUrl}
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('pages', officialPagesInstallUrl)}
                  className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090D16] text-[11px] font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'pages' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'pages' ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            )}
          </div>

          {isInstallable && !isInIframe && !isInstalled && (
            <button
              type="button"
              onClick={() => void install()}
              className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Instalar App Agora Neste Aparelho</span>
            </button>
          )}
        </div>

        {/* 2. Download direto do celular via npm run build:apk + link temporário blob */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <FileArchive className="w-4 h-4 text-blue-500" />
              <span>Baixar Pacote / APK Direto (sem enviar ao GitHub antes)</span>
            </span>
            {apkInfo?.gradleSpec && (
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                v{apkInfo.gradleSpec.versionName} · assembleRelease
              </span>
            )}
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Dispara <span className="font-mono">npm run build:apk</span> + tarefa <span className="font-mono">assembleRelease</span> do <span className="font-mono">android/app/build.gradle</span> e cria um link <span className="font-mono">blob:</span> temporário para baixar direto no celular.
          </p>

          <button
            type="button"
            onClick={() => void handleBuildAndDownloadDirect()}
            disabled={loadingApk}
            className="w-full min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            {loadingApk ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>
              {loadingApk
                ? 'Executando build:apk e gerando link blob...'
                : apkInfo?.localApkBuilt
                ? `Baixar APK Direto (${apkInfo.apkFileName})`
                : `Gerar Link Temporário e Baixar (${apkInfo?.sourceBundleFileName || 'assembleRelease'})`}
            </span>
          </button>

          {blobResult && (
            <div className="rounded-lg border border-blue-500/30 bg-blue-500/10 p-2.5 flex items-center justify-between gap-2 text-[11px]">
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1">
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Link Temporário Gerado:</span>
                </div>
                <div className="font-mono truncate text-slate-600 dark:text-slate-300 mt-0.5">
                  {blobResult.blobUrl}
                </div>
              </div>
              <a
                href={blobResult.blobUrl}
                download={blobResult.fileName}
                className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-semibold shrink-0"
              >
                Baixar
              </a>
            </div>
          )}

          {statusNote && (
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 leading-snug">
              {statusNote}
            </p>
          )}
        </div>

        {/* 3. Publicação oficial nos dois repositórios + APK Release */}
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              onUpdateApp();
              onClose();
            }}
            className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
          >
            {hasPendingUpdate ? 'Atualizar Snapshot Salvo' : 'Salvar Atualização Local'}
          </button>

          <button
            type="button"
            disabled={isPublishing}
            onClick={() => {
              onClose();
              onPreviewPublish();
            }}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <UploadCloud className="w-4 h-4 shrink-0" />
            <span>
              {isPublishing
                ? 'Publicando...'
                : 'Publicar K-AI + S.O.K + APK no GitHub'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
