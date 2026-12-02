import React, { useEffect, useRef, useState } from 'react';
import {
  AppWindow,
  Box,
  Check,
  Code2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Film,
  FolderUp,
  Globe,
  Image as ImageIcon,
  Layers,
  Layout,
  MessageCircle,
  Music,
  Pencil,
  Play,
  Presentation,
  Printer,
  ScanLine,
  Square,
  Table,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { SokCreation, SokCreationType, SokMessage, SokMode } from '../../sok/types';
import { exportToGoogleDrivePackage, shareToWhatsApp } from '../utils/notifications';

interface MessageFeedProps {
  messages: SokMessage[];
  isGenerating: boolean;
  onQuickPrompt: (prompt: string, mode: SokMode) => void;
  onOpenArtifact: (creation: SokCreation) => void;
  onEditCreation?: (creation: SokCreation) => void;
  onPublishCreation?: (creation: SokCreation) => void;
  onDeleteCreation?: (creationId: string) => void;
  onContextTarget?: (info: {
    x: number;
    y: number;
    label: string;
    kind: 'creation';
    id: string;
  }) => void;
  onCloneUrl?: (url: string, title: string) => void;
  onSpeak: (text: string) => void;
  onStopSpeaking: () => void;
  isSpeaking: boolean;
  creationsMap: Record<string, SokCreation>;
  onShareWhatsApp?: (title: string, content: string) => void;
  onSaveDrive?: (title: string, content: string, filename: string) => void;
  onOpenScanner?: () => void;
}

const STARTER_CARDS: Array<{
  title: string;
  subtitle: string;
  prompt: string;
  mode: SokMode;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    title: 'Criar App de Loja',
    subtitle: 'Pedido estilo Jarvis renderizado na hora',
    prompt: 'Kai, cria um app de loja completo com catálogo de produtos, carrinho interativo e cálculo de total.',
    mode: 'app',
    icon: AppWindow,
  },
  {
    title: 'Jogo / Modelo 3D',
    subtitle: 'Cena interativa Three.js em 3D no chat',
    prompt: 'Crie um jogo 3D interativo futurista com cenário espacial e controles na tela.',
    mode: 'game3d',
    icon: Box,
  },
  {
    title: 'Música & Estúdio Áudio',
    subtitle: 'Composição sintetizada + exportação WAV',
    prompt: 'Crie uma música eletrônica ambiente futurista para o S.O.K com sintetizador interativo.',
    mode: 'music',
    icon: Music,
  },
  {
    title: 'Slides, Planilha ou PDF',
    subtitle: 'Apresentação, tabela editável ou documento',
    prompt: 'Crie uma apresentação de slides profissional sobre o ecossistema KORVIL e K-AI pronta para exportar PDF.',
    mode: 'slides',
    icon: Presentation,
  },
  {
    title: 'Navegador Web S.O.K',
    subtitle: 'Abrir, ler e clonar sites dentro do chat',
    prompt: 'Navegue em https://korvil-app.github.io/sok/ e mostre um resumo da página.',
    mode: 'browse',
    icon: Compass,
  },
  {
    title: 'Pesquisar no Google',
    subtitle: 'Respostas reais com fontes atualizadas',
    prompt: 'Quais são as principais novidades em inteligência artificial e tecnologia esta semana?',
    mode: 'search',
    icon: Globe,
  },
];

function getCreationLabel(type: SokCreationType, language?: string): string {
  switch (type) {
    case 'site':
      return 'Site HTML renderizado ao vivo';
    case 'app':
      return 'Aplicativo interativo pronto';
    case 'game3d':
      return 'Cena / Jogo 3D Three.js interativo';
    case 'video':
      return 'Animação 60fps com exportação WebM';
    case 'music':
      return 'Estúdio Web Audio com exportação WAV';
    case 'slides':
      return 'Apresentação de slides navegável';
    case 'sheet':
      return 'Planilha editável com exportação CSV/PDF';
    case 'doc':
      return 'Documento estruturado pronto para PDF';
    case 'image':
      return 'Imagem gerada no S.O.K';
    default:
      return `Código ${language || ''} pronto`.trim();
  }
}

function getCreationTypeIcon(type: SokCreationType) {
  switch (type) {
    case 'site':
      return Layout;
    case 'app':
      return AppWindow;
    case 'game3d':
      return Box;
    case 'video':
      return Film;
    case 'music':
      return Music;
    case 'slides':
      return Presentation;
    case 'sheet':
      return Table;
    case 'doc':
      return FileText;
    case 'image':
      return ImageIcon;
    default:
      return Code2;
  }
}

function FormattedText({ text }: { text: string }) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const parts = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed break-words">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline > -1 ? inner.slice(0, firstNewline).trim() : 'código';
          const code = firstNewline > -1 ? inner.slice(firstNewline + 1).trim() : inner.trim();

          return (
            <div
              key={idx}
              className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0B1120] text-slate-100"
            >
              <div className="flex items-center justify-between px-3 py-2 bg-slate-900/90 border-b border-slate-800 text-xs text-slate-400">
                <span className="font-mono">{lang || 'código'}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(code);
                    setCopiedIndex(idx);
                    setTimeout(() => setCopiedIndex(null), 1600);
                  }}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                >
                  {copiedIndex === idx ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 overflow-x-auto text-xs sm:text-[13px] font-mono leading-relaxed">
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        return (
          <div key={idx} className="whitespace-pre-wrap">
            {part}
          </div>
        );
      })}
    </div>
  );
}

const InlineCreationCard: React.FC<{
  creation: SokCreation;
  defaultExpanded?: boolean;
  onOpenArtifact: (c: SokCreation) => void;
  onEditCreation?: (c: SokCreation) => void;
  onPublishCreation?: (c: SokCreation) => void;
  onDeleteCreation?: (id: string) => void;
  onShareWhatsApp?: (title: string, content: string) => void;
  onSaveDrive?: (title: string, content: string, filename: string) => void;
  onContextTarget?: (info: {
    x: number;
    y: number;
    label: string;
    kind: 'creation';
    id: string;
  }) => void;
}> = ({
  creation,
  defaultExpanded = false,
  onOpenArtifact,
  onEditCreation,
  onPublishCreation,
  onDeleteCreation,
  onShareWhatsApp,
  onSaveDrive,
  onContextTarget,
}) => {
  const isHtmlRenderable =
    creation.type !== 'image' && creation.type !== 'code' && Boolean(creation.code);
  const [expanded, setExpanded] = useState(defaultExpanded && isHtmlRenderable);
  const [copied, setCopied] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const TypeIcon = getCreationTypeIcon(creation.type);

  const handleCopy = async () => {
    const content = creation.code || creation.mediaUrl || '';
    if (!content) return;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    if (!creation.code) return;
    const ext = isHtmlRenderable ? 'html' : creation.language || 'txt';
    const blob = new Blob([creation.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${creation.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    if (isHtmlRenderable && iframeRef.current?.contentWindow) {
      try {
        iframeRef.current.contentWindow.focus();
        iframeRef.current.contentWindow.print();
        return;
      } catch {
        // Fallback to opening artifact stage or window print
      }
    }
    onOpenArtifact(creation);
    setTimeout(() => window.print(), 250);
  };

  return (
    <div
      data-sok-creation-id={creation.id}
      data-sok-editable="creation"
      data-sok-name={creation.title}
      onContextMenu={(e) => {
        if (onContextTarget) {
          e.preventDefault();
          onContextTarget({
            x: e.clientX,
            y: e.clientY,
            label: creation.title,
            kind: 'creation',
            id: creation.id,
          });
        }
      }}
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden"
    >
      <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <TypeIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {creation.title}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {getCreationLabel(creation.type, creation.language)}
              {creation.published ? ' · Publicado no Repo' : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          {isHtmlRenderable && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
              title={expanded ? 'Recolher prévia no chat' : 'Ver prévia dentro do chat'}
            >
              {expanded ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{expanded ? 'Ocultar' : 'Prévia'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenArtifact(creation)}
            className="min-h-[36px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Abrir</span>
          </button>
        </div>
      </div>

      {/* Inline Render Inside Chat */}
      {isHtmlRenderable && expanded && creation.code && (
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white">
          <iframe
            ref={iframeRef}
            title={creation.title}
            srcDoc={creation.code}
            sandbox="allow-scripts allow-forms allow-modals"
            className="w-full h-[360px] border-0 bg-white block"
          />
        </div>
      )}

      {/* GitHub Auto-Commit Status Link */}
      {creation.repoCommitUrl && (
        <div className="px-3.5 py-2 border-t border-slate-200 dark:border-slate-800 bg-emerald-500/5 flex items-center justify-between gap-2 text-xs">
          <span className="text-emerald-700 dark:text-emerald-300 truncate">
            Commit real em {creation.repoPath || 'korvil-app/sok'}
          </span>
          <a
            href={creation.repoCommitUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 shrink-0"
          >
            <span>Ver Commit</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {/* Action Bar: Edit, Copy, Download, Print/PDF, Publish, Delete */}
      <div className="px-3.5 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B101B] flex items-center gap-1 flex-wrap text-xs">
        {onEditCreation && (
          <button
            type="button"
            onClick={() => onEditCreation(creation)}
            className="min-h-[32px] px-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Editar</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleCopy}
          className="min-h-[32px] px-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copiado' : 'Copiar'}</span>
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className="min-h-[32px] px-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Baixar</span>
        </button>
        <button
          type="button"
          onClick={handlePrintPdf}
          className="min-h-[32px] px-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Imprimir / PDF</span>
        </button>
        <button
          type="button"
          onClick={() => {
            const payload =
              creation.repoCommitUrl || creation.mediaUrl || creation.code || creation.title;
            if (onShareWhatsApp) {
              onShareWhatsApp(creation.title, payload);
            } else {
              shareToWhatsApp(creation.title, payload);
            }
          }}
          className="min-h-[32px] px-2 rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 inline-flex items-center gap-1 cursor-pointer"
          title="Enviar para o WhatsApp"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>WhatsApp</span>
        </button>
        <button
          type="button"
          onClick={() => {
            const ext = isHtmlRenderable ? 'html' : creation.language || 'txt';
            if (onSaveDrive) {
              onSaveDrive(creation.title, creation.code || '', `${creation.title}.${ext}`);
            } else {
              exportToGoogleDrivePackage(creation.title, creation.code || '', `${creation.title}.${ext}`);
            }
          }}
          className="min-h-[32px] px-2 rounded-lg text-blue-700 dark:text-blue-400 hover:bg-blue-500/10 inline-flex items-center gap-1 cursor-pointer"
          title="Baixar e abrir no Google Drive"
        >
          <FolderUp className="w-3.5 h-3.5" />
          <span>Drive</span>
        </button>
        {onPublishCreation && (
          <button
            type="button"
            onClick={() => onPublishCreation(creation)}
            className="min-h-[32px] px-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{creation.published ? 'Publicado' : 'Publicar'}</span>
          </button>
        )}
        {onDeleteCreation && (
          <button
            type="button"
            onClick={() => onDeleteCreation(creation.id)}
            className="min-h-[32px] px-2 rounded-lg text-slate-500 hover:text-red-500 hover:bg-red-500/10 inline-flex items-center gap-1 cursor-pointer ml-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Excluir</span>
          </button>
        )}
      </div>
    </div>
  );
};

export const MessageFeed: React.FC<MessageFeedProps> = ({
  messages,
  isGenerating,
  onQuickPrompt,
  onOpenArtifact,
  onEditCreation,
  onPublishCreation,
  onDeleteCreation,
  onContextTarget,
  onCloneUrl,
  onSpeak,
  onStopSpeaking,
  isSpeaking,
  creationsMap,
  onShareWhatsApp,
  onSaveDrive,
  onOpenScanner,
}) => {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isGenerating]);

  const handlePrintMessage = (msg: SokMessage) => {
    const win = window.open('', '_blank', 'width=800,height=700');
    if (!win) {
      window.print();
      return;
    }
    const escapedText = msg.text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br/>');
    win.document.write(
      `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><title>S.O.K · K-AI Documento</title><style>body{font-family:system-ui,sans-serif;padding:36px;color:#0f172a;line-height:1.6;max-width:780px;margin:auto}h1{font-size:18px;border-bottom:1px solid #cbd5e1;padding-bottom:8px}footer{margin-top:32px;font-size:12px;color:#64748b}</style></head><body><h1>S.O.K · K-AI (${msg.engine || 'Sistema Operacional Korvil'})</h1><div>${escapedText}</div><footer>Gerado pelo S.O.K · https://korvil-app.github.io/sok/</footer></body></html>`
    );
    win.document.close();
    win.focus();
    win.print();
  };

  if (messages.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-8 flex flex-col items-center justify-center">
        <div className="w-full max-w-3xl space-y-8">
          {/* Welcome Hero */}
          <div className="flex flex-col items-center text-center space-y-4">
            <img
              src="/src/assets/images/kai_avatar_orb_1795740511129.jpg"
              alt="K-AI"
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shadow-sm"
            />
            <div className="space-y-2 max-w-xl">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                Olá, eu sou a K-AI no S.O.K
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                Peça por texto ou diga &ldquo;Kai&rdquo;: crio apps, sites, jogos 3D, músicas, vídeos, slides, planilhas, documentos PDF e navego na web ao vivo dentro do chat.
              </p>
            </div>
          </div>

          {/* Action Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {onOpenScanner && (
              <button
                type="button"
                onClick={onOpenScanner}
                className="text-left p-4 rounded-2xl border border-blue-600/40 bg-blue-600/5 hover:bg-blue-600/10 hover:border-blue-600 transition-colors cursor-pointer group space-y-2"
              >
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                  <ScanLine className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    SCANNER K-AI
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    Câmera, vídeo ou foto: descreve e mostra o que fazer dentro e fora do K-AI.
                  </div>
                </div>
              </button>
            )}
            {STARTER_CARDS.slice(0, onOpenScanner ? 5 : 6).map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => onQuickPrompt(card.prompt, card.mode)}
                  className="text-left p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-600/60 dark:hover:border-blue-500/60 transition-colors cursor-pointer group space-y-2"
                >
                  <div className="w-9 h-9 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {card.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {card.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-3xl mx-auto space-y-6">
        {messages.map((msg, msgIndex) => {
          const isUser = msg.role === 'user';
          const linkedCreation = msg.creationId ? creationsMap[msg.creationId] : undefined;
          const mediaUrl = msg.mediaUrl || linkedCreation?.mediaUrl;
          const inlineCreation: SokCreation | undefined =
            linkedCreation ||
            (msg.code
              ? {
                  id: msg.creationId || msg.id,
                  ownerId: msg.ownerId,
                  conversationId: msg.conversationId,
                  folderId: 'geral',
                  type: msg.creationType || 'code',
                  title: msg.creationTitle || 'Criação S.O.K',
                  prompt: '',
                  code: msg.code,
                  language: msg.codeLanguage,
                  mediaUrl,
                  createdAt: msg.createdAt,
                  updatedAt: msg.createdAt,
                }
              : mediaUrl
              ? {
                  id: msg.creationId || msg.id,
                  ownerId: msg.ownerId,
                  conversationId: msg.conversationId,
                  folderId: 'geral',
                  type: 'image',
                  title: msg.creationTitle || 'Imagem S.O.K',
                  prompt: '',
                  mediaUrl,
                  createdAt: msg.createdAt,
                  updatedAt: msg.createdAt,
                }
              : undefined);

          const isLatestAssistant = msgIndex === messages.length - 1;

          return (
            <article
              key={msg.id}
              className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <img
                  src="/src/assets/images/kai_avatar_orb_1795740511129.jpg"
                  alt="K-AI"
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 mt-0.5"
                />
              )}

              <div
                className={`max-w-[88%] sm:max-w-[84%] space-y-3 ${
                  isUser
                    ? 'rounded-2xl rounded-tr-sm bg-blue-600 text-white px-4 py-3'
                    : 'flex-1 min-w-0 text-slate-900 dark:text-slate-100'
                }`}
              >
                {msg.attachmentName && (
                  <div className="text-xs opacity-80">Anexo: {msg.attachmentName}</div>
                )}

                {isUser ? (
                  <p className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap">
                    {msg.text}
                  </p>
                ) : (
                  <>
                    {/* Clean Metadata + Voice + Print/PDF */}
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="truncate">K-AI · {msg.engine || 'S.O.K'}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handlePrintMessage(msg)}
                          className="inline-flex items-center gap-1 min-h-[32px] px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          title="Imprimir ou salvar esta resposta em PDF"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => (isSpeaking ? onStopSpeaking() : onSpeak(msg.text))}
                          className="inline-flex items-center gap-1.5 min-h-[32px] px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          title={isSpeaking ? 'Parar leitura' : 'Ouvir resposta em voz'}
                        >
                          {isSpeaking ? (
                            <>
                              <Square className="w-3.5 h-3.5 text-blue-600" />
                              <span>Parar voz</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>Ouvir</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* KORVIL Ecosystem Execution Card */}
                    {msg.korvilAction && (
                      <div className="rounded-xl border border-blue-500/30 bg-blue-600/5 px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              Ecossistema KORVIL · {msg.korvilAction.app.toUpperCase()}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {msg.korvilAction.status}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <FormattedText text={msg.text} />

                    {/* S.O.K Inline Web Browser Card */}
                    {msg.browsePage && (
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Compass className="w-4 h-4 text-blue-600 shrink-0" />
                            <a
                              href={msg.browsePage.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-mono text-blue-600 dark:text-blue-400 hover:underline truncate"
                            >
                              {msg.browsePage.url}
                            </a>
                          </div>
                          {onCloneUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                onCloneUrl(msg.browsePage!.url, msg.browsePage!.title)
                              }
                              className="min-h-[30px] px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shrink-0 cursor-pointer"
                            >
                              Clonar / Importar
                            </button>
                          )}
                        </div>
                        <div className="p-4 space-y-2.5">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {msg.browsePage.title}
                          </h4>
                          {msg.browsePage.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {msg.browsePage.description}
                            </p>
                          )}
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-5">
                            {msg.browsePage.excerpt}
                          </p>
                          {msg.browsePage.links.length > 0 && (
                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
                              {msg.browsePage.links.slice(0, 6).map((lnk, idx) => (
                                <a
                                  key={idx}
                                  href={lnk.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 max-w-[200px] truncate"
                                >
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{lnk.text}</span>
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Inline Rendered Image */}
                    {mediaUrl && (
                      <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] max-w-md">
                        <img
                          src={mediaUrl}
                          alt={msg.creationTitle || 'Imagem gerada pela K-AI'}
                          referrerPolicy="no-referrer"
                          className="w-full h-auto object-cover"
                        />
                        <div className="p-3 flex items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800">
                          <span className="text-xs font-medium truncate text-slate-700 dark:text-slate-300">
                            {msg.creationTitle || 'Imagem S.O.K'}
                          </span>
                          {inlineCreation && (
                            <button
                              type="button"
                              onClick={() => onOpenArtifact(inlineCreation)}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer shrink-0"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Ampliar</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Inline Rendered Creation Card (with Live Preview + Actions inside chat) */}
                    {inlineCreation && inlineCreation.code && (
                      <InlineCreationCard
                        creation={inlineCreation}
                        defaultExpanded={isLatestAssistant}
                        onOpenArtifact={onOpenArtifact}
                        onEditCreation={onEditCreation}
                        onPublishCreation={onPublishCreation}
                        onDeleteCreation={onDeleteCreation}
                        onShareWhatsApp={onShareWhatsApp}
                        onSaveDrive={onSaveDrive}
                        onContextTarget={onContextTarget}
                      />
                    )}

                    {/* Google Search Grounding Citations */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-1.5">
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Fontes pesquisadas na web
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                          {msg.sources.map((src, i) => (
                            <a
                              key={i}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline max-w-[260px] truncate"
                            >
                              <Globe className="w-3 h-3 shrink-0" />
                              <span className="truncate">{src.title}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}

        {isGenerating && (
          <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400 py-2">
            <img
              src="/src/assets/images/kai_avatar_orb_1795740511129.jpg"
              alt="K-AI"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <span>K-AI pensando e executando no S.O.K...</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
};
