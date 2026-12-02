import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Volume2, VolumeX, X } from 'lucide-react';

interface TutorialOverlayProps {
  open: boolean;
  onClose: () => void;
  onSpeak: (text: string) => void;
  onStopSpeaking: () => void;
}

const TUTORIAL_STEPS = [
  {
    title: 'Bem-vindo ao S.O.K e à K-AI',
    narration:
      'Olá! Eu sou a K-AI, sua assistente inteligente dentro do Sistema Operacional Korvil, o S.O.K. Você não precisa de login para começar.',
    description:
      'O S.O.K une todos os modelos gratuitos em um único cérebro que pensa, decide e executa projetos completos na sua frente, dentro do chat.',
  },
  {
    title: 'Modos de Criação e Navegador na Barra Inferior',
    narration:
      'Peça naturalmente, como Kai cria um app de loja, ou escolha Pesquisar, Navegar em sites, Site, App, Jogo 3D, Imagem, Vídeo, Música, Slides, Planilha ou Documento PDF.',
    description:
      'Cada criação abre renderizada ao vivo com botões para Editar, Copiar, Baixar, Imprimir em PDF ou Publicar.',
  },
  {
    title: 'Voz "Kai" e Gestos de Mão (GCM)',
    narration:
      'Ative o botão Kai para comandos por voz, ou diga ativa o GCM para controlar tudo com gestos da mão pela câmera frontal oculta: feche e abra uma vez para clicar, duas vezes para editar o nome, segure fechado para arrastar e gire a palma aberta para abrir o menu do botão direito.',
    description:
      'Diga "Kai" (3 bips, 4s silêncio, 3s execução) ou "ativa o gcm" para controlar sem tocar na tela. Se negar câmera ou voz, tudo continua normal.',
  },
  {
    title: 'Pastas, Cofre do Criador, Auto-Commit e App Instalável',
    narration:
      'Na aba S.O.K Sistema você protege suas chaves, tokens e secrets no Cofre do Criador sem mostrar na tela e publica direto no GitHub com SOK_REPO_TOKEN. Também pode instalar o S.O.K como aplicativo real.',
    description:
      'Toque em Instalar App no topo para adicionar o S.O.K na sua tela inicial e publique criações direto em korvil-app/sok.',
  },
  {
    title: 'Modo Autônomo Total, Desfazer, Exportação e Offline',
    narration:
      'Diga Kai, cuida de tudo hoje para rodar auto-teste, auto-organização, auto-backup e lembretes com notificação no final. Você também pode desfazer ações, enviar para WhatsApp, Drive, GitHub, gerar PDF e usar o básico sem internet.',
    description:
      'Diga "Kai, cuida de tudo hoje" para o S.O.K trabalhar em segundo plano, use Desfazer no menu lateral, exporte para WhatsApp, Drive ou PDF e sincronize celular e computador.',
  },
];

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  open,
  onClose,
  onSpeak,
  onStopSpeaking,
}) => {
  const [step, setStep] = useState(0);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (!muted) {
      onSpeak(TUTORIAL_STEPS[step].narration);
    }
    return () => {
      onStopSpeaking();
    };
  }, [open, step, muted, onSpeak, onStopSpeaking]);

  if (!open) return null;

  const current = TUTORIAL_STEPS[step];
  const isLast = step === TUTORIAL_STEPS.length - 1;

  const handleClose = () => {
    onStopSpeaking();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sok-tutorial-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Guia de Voz · Passo {step + 1} de {TUTORIAL_STEPS.length}
            </div>
            <h2
              id="sok-tutorial-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              {current.title}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!muted) onStopSpeaking();
                setMuted((m) => !m);
              }}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title={muted ? 'Ativar narração por voz' : 'Silenciar narração'}
              aria-label="Alternar narração"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-blue-600" />}
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Fechar tutorial"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          {current.description}
        </p>

        {/* Progress indicators */}
        <div className="flex items-center gap-1.5">
          {TUTORIAL_STEPS.map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                idx <= step ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
          >
            Pular tutorial
          </button>

          <div className="flex items-center gap-2">
            {!muted && (
              <button
                type="button"
                onClick={() => onSpeak(current.narration)}
                className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Repetir voz
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  handleClose();
                } else {
                  setStep((s) => s + 1);
                }
              }}
              className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <span>{isLast ? 'Começar agora' : 'Próximo'}</span>
              {isLast ? <Check className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
