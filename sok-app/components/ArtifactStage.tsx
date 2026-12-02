import React, { useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FolderUp,
  Globe,
  MessageCircle,
  Monitor,
  Pencil,
  Printer,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import type { SokCreation } from '../../sok/types';
import { exportToGoogleDrivePackage, shareToWhatsApp } from '../utils/notifications';

interface ArtifactStageProps {
  creation: SokCreation | null;
  onClose: () => void;
  onEditCreation?: (creation: SokCreation) => void;
  onPublishCreation?: (creation: SokCreation) => void;
  onDeleteCreation?: (creationId: string) => void;
  onShareWhatsApp?: (title: string, content: string) => void;
  onSaveDrive?: (title: string, content: string, filename: string) => void;
}

export const ArtifactStage: React.FC<ArtifactStageProps> = ({
  creation,
  onClose,
  onEditCreation,
  onPublishCreation,
  onDeleteCreation,
  onShareWhatsApp,
  onSaveDrive,
}) => {
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [copied, setCopied] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  if (!creation) return null;

  const isRenderableHtml =
    creation.type !== 'image' &&
    creation.type !== 'code' &&
    Boolean(creation.code);

  const handleCopy = async () => {
    const content = creation.code || creation.mediaUrl || '';
    if (!content) return;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (creation.type === 'image' && creation.mediaUrl) {
      const a = document.createElement('a');
      a.href = creation.mediaUrl;
      a.download = `${creation.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.png`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      return;
    }
    if (!creation.code) return;
    const ext = isRenderableHtml ? 'html' : creation.language || 'txt';
    const blob = new Blob([creation.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${creation.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    if (isRenderableHtml && iframeRef.current?.contentWindow) {
      try {
        iframeRef.current.contentWindow.focus();
        iframeRef.current.contentWindow.print();
        return;
      } catch {
        // Fallback to main window print
      }
    }
    window.print();
  };

  return (
    <section
      aria-label="Visualizador de Criação S.O.K"
      className="flex flex-col h-full bg-white dark:bg-[#0D1320] border-l border-slate-200 dark:border-slate-800/80"
    >
      {/* Stage Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {creation.title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {creation.type.toUpperCase()} · {creation.published ? 'Publicado' : creation.language || 'Mídia'}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isRenderableHtml && (
            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`min-h-[32px] px-2 rounded-md flex items-center gap-1 text-xs font-medium cursor-pointer ${
                  viewMode === 'preview'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ao Vivo</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('code')}
                className={`min-h-[32px] px-2 rounded-md flex items-center gap-1 text-xs font-medium cursor-pointer ${
                  viewMode === 'code'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Código</span>
              </button>
            </div>
          )}

          {isRenderableHtml && viewMode === 'preview' && (
            <div className="hidden xl:flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setViewport('desktop')}
                className={`min-w-[30px] min-h-[30px] rounded-md flex items-center justify-center cursor-pointer ${
                  viewport === 'desktop'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
                title="Tela de computador"
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewport('mobile')}
                className={`min-w-[30px] min-h-[30px] rounded-md flex items-center justify-center cursor-pointer ${
                  viewport === 'mobile'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
                title="Tela de celular"
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {onEditCreation && (
            <button
              type="button"
              onClick={() => onEditCreation(creation)}
              className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Editar com K-AI"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}

          {onPublishCreation && (
            <button
              type="button"
              onClick={() => onPublishCreation(creation)}
              className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Publicar criação"
            >
              <Globe className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handlePrintPdf}
            className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Imprimir / Salvar PDF"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Copiar"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Baixar arquivo"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              const payload =
                creation.repoCommitUrl || creation.mediaUrl || creation.code || creation.prompt || creation.title;
              if (onShareWhatsApp) {
                onShareWhatsApp(creation.title, payload);
              } else {
                shareToWhatsApp(creation.title, payload);
              }
            }}
            className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Enviar para o WhatsApp"
          >
            <MessageCircle className="w-3.5 h-3.5" />
          </button>

          {creation.code && (
            <button
              type="button"
              onClick={() => {
                const ext = isRenderableHtml ? 'html' : creation.language || 'txt';
                if (onSaveDrive) {
                  onSaveDrive(creation.title, creation.code || '', `${creation.title}.${ext}`);
                } else {
                  exportToGoogleDrivePackage(
                    creation.title,
                    creation.code || '',
                    `${creation.title}.${ext}`
                  );
                }
              }}
              className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-blue-600 dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Salvar pacote e enviar para o Google Drive"
            >
              <FolderUp className="w-3.5 h-3.5" />
            </button>
          )}

          {onDeleteCreation && (
            <button
              type="button"
              onClick={() => onDeleteCreation(creation.id)}
              className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500 hover:text-red-500 cursor-pointer"
              title="Excluir criação"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Fechar painel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stage Body */}
      <div className="flex-1 overflow-auto bg-slate-100 dark:bg-[#070B13] p-3 flex items-center justify-center">
        {creation.type === 'image' && creation.mediaUrl ? (
          <img
            src={creation.mediaUrl}
            alt={creation.title}
            referrerPolicy="no-referrer"
            className="max-h-full max-w-full rounded-xl object-contain border border-slate-200 dark:border-slate-800"
          />
        ) : isRenderableHtml && viewMode === 'preview' && creation.code ? (
          <div
            className={`h-full bg-white rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 transition-all ${
              viewport === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'
            }`}
          >
            <iframe
              ref={iframeRef}
              title={creation.title}
              srcDoc={creation.code}
              sandbox="allow-scripts allow-forms allow-modals"
              className="w-full h-full border-0 bg-white"
            />
          </div>
        ) : (
          <pre className="w-full h-full overflow-auto rounded-xl bg-[#0B1120] text-slate-100 p-4 text-xs sm:text-sm font-mono leading-relaxed border border-slate-800">
            <code>{creation.code || '// Sem código disponível'}</code>
          </pre>
        )}
      </div>
    </section>
  );
};
