import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Sparkles,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import { buildPayPalCheckoutHtmlSnippet, buildPayPalMeUrl } from '../../sok/connectors';
import type { SokKaiVoiceProfile, SokPayPalConfig } from '../../sok/types';

interface KaiCustomizationModalProps {
  open: boolean;
  initialTab?: 'voice' | 'identity' | 'paypal';
  onClose: () => void;
  voiceProfile: SokKaiVoiceProfile;
  paypalConfig: SokPayPalConfig;
  availableVoices: SpeechSynthesisVoice[];
  onSaveVoiceProfile: (next: SokKaiVoiceProfile) => void;
  onSavePayPalConfig: (next: SokPayPalConfig) => void;
  onTestKaiGreeting: () => void;
  onSendPayPalToChat: (checkoutHtml: string, summaryPrompt: string) => void;
  onSearchInstallMaleVoice?: () => Promise<void> | void;
  installingMaleVoice?: boolean;
}

export const KaiCustomizationModal: React.FC<KaiCustomizationModalProps> = ({
  open,
  initialTab = 'voice',
  onClose,
  voiceProfile,
  paypalConfig,
  availableVoices,
  onSaveVoiceProfile,
  onSavePayPalConfig,
  onTestKaiGreeting,
  onSendPayPalToChat,
  onSearchInstallMaleVoice,
  installingMaleVoice = false,
}) => {
  const [activeTab, setActiveTab] = useState<'voice' | 'identity' | 'paypal'>(initialTab);
  const [newNameInput, setNewNameInput] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const previewPayUrl = useMemo(
    () =>
      buildPayPalMeUrl({
        handle: paypalConfig.paypalMeHandle,
        amount: paypalConfig.defaultAmount,
        currency: paypalConfig.currency,
      }),
    [paypalConfig.paypalMeHandle, paypalConfig.defaultAmount, paypalConfig.currency]
  );

  if (!open) return null;

  const handleAddRecognizedName = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newNameInput.trim();
    if (!clean) return;
    if (voiceProfile.recognizedNames.some((n) => n.toLowerCase() === clean.toLowerCase())) {
      setNewNameInput('');
      return;
    }
    onSaveVoiceProfile({
      ...voiceProfile,
      recognizedNames: [...voiceProfile.recognizedNames, clean],
    });
    setNewNameInput('');
  };

  const handleRemoveRecognizedName = (name: string) => {
    onSaveVoiceProfile({
      ...voiceProfile,
      recognizedNames: voiceProfile.recognizedNames.filter((n) => n !== name),
    });
  };

  const handleCopyPayUrl = async () => {
    if (!previewPayUrl) return;
    try {
      await navigator.clipboard.writeText(previewPayUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDeployPayPalToChat = () => {
    const html = buildPayPalCheckoutHtmlSnippet({
      handle: paypalConfig.paypalMeHandle || 'SuaContaPayPal',
      clientId: paypalConfig.clientId,
      itemTitle: paypalConfig.defaultItemTitle,
      amount: paypalConfig.defaultAmount,
      currency: paypalConfig.currency,
    });
    const prompt = `Crie e integre no ciclo S.O.K um módulo de pagamento PayPal real para "${paypalConfig.defaultItemTitle}" (${paypalConfig.currency} ${paypalConfig.defaultAmount})${
      paypalConfig.paypalMeHandle ? ` usando PayPal.me/@${paypalConfig.paypalMeHandle.replace(/^@/, '')}` : ''
    }.`;
    onSendPayPalToChat(html, prompt);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[88vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Personalizar Kai · Voz, Nomes &amp; PayPal
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Ativação exclusiva por &ldquo;Kai&rdquo; (3 bipes) · personalização em tempo real
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            aria-label="Fechar configurações"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
          {[
            { id: 'voice' as const, label: 'Voz do Kai', icon: Volume2 },
            { id: 'identity' as const, label: 'Nomes & Identidade', icon: UserCheck },
            { id: 'paypal' as const, label: 'Integração PayPal', icon: CreditCard },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {activeTab === 'voice' && (
            <div className="space-y-4">
              {/* Masculine Voice Switch & Autonomous Web Install */}
              <div className="p-3.5 rounded-xl border border-blue-500/30 bg-blue-500/5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      Gênero &amp; Motor Neural de Voz do Kai
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {voiceProfile.installedMaleVoicePackage
                        ? `Instalada: ${voiceProfile.installedMaleVoicePackage.label}`
                        : 'Use voz masculina firme (Orus/Charon) em todo o chat e voz ao vivo.'}
                    </p>
                  </div>
                  {onSearchInstallMaleVoice && (
                    <button
                      type="button"
                      disabled={installingMaleVoice}
                      onClick={() => void onSearchInstallMaleVoice()}
                      className="min-h-[34px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {installingMaleVoice ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {installingMaleVoice
                          ? 'Buscando na Web...'
                          : 'Buscar na Internet & Instalar Voz Masculina'}
                      </span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">
                      Perfil de Voz
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onSaveVoiceProfile({
                            ...voiceProfile,
                            voiceGender: 'male',
                            ttsVoiceName:
                              voiceProfile.ttsVoiceName && voiceProfile.ttsVoiceName !== 'Kore'
                                ? voiceProfile.ttsVoiceName
                                : 'Orus',
                            voiceName: '',
                            voicePitch: Math.min(voiceProfile.voicePitch || 0.86, 0.92),
                          })
                        }
                        className={`min-h-[34px] px-2.5 rounded-lg border font-semibold cursor-pointer ${
                          (voiceProfile.voiceGender || 'male') === 'male'
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090D16] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Masculina (Padrão)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveVoiceProfile({
                            ...voiceProfile,
                            voiceGender: 'female',
                            ttsVoiceName: 'Kore',
                            voiceName: '',
                            voicePitch: 1.0,
                          })
                        }
                        className={`min-h-[34px] px-2.5 rounded-lg border font-semibold cursor-pointer ${
                          voiceProfile.voiceGender === 'female'
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090D16] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Feminina
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">
                      Voz Neural S.O.K (Chat &amp; Ao Vivo)
                    </label>
                    <select
                      value={voiceProfile.ttsVoiceName || 'Orus'}
                      onChange={(e) => {
                        const val = e.target.value;
                        onSaveVoiceProfile({
                          ...voiceProfile,
                          ttsVoiceName: val,
                          voiceGender: val === 'Kore' ? 'female' : 'male',
                        });
                      }}
                      className="w-full min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090D16] text-slate-900 dark:text-slate-100"
                    >
                      <option value="Orus">Orus · Masculina Firme (Padrão S.O.K)</option>
                      <option value="Charon">Charon · Masculina Grave</option>
                      <option value="Fenrir">Fenrir · Masculina Forte</option>
                      <option value="Puck">Puck · Masculina Ágil</option>
                      <option value="Kore">Kore · Feminina</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  Voz local do navegador (opcional — deixe automático para usar a voz neural acima)
                </label>
                <select
                  value={voiceProfile.voiceName}
                  onChange={(e) =>
                    onSaveVoiceProfile({ ...voiceProfile, voiceName: e.target.value })
                  }
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100"
                >
                  <option value="">Automático (Voz Neural Masculina S.O.K / PT-BR Masculina)</option>
                  {availableVoices.map((v) => (
                    <option key={`${v.name}_${v.lang}`} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-800 dark:text-slate-200">
                      Velocidade da Fala
                    </label>
                    <span className="font-mono tabular-nums text-blue-600 dark:text-blue-400">
                      {voiceProfile.voiceRate.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.75"
                    max="1.4"
                    step="0.05"
                    value={voiceProfile.voiceRate}
                    onChange={(e) =>
                      onSaveVoiceProfile({
                        ...voiceProfile,
                        voiceRate: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-800 dark:text-slate-200">
                      Tom / Timbre (Pitch)
                    </label>
                    <span className="font-mono tabular-nums text-blue-600 dark:text-blue-400">
                      {voiceProfile.voicePitch.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.75"
                    max="1.35"
                    step="0.05"
                    value={voiceProfile.voicePitch}
                    onChange={(e) =>
                      onSaveVoiceProfile({
                        ...voiceProfile,
                        voicePitch: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  Personalidade de Saudação ao Chamar &ldquo;Kai&rdquo;
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      id: 'playful_tv' as const,
                      title: 'TV Variada (Padrão)',
                      desc: '"Pois aí, estou te ouvindo", "Oi, sou o Tio Vinho", "Criador", "Sai", "Oi"',
                    },
                    {
                      id: 'jarvis' as const,
                      title: 'Jarvis Estratégico',
                      desc: 'Respostas variadas com tom assistivo direto ao ponto',
                    },
                    {
                      id: 'direct' as const,
                      title: 'Objetivo & Rápido',
                      desc: 'Saudações curtas para comandos seguidos',
                    },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() =>
                        onSaveVoiceProfile({ ...voiceProfile, personalityStyle: mode.id })
                      }
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        voiceProfile.personalityStyle === mode.id
                          ? 'border-blue-600 bg-blue-600/10'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16]'
                      }`}
                    >
                      <div className="font-bold text-slate-900 dark:text-white">{mode.title}</div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                        {mode.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16] cursor-pointer">
                <input
                  type="checkbox"
                  checked={voiceProfile.liveAutonomousAnnouncements}
                  onChange={(e) =>
                    onSaveVoiceProfile({
                      ...voiceProfile,
                      liveAutonomousAnnouncements: e.target.checked,
                    })
                  }
                  className="mt-0.5 accent-blue-600"
                />
                <span>
                  <strong className="block text-slate-900 dark:text-white">
                    Avisos ao vivo durante criação e orquestração autônoma
                  </strong>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Quando o Prompt Orquestrador Mestre sincronizar mudanças ou criar módulos sozinho, o Kai fala e mostra a atualização na tela sem travar o chat.
                  </span>
                </span>
              </label>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onTestKaiGreeting}
                  className="min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Testar &ldquo;Kai&rdquo; (3 bipes + Saudação)</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'identity' && (
            <div className="space-y-4">
              <div>
                <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  Como o Kai deve chamar você?
                </label>
                <input
                  type="text"
                  value={voiceProfile.creatorCallName}
                  onChange={(e) =>
                    onSaveVoiceProfile({
                      ...voiceProfile,
                      creatorCallName: e.target.value,
                    })
                  }
                  placeholder="Ex: Criador, Chefe, Seu Nome..."
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-white"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Usado nas saudações do Kai e nas conversas inteligentes em tempo real.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block font-semibold text-slate-800 dark:text-slate-200">
                  Nomes Reconhecidos pela Correção em Tempo Real ({voiceProfile.recognizedNames.length})
                </label>
                <form onSubmit={handleAddRecognizedName} className="flex gap-2">
                  <input
                    type="text"
                    value={newNameInput}
                    onChange={(e) => setNewNameInput(e.target.value)}
                    placeholder="Adicionar nome, marca ou projeto (ex: KORVIL, MinhaLoja)..."
                    className="flex-1 min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[38px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar</span>
                  </button>
                </form>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {voiceProfile.recognizedNames.map((name) => (
                    <span
                      key={name}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-800 dark:text-slate-200"
                    >
                      <span>{name}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveRecognizedName(name)}
                        className="text-slate-400 hover:text-red-500 cursor-pointer"
                        aria-label={`Remover ${name}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'paypal' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl border border-sky-500/35 bg-sky-500/10 text-sky-900 dark:text-sky-200 flex items-center justify-between gap-2">
                <div>
                  <strong className="block">Conector PayPal · Links &amp; Botões Checkout</strong>
                  <span className="text-[11px] opacity-85">
                    Configure seu PayPal.me ou Client ID público para gerar links e lojas com pagamento real integrado.
                  </span>
                </div>
                <a
                  href="https://developer.paypal.com/dashboard/applications/live"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  <span>PayPal Dev</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Usuário PayPal.me
                  </label>
                  <input
                    type="text"
                    value={paypalConfig.paypalMeHandle}
                    onChange={(e) =>
                      onSavePayPalConfig({
                        ...paypalConfig,
                        enabled: true,
                        paypalMeHandle: e.target.value,
                      })
                    }
                    placeholder="Ex: korviloficial"
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    PayPal Client ID (opcional, p/ Smart Buttons)
                  </label>
                  <input
                    type="text"
                    value={paypalConfig.clientId}
                    onChange={(e) =>
                      onSavePayPalConfig({
                        ...paypalConfig,
                        enabled: true,
                        clientId: e.target.value,
                      })
                    }
                    placeholder="Client ID público do PayPal SDK"
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Moeda
                  </label>
                  <select
                    value={paypalConfig.currency}
                    onChange={(e) =>
                      onSavePayPalConfig({
                        ...paypalConfig,
                        currency: e.target.value as SokPayPalConfig['currency'],
                      })
                    }
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16]"
                  >
                    <option value="BRL">BRL (R$)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Produto / Cobrança Padrão
                  </label>
                  <input
                    type="text"
                    value={paypalConfig.defaultItemTitle}
                    onChange={(e) =>
                      onSavePayPalConfig({
                        ...paypalConfig,
                        defaultItemTitle: e.target.value,
                      })
                    }
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Valor Padrão
                  </label>
                  <input
                    type="text"
                    value={paypalConfig.defaultAmount}
                    onChange={(e) =>
                      onSavePayPalConfig({
                        ...paypalConfig,
                        defaultAmount: e.target.value,
                      })
                    }
                    placeholder="49.90"
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16]"
                  />
                </div>
              </div>

              {previewPayUrl && (
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16] flex items-center justify-between gap-2">
                  <a
                    href={previewPayUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[11px] text-blue-600 dark:text-blue-400 truncate underline"
                  >
                    {previewPayUrl}
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyPayUrl}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedUrl ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedUrl ? 'Copiado' : 'Copiar Link'}</span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={handleDeployPayPalToChat}
                  className="min-h-[38px] px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Gerar Checkout PayPal no Chat &amp; Ciclo S.O.K</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
