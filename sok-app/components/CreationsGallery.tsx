import React, { useState } from 'react';
import {
  AppWindow,
  Box,
  Code2,
  FileText,
  Film,
  Image as ImageIcon,
  Layout,
  Music,
  Play,
  Presentation,
  Search,
  Table,
  Trash2,
} from 'lucide-react';
import type { SokCreation, SokCreationType, SokFolder } from '../../sok/types';

interface CreationsGalleryProps {
  creations: SokCreation[];
  folders: SokFolder[];
  onOpenCreation: (creation: SokCreation) => void;
  onDeleteCreation?: (creationId: string) => void;
  onContextTarget?: (info: {
    x: number;
    y: number;
    label: string;
    kind: 'creation';
    id: string;
  }) => void;
}

const FILTER_OPTIONS: Array<{ id: 'all' | SokCreationType; label: string }> = [
  { id: 'all', label: 'Tudo' },
  { id: 'site', label: 'Sites' },
  { id: 'app', label: 'Apps' },
  { id: 'game3d', label: '3D' },
  { id: 'image', label: 'Imagens' },
  { id: 'video', label: 'Vídeos' },
  { id: 'music', label: 'Músicas' },
  { id: 'slides', label: 'Slides' },
  { id: 'sheet', label: 'Planilhas' },
  { id: 'doc', label: 'Docs/PDF' },
  { id: 'code', label: 'Códigos' },
];

export const CreationsGallery: React.FC<CreationsGalleryProps> = ({
  creations,
  folders,
  onOpenCreation,
  onDeleteCreation,
  onContextTarget,
}) => {
  const [filter, setFilter] = useState<'all' | SokCreationType>('all');
  const [query, setQuery] = useState('');

  const filtered = creations.filter((item) => {
    const matchesType = filter === 'all' || item.type === filter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q || item.title.toLowerCase().includes(q) || item.prompt.toLowerCase().includes(q);
    return matchesType && matchesQuery;
  });

  const getIcon = (type: SokCreationType) => {
    switch (type) {
      case 'site':
        return Layout;
      case 'app':
        return AppWindow;
      case 'game3d':
        return Box;
      case 'image':
        return ImageIcon;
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
      default:
        return Code2;
    }
  };

  const folderNameById = (folderId: string) =>
    folders.find((f) => f.id === folderId)?.name || 'Geral';

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Galeria de Criações S.O.K
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Sites, aplicativos, jogos 3D, imagens, vídeos, músicas, slides, planilhas e PDFs prontos para abrir ao vivo.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar criações..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/40"
            />
          </div>
        </div>

        {/* Interactive Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                filter === opt.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Nenhuma criação encontrada ainda.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Peça na aba Conversa para a K-AI criar um app, site, 3D, música, vídeo, slides, planilha ou documento.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((item) => {
              const Icon = getIcon(item.type);
              return (
                <div
                  key={item.id}
                  data-sok-creation-id={item.id}
                  data-sok-editable="creation"
                  data-sok-name={item.title}
                  onContextMenu={(e) => {
                    if (onContextTarget) {
                      e.preventDefault();
                      onContextTarget({
                        x: e.clientX,
                        y: e.clientY,
                        label: item.title,
                        kind: 'creation',
                        id: item.id,
                      });
                    }
                  }}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden flex flex-col justify-between"
                >
                  {item.type === 'image' && item.mediaUrl ? (
                    <img
                      src={item.mediaUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-video object-cover bg-slate-100 dark:bg-slate-900"
                    />
                  ) : (
                    <div className="h-28 bg-slate-100 dark:bg-[#0B1120] p-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
                      <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-mono text-slate-400">
                        {item.language || item.type}
                      </span>
                    </div>
                  )}

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {item.type.toUpperCase()} · {folderNameById(item.folderId)}
                        {item.published ? ' · Publicado' : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenCreation(item)}
                        className="flex-1 min-h-[40px] rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-blue-600 dark:hover:bg-blue-600 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Abrir na Tela</span>
                      </button>
                      {onDeleteCreation && (
                        <button
                          type="button"
                          onClick={() => onDeleteCreation(item.id)}
                          className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-400 hover:text-red-500 cursor-pointer"
                          title="Excluir criação"
                          aria-label={`Excluir ${item.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
