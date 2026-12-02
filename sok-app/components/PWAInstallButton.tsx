import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  Link2,
  Loader2,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  downloadSokAndroidZipBundle,
  fetchApkOrArtifactBlobUrl,
  generateSokApkDownloadLink,
  getSokAndroidApkStatus,
  type SokAndroidApkStatus,
  type SokApkBlobDownloadResult,
  type SokGeneratedApkLinkResult,
} from '../services/sokApiClient';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showInstaller, setShowInstaller] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadedZip, setDownloadedZip] = useState(false);
  const [apkStatus, setApkStatus] = useState<SokAndroidApkStatus | null>(null);
  const [generatedLink, setGeneratedLink] = useState<SokGeneratedApkLinkResult | null>(null);
  const [blobResult, setBlobResult] = useState<SokApkBlobDownloadResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [installNote, setInstallNote] = useState<string | null>(null);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const standaloneOriginUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?autoinstall=1`
      : 'https://korvil-app.github.io/kai-app/?autoinstall=1';

  useEffect(() => {
    const urlToRevoke = blobResult?.blobUrl;
    return () => {
      if (urlToRevoke) {
        URL.revokeObjectURL(urlToRevoke);
      }
    };
  }, [blobResult]);

  const refreshApkStatus = useCallback(async () => {
    const [status, linkData] = await Promise.all([
      getSokAndroidApkStatus(),
      generateSokApkDownloadLink(),
    ]);
    setApkStatus(status);
    setGeneratedLink(linkData);
    return { status, linkData };
  }, []);

  const handleDownloadDirectBlobArtifact = useCallback(
    async (overrideLink?: SokGeneratedApkLinkResult) => {
      setDownloadingZip(true);
      try {
        const linkData = overrideLink || generatedLink || (await generateSokApkDownloadLink());
        setGeneratedLink(linkData);
        const blobData = await fetchApkOrArtifactBlobUrl(linkData);
        if (blobData) {
          setBlobResult(blobData);
          const a = document.createElement('a');
          a.href = blobData.blobUrl;
          a.download = blobData.fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setDownloadedZip(true);
          setInstallNote(
            blobData.isRealApk
              ? `APK (${blobData.fileName}) compilado por npm run build:apk e baixado via link blob temporário.`
              : `Artefato assembleRelease (${blobData.fileName}) empacotado por npm run build:apk e baixado direto via link blob temporário (sem passar pelo GitHub).`
          );
          return;
        }
        await downloadSokAndroidZipBundle();
        setDownloadedZip(true);
        setInstallNote(
          'Pacote Android completo (.zip com android/app/build.gradle, MainActivity.kt e Workflow APK) baixado com sucesso.'
        );
      } finally {
        setDownloadingZip(false);
      }
    },
    [generatedLink]
  );

  const handlePrimaryClick = useCallback(async () => {
    setInstallNote(null);
    if (isInstallable && !isInIframe) {
      const ok = await install();
      if (ok) return;
    }
    setShowInstaller(true);
    void refreshApkStatus();
  }, [install, isInIframe, isInstallable, refreshApkStatus]);

  useEffect(() => {
    const handleVoiceOpen = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          autoDownload?: boolean;
          generatedLink?: SokGeneratedApkLinkResult;
          blobResult?: SokApkBlobDownloadResult | null;
        }>
      ).detail;
      setInstallNote(null);
      if (detail?.generatedLink) {
        setGeneratedLink(detail.generatedLink);
      }
      if (detail?.blobResult) {
        setBlobResult(detail.blobResult);
      }
      if (isInstallable && !isInIframe && !detail?.autoDownload) {
        void install();
        return;
      }
      setShowInstaller(true);
      void refreshApkStatus().then(({ status, linkData }) => {
        const finalLink = detail?.generatedLink || linkData;
        if (detail?.autoDownload) {
          if (detail?.blobResult) {
            setDownloadedZip(true);
            setInstallNote(
              `Link blob temporário gerado (${detail.blobResult.fileName}) e download iniciado direto no aparelho.`
            );
          } else if ((status.apkAvailable && status.apkUrl) || finalLink.apkReady) {
            const a = document.createElement('a');
            a.href = status.apkUrl || finalLink.downloadUrl;
            a.download = status.apkName || finalLink.apkFileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          } else {
            void handleDownloadDirectBlobArtifact(finalLink);
          }
        }
      });
    };

    window.addEventListener('sok:open-app-installer', handleVoiceOpen);
    return () => window.removeEventListener('sok:open-app-installer', handleVoiceOpen);
  }, [handleDownloadDirectBlobArtifact, install, isInIframe, isInstallable, refreshApkStatus]);

  const gradleSpec = generatedLink?.gradleSpec || apkStatus?.gradleSpec;
  const displayApkUrl =
    blobResult?.blobUrl ||
    apkStatus?.apkUrl ||
    generatedLink?.downloadUrl ||
    'https://github.com/korvil-app/kai-app/releases/download/kai-app-latest-apk/kai-app-v1.0.0-release.apk';

  const handleCopyApkLink = () => {
    navigator.clipboard?.writeText(standaloneOriginUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  if (isInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">App Instalado</span>
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handlePrimaryClick()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${
          compact ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'min-h-[44px] px-4 py-2 text-sm'
        }`}
        title="Instalar K-AI APP como Aplicativo no Celular ou Baixar APK Android"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>INSTALAR</span>
      </button>

      {showInstaller && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="pwa-install-title"
                    className="text-base font-semibold text-slate-900 dark:text-slate-100"
                  >
                    Instalar K-AI APP no Celular (App Real + APK Android)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Instalação direta dentro do aplicativo + tarefa customizada{' '}
                    <span className="font-mono">assembleRelease</span> em{' '}
                    <span className="font-mono">android/app/build.gradle</span>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstaller(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Generated APK / Blob Link Card from android/app/build.gradle */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>
                    {blobResult ? 'Link Temporário (blob:) + Link de Instalação' : 'Link de Instalação e APK'}
                  </span>
                </span>
                {gradleSpec && (
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {gradleSpec.applicationId} · v{gradleSpec.versionName} (SDK {gradleSpec.minSdk}-{gradleSpec.targetSdk})
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={blobResult ? blobResult.blobUrl : standaloneOriginUrl}
                  download={blobResult ? blobResult.fileName : undefined}
                  target={blobResult ? undefined : '_blank'}
                  rel={blobResult ? undefined : 'noopener noreferrer'}
                  className="flex-1 min-w-0 truncate rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090D16] px-2.5 py-1.5 text-xs font-mono text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {blobResult ? blobResult.blobUrl : standaloneOriginUrl}
                </a>
                <button
                  type="button"
                  onClick={handleCopyApkLink}
                  className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>

              {generatedLink?.message && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {generatedLink.message}
                </p>
              )}
            </div>

            <div className="space-y-3">
              {isInstallable && !isInIframe && (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Instalar Aplicativo K-AI Agora (1 Toque)</span>
                </button>
              )}

              {(apkStatus?.apkAvailable || generatedLink?.apkReady) && (
                <a
                  href={displayApkUrl}
                  download={apkStatus?.apkName || generatedLink?.apkFileName || 'kai-app-v1.0.0-release.apk'}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    Baixar APK Instalável Direto ({apkStatus?.apkName || generatedLink?.apkFileName})
                  </span>
                </a>
              )}

              {isInIframe && (
                <a
                  href={standaloneOriginUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Instalar Direto no Celular / Navegador (1 Toque)</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => void handleDownloadDirectBlobArtifact()}
                disabled={downloadingZip}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1320] hover:border-blue-600/60 text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {downloadingZip ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                ) : (
                  <FileArchive className="w-4 h-4 text-blue-600" />
                )}
                <span>
                  {downloadedZip
                    ? 'Pacote assembleRelease Baixado via Link blob!'
                    : 'Baixar Direto (npm run build:apk · Link blob)'}
                </span>
              </button>
            </div>

            {installNote && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                {installNote}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] p-3.5 text-xs text-slate-600 dark:text-slate-400 space-y-1.5 leading-relaxed">
              {isIOS ? (
                <p>
                  No iPhone ou iPad: toque no botão <strong>Compartilhar</strong> da barra inferior e selecione <strong>Adicionar à Tela de Início</strong> para abrir o K-AI em tela cheia.
                </p>
              ) : (
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">
                    {isAndroid ? 'Android detectado:' : 'Formato App Real (android/app/build.gradle):'}
                  </strong>{' '}
                  Pacote <span className="font-mono">{gradleSpec?.applicationId || 'app.korvil.kai'}</span> v
                  <span className="font-mono">{gradleSpec?.versionName || '1.0.0'}</span>. O comando{' '}
                  <span className="font-mono">npm run build:apk</span> + tarefa <span className="font-mono">assembleRelease</span> empacota o código do K-AI e gera o link direto para o S.O.K sem precisar publicar no GitHub antes.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

