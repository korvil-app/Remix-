import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FolderKanban,
  Layers,
  MessageSquare,
} from 'lucide-react';
import type {
  SokAgentTask,
  SokAutomationStatus,
  SokConversation,
  SokCreation,
  SokMemoryItem,
  SokMessage,
  SokMode,
  SokReminder,
} from '../../sok/types';

interface SokDashboardViewProps {
  theme: 'light' | 'dark';
  tasks: SokAgentTask[];
  conversations: SokConversation[];
  messagesByConv: Record<string, SokMessage[]>;
  creations: SokCreation[];
  reminders: SokReminder[];
  memoryItems: SokMemoryItem[];
  automationStatus: SokAutomationStatus | null;
  onGoToChat: () => void;
  onGoToCreations: () => void;
}

type PeriodFilter = '7d' | '30d' | 'all';
type TimelineChartStyle = 'bars' | 'area';
type TaskStatusFilter = 'all' | SokAgentTask['status'];

const MODE_LABELS: Record<SokMode, string> = {
  auto: 'Chat / Auto',
  search: 'Pesquisa Web',
  browse: 'Navegador',
  image: 'Imagens',
  video: 'Vídeos',
  music: 'Músicas',
  code: 'Código',
  site: 'Sites',
  app: 'Apps',
  game3d: '3D / Jogos',
  slides: 'Slides',
  sheet: 'Planilhas',
  doc: 'Documentos',
};

const CREATION_TYPE_LABELS: Record<SokCreation['type'], string> = {
  site: 'Sites',
  app: 'Apps',
  code: 'Código',
  game3d: '3D',
  image: 'Imagens',
  video: 'Vídeos',
  music: 'Músicas',
  slides: 'Slides',
  sheet: 'Planilhas',
  doc: 'Docs',
};

const STATUS_META: Record<
  SokAgentTask['status'],
  { label: string; color: string; textClass: string }
> = {
  completed: {
    label: 'Concluída',
    color: '#16A34A',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
  running: {
    label: 'Em execução',
    color: '#2563EB',
    textClass: 'text-blue-600 dark:text-blue-400',
  },
  paused: {
    label: 'Pausada',
    color: '#D97706',
    textClass: 'text-amber-600 dark:text-amber-400',
  },
  error: {
    label: 'Com erro',
    color: '#DC2626',
    textClass: 'text-red-600 dark:text-red-400',
  },
};

const ENGINE_COLORS = [
  '#2563EB',
  '#16A34A',
  '#0EA5E9',
  '#8B5CF6',
  '#D97706',
  '#64748B',
];

function startOfDayTs(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function formatDayShort(ts: number): string {
  return new Date(ts).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  });
}

function normalizeEngineLabel(engine?: string): string {
  const raw = (engine || '').trim();
  if (!raw) return 'S.O.K Núcleo';
  const low = raw.toLowerCase();
  if (low.includes('pollinations')) return 'Pollinations';
  if (low.includes('gemini')) return 'Gemini';
  if (low.includes('groq')) return 'Groq';
  if (low.includes('kimi')) return 'Kimi';
  if (low.includes('chatgpt') || low.includes('openai')) return 'ChatGPT';
  if (low.includes('meta')) return 'Meta AI';
  if (low.includes('autônomo') || low.includes('auto-agenda')) return 'S.O.K Autônomo';
  if (low.includes('gcm')) return 'GCM Gestos';
  return raw.split('·')[0].trim().slice(0, 22) || 'S.O.K Núcleo';
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
}

const ChartTooltip: React.FC<{
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
}> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2 shadow-lg text-xs">
      {label && (
        <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1 tabular-nums">
          {label}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name || idx}`} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color || '#2563EB' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
              {entry.value ?? 0}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SokDashboardView: React.FC<SokDashboardViewProps> = ({
  theme,
  tasks,
  conversations,
  messagesByConv,
  creations,
  reminders,
  memoryItems,
  automationStatus,
  onGoToChat,
  onGoToCreations,
}) => {
  const [period, setPeriod] = useState<PeriodFilter>('7d');
  const [timelineStyle, setTimelineStyle] = useState<TimelineChartStyle>('bars');
  const [taskStatusFilter, setTaskStatusFilter] = useState<TaskStatusFilter>('all');

  const isDark = theme === 'dark';
  const axisTickColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';

  const now = Date.now();
  const cutoffTs = useMemo(() => {
    if (period === '7d') return now - 7 * 24 * 60 * 60 * 1000;
    if (period === '30d') return now - 30 * 24 * 60 * 60 * 1000;
    return 0;
  }, [now, period]);

  const allMessages = useMemo(
    () => Object.values(messagesByConv).flat(),
    [messagesByConv]
  );

  const filteredTasks = useMemo(
    () =>
      tasks.filter((t) =>
        cutoffTs === 0 ? true : (t.updatedAt || t.createdAt) >= cutoffTs
      ),
    [cutoffTs, tasks]
  );

  const filteredMessages = useMemo(
    () =>
      allMessages.filter((m) =>
        cutoffTs === 0 ? true : m.createdAt >= cutoffTs
      ),
    [allMessages, cutoffTs]
  );

  const filteredCreations = useMemo(
    () =>
      creations.filter((c) =>
        cutoffTs === 0 ? true : c.createdAt >= cutoffTs
      ),
    [creations, cutoffTs]
  );

  const filteredConversations = useMemo(
    () =>
      conversations.filter((c) =>
        cutoffTs === 0 ? true : (c.updatedAt || c.createdAt) >= cutoffTs
      ),
    [conversations, cutoffTs]
  );

  const completedTasksCount = useMemo(
    () => filteredTasks.filter((t) => t.status === 'completed').length,
    [filteredTasks]
  );

  const completedRemindersCount = useMemo(
    () => reminders.filter((r) => r.completed).length,
    [reminders]
  );

  const completionRate = useMemo(() => {
    if (filteredTasks.length === 0) return 0;
    return Math.round((completedTasksCount / filteredTasks.length) * 100);
  }, [completedTasksCount, filteredTasks.length]);

  const publishedCreationsCount = useMemo(
    () => filteredCreations.filter((c) => Boolean(c.published)).length,
    [filteredCreations]
  );

  // Daily Timeline Data (real timestamps across days)
  const timelineData = useMemo(() => {
    const numDays = period === '7d' ? 7 : period === '30d' ? 14 : 14;
    const todayStart = startOfDayTs(now);
    const dayBuckets = new Map<
      number,
      {
        dayTs: number;
        label: string;
        tarefasConcluidas: number;
        criacoes: number;
        mensagens: number;
      }
    >();

    for (let i = numDays - 1; i >= 0; i--) {
      const dayTs = todayStart - i * 24 * 60 * 60 * 1000;
      dayBuckets.set(dayTs, {
        dayTs,
        label: formatDayShort(dayTs),
        tarefasConcluidas: 0,
        criacoes: 0,
        mensagens: 0,
      });
    }

    for (const task of filteredTasks) {
      if (task.status !== 'completed') continue;
      const d = startOfDayTs(task.updatedAt || task.createdAt);
      const bucket = dayBuckets.get(d);
      if (bucket) bucket.tarefasConcluidas += 1;
    }

    for (const creation of filteredCreations) {
      const d = startOfDayTs(creation.createdAt);
      const bucket = dayBuckets.get(d);
      if (bucket) bucket.criacoes += 1;
    }

    for (const msg of filteredMessages) {
      const d = startOfDayTs(msg.createdAt);
      const bucket = dayBuckets.get(d);
      if (bucket) bucket.mensagens += 1;
    }

    return Array.from(dayBuckets.values());
  }, [filteredCreations, filteredMessages, filteredTasks, now, period]);

  // Task Status Distribution (Donut Chart)
  const taskStatusData = useMemo(() => {
    const counts: Record<SokAgentTask['status'], number> = {
      completed: 0,
      running: 0,
      paused: 0,
      error: 0,
    };
    for (const t of filteredTasks) {
      counts[t.status] = (counts[t.status] || 0) + 1;
    }
    return (Object.keys(STATUS_META) as SokAgentTask['status'][])
      .map((status) => ({
        status,
        name: STATUS_META[status].label,
        value: counts[status],
        color: STATUS_META[status].color,
      }))
      .filter((item) => item.value > 0);
  }, [filteredTasks]);

  // S.O.K Mode Usage (Horizontal Bar Chart)
  const modeUsageData = useMemo(() => {
    const counts = new Map<string, number>();

    for (const msg of filteredMessages) {
      if (msg.role !== 'user') continue;
      const label = MODE_LABELS[msg.mode] || 'Chat / Auto';
      counts.set(label, (counts.get(label) || 0) + 1);
    }

    for (const t of filteredTasks) {
      if (filteredMessages.length === 0) {
        const label = MODE_LABELS[t.mode] || 'Chat / Auto';
        counts.set(label, (counts.get(label) || 0) + 1);
      }
    }

    for (const c of filteredCreations) {
      const label = CREATION_TYPE_LABELS[c.type] || 'Código';
      counts.set(label, (counts.get(label) || 0) + 1);
    }

    return Array.from(counts.entries())
      .map(([modo, total]) => ({ modo, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [filteredCreations, filteredMessages, filteredTasks]);

  // AI Engines Usage (Bar Chart)
  const engineUsageData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const msg of filteredMessages) {
      if (msg.role !== 'assistant') continue;
      const name = normalizeEngineLabel(msg.engine);
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([motor, respostas], index) => ({
        motor,
        respostas,
        color: ENGINE_COLORS[index % ENGINE_COLORS.length],
      }))
      .sort((a, b) => b.respostas - a.respostas)
      .slice(0, 6);
  }, [filteredMessages]);

  const displayedTasks = useMemo(() => {
    const list =
      taskStatusFilter === 'all'
        ? filteredTasks
        : filteredTasks.filter((t) => t.status === taskStatusFilter);
    return list.slice(0, 15);
  }, [filteredTasks, taskStatusFilter]);

  const hasAnyUsage =
    filteredTasks.length > 0 ||
    filteredMessages.length > 0 ||
    filteredCreations.length > 0;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header + Period Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Dashboard do S.O.K
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Uso real dos modelos, criações geradas e contagem de tarefas concluídas na K-AI.
            </p>
          </div>

          <div
            role="group"
            aria-label="Período de análise"
            className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-1 self-start sm:self-auto"
          >
            {([
              { id: '7d', label: '7 dias' },
              { id: '30d', label: '30 dias' },
              { id: 'all', label: 'Tudo' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  period === item.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* KPI Summary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Tarefas Concluídas</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {completedTasksCount}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {filteredTasks.length > 0
                ? `${completionRate}% de ${filteredTasks.length} tarefa(s) executada(s)`
                : 'Nenhuma tarefa executada ainda'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Interações no S.O.K</span>
              <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {filteredMessages.length}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {filteredConversations.length} conversa(s) ativa(s) no período
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Criações Geradas</span>
              <Layers className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {filteredCreations.length}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{publishedCreationsCount} publicada(s) no GitHub</span>
              {creations.length > 0 && (
                <button
                  type="button"
                  onClick={onGoToCreations}
                  className="text-blue-600 dark:text-blue-400 hover:underline font-medium cursor-pointer"
                >
                  Ver galeria
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Agenda & Memória</span>
              <Cpu className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {completedRemindersCount}/{reminders.length}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {memoryItems.length} aprendizado(s) · {automationStatus?.backupsCount ?? 0} backup(s)
            </div>
          </div>
        </div>

        {!hasAnyUsage ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center">
            <FolderKanban className="w-10 h-10 mx-auto text-slate-400 dark:text-slate-500 mb-3" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Nenhum uso registrado neste período
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Converse com a K-AI, crie um site, imagem, aplicativo ou rode uma rotina autônoma para acompanhar gráficos em tempo real aqui.
            </p>
            <button
              type="button"
              onClick={onGoToChat}
              className="mt-4 min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Iniciar primeira tarefa no Chat</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            {/* Row 1: Daily Usage & Completed Tasks + Task Status Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      Tarefas Concluídas e Atividade Diária no S.O.K
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Contagem diária de tarefas finalizadas, criações e mensagens processadas
                    </p>
                  </div>
                  <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setTimelineStyle('bars')}
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                        timelineStyle === 'bars'
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Barras
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineStyle('area')}
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                        timelineStyle === 'area'
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Área
                    </button>
                  </div>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {timelineStyle === 'bars' ? (
                      <BarChart
                        data={timelineData}
                        margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fill: axisTickColor, fontSize: 11 }}
                          axisLine={{ stroke: gridColor }}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fill: axisTickColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<ChartTooltip />} />
                        <Bar
                          dataKey="tarefasConcluidas"
                          name="Tarefas concluídas"
                          fill="#16A34A"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={24}
                        />
                        <Bar
                          dataKey="criacoes"
                          name="Criações"
                          fill="#2563EB"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={24}
                        />
                        <Bar
                          dataKey="mensagens"
                          name="Mensagens"
                          fill="#64748B"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={24}
                        />
                      </BarChart>
                    ) : (
                      <AreaChart
                        data={timelineData}
                        margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fill: axisTickColor, fontSize: 11 }}
                          axisLine={{ stroke: gridColor }}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fill: axisTickColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<ChartTooltip />} />
                        <Area
                          type="monotone"
                          dataKey="mensagens"
                          name="Mensagens"
                          stroke="#64748B"
                          fill="#64748B"
                          fillOpacity={0.14}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="tarefasConcluidas"
                          name="Tarefas concluídas"
                          stroke="#16A34A"
                          fill="#16A34A"
                          fillOpacity={0.22}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="criacoes"
                          name="Criações"
                          stroke="#2563EB"
                          fill="#2563EB"
                          fillOpacity={0.2}
                          strokeWidth={2}
                        />
                      </AreaChart>
                    )}
                  </ResponsiveContainer>
                </div>

                {/* Compact Legend */}
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                    Tarefas concluídas
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" />
                    Criações geradas
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-slate-500" />
                    Mensagens no chat
                  </span>
                </div>
              </div>

              {/* Task Status PieChart */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5 flex flex-col">
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Status das Tarefas
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Distribuição por estado de execução
                  </p>
                </div>

                {taskStatusData.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                      Nenhuma tarefa registrada ainda.
                    </p>
                    <button
                      type="button"
                      onClick={onGoToChat}
                      className="min-h-[36px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium cursor-pointer"
                    >
                      Executar tarefa
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="h-52 w-full mt-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={taskStatusData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={48}
                            outerRadius={76}
                            paddingAngle={2}
                          >
                            {taskStatusData.map((entry) => (
                              <Cell key={entry.status} fill={entry.color} stroke="none" />
                            ))}
                          </Pie>
                          <Tooltip content={<ChartTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                      {taskStatusData.map((entry) => (
                        <div
                          key={entry.status}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: entry.color }}
                            />
                            {entry.name}
                          </span>
                          <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                            {entry.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Row 2: Mode Usage + Engines Used */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Uso do S.O.K por Modo
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Solicitações e artefatos agrupados por especialidade
                </p>

                {modeUsageData.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                    Envie um comando no chat para preencher os modos utilizados.
                  </div>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={modeUsageData}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          tick={{ fill: axisTickColor, fontSize: 11 }}
                          axisLine={{ stroke: gridColor }}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="modo"
                          width={102}
                          tick={{ fill: axisTickColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<ChartTooltip />} />
                        <Bar
                          dataKey="total"
                          name="Ocorrências"
                          fill="#2563EB"
                          radius={[0, 4, 4, 0]}
                          maxBarSize={20}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Motores de IA Acionados pelo S.O.K
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Respostas registradas por motor na fusão do K-AI
                </p>

                {engineUsageData.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                    As respostas do K-AI registrarão os motores utilizados aqui.
                  </div>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={engineUsageData}
                        margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                        <XAxis
                          dataKey="motor"
                          tick={{ fill: axisTickColor, fontSize: 11 }}
                          axisLine={{ stroke: gridColor }}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fill: axisTickColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<ChartTooltip />} />
                        <Bar
                          dataKey="respostas"
                          name="Respostas"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={36}
                        >
                          {engineUsageData.map((entry) => (
                            <Cell key={entry.motor} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            {/* Row 3: Recent Tasks High-Density Table */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Histórico de Tarefas do S.O.K
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {completedTasksCount} concluída(s) · {filteredTasks.length} total no filtro
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {([
                    { id: 'all', label: 'Todas' },
                    { id: 'completed', label: 'Concluídas' },
                    { id: 'running', label: 'Em execução' },
                    { id: 'paused', label: 'Pausadas' },
                    { id: 'error', label: 'Com erro' },
                  ] as const).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTaskStatusFilter(item.id)}
                      className={`min-h-[30px] px-2.5 rounded-lg border transition-colors cursor-pointer ${
                        taskStatusFilter === item.id
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {displayedTasks.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Nenhuma tarefa encontrada para este filtro.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 px-4 font-medium">Tarefa / Comando</th>
                        <th className="py-2.5 px-4 font-medium">Modo</th>
                        <th className="py-2.5 px-4 font-medium">Status</th>
                        <th className="py-2.5 px-4 font-medium text-right">Progresso</th>
                        <th className="py-2.5 px-4 font-medium text-right">Atualizado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {displayedTasks.map((task) => {
                        const meta = STATUS_META[task.status];
                        return (
                          <tr
                            key={task.id}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-2.5 px-4 max-w-xs sm:max-w-md">
                              <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {task.prompt}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {task.stage}
                              </div>
                            </td>
                            <td className="py-2.5 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                              {MODE_LABELS[task.mode] || task.mode}
                            </td>
                            <td className={`py-2.5 px-4 whitespace-nowrap font-medium ${meta.textClass}`}>
                              {meta.label}
                            </td>
                            <td className="py-2.5 px-4 whitespace-nowrap text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {task.progress}%
                            </td>
                            <td className="py-2.5 px-4 whitespace-nowrap text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {new Date(task.updatedAt || task.createdAt).toLocaleString('pt-BR', {
                                day: '2-digit',
                                month: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
