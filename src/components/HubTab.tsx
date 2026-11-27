import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowRight,
  ArrowSquareOut,
  CheckCircle,
  Cpu,
  DownloadSimple,
  Eye,
  EyeSlash,
  GearSix,
  Key,
  Plug,
  SpeakerHigh,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react';
import { jarvisBridge } from '../bridge/jarvisBridge';
import type {
  ByokConfig,
  ByokProvider,
  ModelWeightItem,
} from '../types/jarvis';

export interface HubTabProps {
  byokConfig: ByokConfig;
  storedKeys: Record<ByokProvider, string>;
  modelWeights: ModelWeightItem[];
  missingMandatoryCount: number;
  onSaveProviderKey: (provider: ByokProvider, apiKey: string) => Promise<string>;
  onSelectProvider: (provider: ByokProvider) => void;
  onUpdateModelStatus: (
    modelId: ModelWeightItem['id'],
    status: ModelWeightItem['status']
  ) => void;
  onOpenSettings: () => void;
}

const BYOK_PROVIDERS: readonly {
  id: ByokProvider;
  label: string;
  modelLabel: string;
  keyUrl: string;
  placeholder: string;
}[] = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    modelLabel: 'Gemini 2.5 Flash',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    placeholder: 'Paste Google Gemini API key',
  },
  {
    id: 'groq',
    label: 'Groq',
    modelLabel: 'Llama 3.3 70B Fast',
    keyUrl: 'https://console.groq.com/keys',
    placeholder: 'Paste Groq API key',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    modelLabel: 'OpenRouter Auto Route',
    keyUrl: 'https://openrouter.ai/keys',
    placeholder: 'Paste OpenRouter API key',
  },
];

export function HubTab({
  byokConfig,
  storedKeys,
  modelWeights,
  missingMandatoryCount,
  onSaveProviderKey,
  onSelectProvider,
  onUpdateModelStatus,
  onOpenSettings,
}: HubTabProps) {
  const [selectedProvider, setSelectedProvider] = useState<ByokProvider>(
    byokConfig.provider
  );
  const [draftKey, setDraftKey] = useState<string>(
    storedKeys[byokConfig.provider] ?? ''
  );
  const [showKey, setShowKey] = useState(false);
  const [vaultFeedback, setVaultFeedback] = useState<{
    tone: 'emerald' | 'amber' | 'red';
    text: string;
  } | null>(null);
  const [ttsStatus, setTtsStatus] = useState<string>('');
  const [downloadProgress, setDownloadProgress] = useState<
    Record<string, number>
  >({});

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const currentProviderMeta =
    BYOK_PROVIDERS.find((p) => p.id === selectedProvider) ?? BYOK_PROVIDERS[0];

  const handleSwitchProvider = (provider: ByokProvider) => {
    setSelectedProvider(provider);
    setDraftKey(storedKeys[provider] ?? '');
    setVaultFeedback(null);
    onSelectProvider(provider);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = draftKey.trim();
    if (!trimmed) {
      setVaultFeedback({
        tone: 'red',
        text: 'Enter an API key before saving or tap Clear to disconnect.',
      });
      return;
    }

    const message = await onSaveProviderKey(selectedProvider, trimmed);
    setVaultFeedback({ tone: 'emerald', text: message });
  };

  const handleClear = async () => {
    setDraftKey('');
    const message = await onSaveProviderKey(selectedProvider, '');
    setVaultFeedback({ tone: 'amber', text: message });
  };

  const handleTestConnection = async () => {
    const result = await jarvisBridge.testByokConnection({
      provider: selectedProvider,
      apiKey: draftKey,
    });
    setVaultFeedback({
      tone: result.ok ? 'emerald' : 'red',
      text: result.message,
    });
  };

  const handleOpenAndroidTts = async () => {
    const result = await jarvisBridge.openSystemTtsSettings();
    setTtsStatus(result.message);
  };

  const [customCategory, setCustomCategory] = useState<'llm' | 'stt' | 'tts'>('llm');
  const [customUrl, setCustomUrl] = useState('');
  const [hubStatusNote, setHubStatusNote] = useState('');
  const [hubBusy, setHubBusy] = useState(false);
  const [devInfo, setDevInfo] = useState<string>('Loading hardware profile...');

  useEffect(() => {
    void jarvisBridge.getLiveTelemetry().then((d) => {
      if (d.deviceModel) {
        setDevInfo(`${d.deviceModel} · ${d.socName ?? 'ARM64'} (${d.cpuCores ?? 8} Cores) · RAM ${d.usedRamGb}/${d.totalRamGb} GB · Storage ${d.usedStorageGb ?? 0}/${d.totalStorageGb ?? 0} GB · ${d.activeEngine ?? 'CPU/NNAPI'}`);
      }
    }).catch(() => {});
  }, []);

  const SUGGESTED_MODELS = [
    { category: 'llm' as const, name: 'Qwen 2.5 0.5B Q4 (LLM)', url: 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf' },
    { category: 'llm' as const, name: 'SmolLM2 360M Q4 (Fast LLM)', url: 'https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_K_M.gguf' },
    { category: 'stt' as const, name: 'Whisper Small Encoder (STT)', url: 'https://huggingface.co/csukuangfj/sherpa-onnx-whisper-small/resolve/main/small-encoder.int8.onnx' },
    { category: 'tts' as const, name: 'Bangla VITS Mimic3 (TTS)', url: 'https://huggingface.co/csukuangfj/vits-mimic3-bn-multi_low/resolve/main/bn-multi_low.onnx' },
  ];

  const handleToggleModelVerify = async (model: ModelWeightItem) => {
    if (model.status === 'downloading') return;
    onUpdateModelStatus(model.id, 'downloading');
    setDownloadProgress((prev) => ({ ...prev, [model.id]: 0.4 }));
    setHubStatusNote(`Downloading ${model.name}...`);
    try {
      const res = await jarvisBridge.downloadOfflineModels({ modelId: model.id });
      setHubStatusNote(res.message);
      if (res.ok) {
        setDownloadProgress((prev) => ({ ...prev, [model.id]: 1 }));
        onUpdateModelStatus(model.id, 'verified');
      } else {
        setDownloadProgress((prev) => ({ ...prev, [model.id]: 0 }));
        onUpdateModelStatus(model.id, 'missing');
      }
    } catch {
      setHubStatusNote(`Failed: ${model.name}. Use Fallback Hub below.`);
      setDownloadProgress((prev) => ({ ...prev, [model.id]: 0 }));
      onUpdateModelStatus(model.id, 'missing');
    }
  };

  const handleInstallCustomUrl = async (category: string, url: string) => {
    if (!url.trim() || hubBusy) return;
    setHubBusy(true);
    setHubStatusNote(`Installing ${category.toUpperCase()}...`);
    try {
      const res = await jarvisBridge.addCustomModelUrl({ category, url: url.trim() });
      setHubStatusNote(res.message);
    } finally {
      setHubBusy(false);
    }
  };

  const handleScanDownloads = async () => {
    if (hubBusy) return;
    setHubBusy(true);
    try {
      const res = await jarvisBridge.scanLocalModels();
      setHubStatusNote(res.message);
    } finally {
      setHubBusy(false);
    }
  };

  const totalVerifiedMb = modelWeights
    .filter((item) => item.status === 'verified')
    .reduce((sum, item) => sum + item.sizeMb, 0);

  return (
    <section
      id="panel-hub"
      role="tabpanel"
      aria-labelledby="tab-hub"
      className="jarvis-tab-enter flex flex-col gap-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="heading-5 text-[var(--ink-primary)]">
            System Hub &amp; Vault
          </h1>
          <p className="caption-4 text-[var(--ink-muted)] mt-0.5">
            Client Side BYOK Keys, Bangla TTS &amp; Local Model Weights
          </p>
        </div>
        <span
          className={`caption-4 px-2.5 py-1 rounded-[8px] whitespace-nowrap ${
            byokConfig.hasStoredKey
              ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
              : 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
          }`}
        >
          {byokConfig.hasStoredKey ? 'Track 3 Armed' : '100% Offline'}
        </span>
      </div>

      {/* App Settings & Permissions Entry Card */}
      <button
        type="button"
        onClick={onOpenSettings}
        data-testid="hub-open-settings-btn"
        className="w-full text-left rounded-[20px] jarvis-card hover:border-[var(--accent-cyan)] p-4 flex items-center justify-between gap-3 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-11 w-11 shrink-0 rounded-[12px] bg-[var(--accent-cyan-soft)] text-[var(--accent-cyan)] flex items-center justify-center">
            <GearSix size={22} weight="fill" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="title-4 text-[var(--ink-primary)]">
              App Settings &amp; Permissions
            </p>
            <p className="body-6 text-[var(--ink-secondary)]">
              Theme (Auto / Dark / Light), Wake Word, RAM Guard &amp; Android Toggles
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {missingMandatoryCount > 0 && (
            <span className="caption-5 px-2 py-0.5 rounded-[8px] bg-[var(--accent-red-soft)] text-[var(--accent-red)]">
              {missingMandatoryCount} Missing
            </span>
          )}
          <ArrowRight size={18} className="text-[var(--ink-muted)]" />
        </div>
      </button>

      {/* BYOK Online API Vault */}
      <div className="rounded-[24px] jarvis-card-hero p-4 flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 shrink-0 rounded-[12px] bg-[var(--accent-cyan-soft)] flex items-center justify-center text-[var(--accent-cyan)]">
            <Key size={22} weight="fill" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="title-3 text-[var(--ink-primary)]">
              BYOK Online API Vault
            </h2>
            <p className="body-6 text-[var(--ink-secondary)]">
              Keys stay local on device. When empty, Track 3 fires the 0 ms offline Bangla alert.
            </p>
          </div>
        </div>

        {/* Provider Selector */}
        <div
          role="group"
          aria-label="BYOK cloud provider"
          className="grid grid-cols-3 gap-2"
        >
          {BYOK_PROVIDERS.map((provider) => {
            const active = selectedProvider === provider.id;
            const hasKey = (storedKeys[provider.id] ?? '').trim().length > 0;

            return (
              <button
                key={provider.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSwitchProvider(provider.id)}
                className={`min-h-[44px] px-2 py-2 rounded-[12px] border flex flex-col items-center justify-center gap-0.5 cursor-pointer motion-jarvis-fast active:scale-[0.98] ${
                  active
                    ? 'bg-[var(--accent-cyan-soft)] border-[var(--accent-cyan)]/50 text-[var(--ink-primary)]'
                    : 'bg-[var(--bg-surface-2)] border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <span className="button-sm whitespace-nowrap">
                  {provider.id === 'gemini' ? 'Gemini' : provider.label}
                </span>
                <span
                  className={`caption-5 ${
                    hasKey
                      ? 'text-[var(--accent-emerald)]'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {hasKey ? 'Saved' : 'Empty'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Key Form */}
        <form
          onSubmit={(event) => void handleSave(event)}
          className="flex flex-col gap-3"
        >
          <div className="rounded-[12px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] focus-within:border-[var(--accent-cyan)] p-1.5 flex items-center gap-1.5">
            <label htmlFor="byok-key-input" className="sr-only">
              {currentProviderMeta.label} API Key
            </label>
            <input
              id="byok-key-input"
              type={showKey ? 'text' : 'password'}
              value={draftKey}
              onChange={(event) => setDraftKey(event.target.value)}
              placeholder={currentProviderMeta.placeholder}
              autoComplete="off"
              className="flex-1 min-w-0 bg-transparent px-2.5 py-2 caption-3 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              className="min-h-[40px] min-w-[40px] rounded-[8px] bg-[var(--bg-surface-1)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] flex items-center justify-center cursor-pointer motion-jarvis-fast active:scale-[0.98]"
            >
              {showKey ? <EyeSlash size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="min-h-[44px] flex-1 px-4 py-2 rounded-[12px] bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)]/50 text-[var(--accent-emerald)] button-sm whitespace-nowrap cursor-pointer motion-jarvis-fast active:scale-[0.98]"
            >
              Save Key
            </button>

            <button
              type="button"
              onClick={() => void handleTestConnection()}
              className="min-h-[44px] px-3.5 py-2 rounded-[12px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] hover:border-[var(--accent-cyan)] text-[var(--accent-cyan)] button-sm whitespace-nowrap flex items-center gap-1.5 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
            >
              <Plug size={15} weight="regular" />
              <span>Test</span>
            </button>

            <button
              type="button"
              onClick={() => void handleClear()}
              aria-label={`Clear ${currentProviderMeta.label} key`}
              className="min-h-[44px] px-3.5 py-2 rounded-[12px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] hover:border-[var(--accent-red)]/50 text-[var(--accent-red)] button-sm whitespace-nowrap flex items-center gap-1.5 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
            >
              <Trash size={15} weight="regular" />
              <span>Clear</span>
            </button>
          </div>
        </form>

        {vaultFeedback && (
          <div
            className={`flex items-center gap-2 caption-4 ${
              vaultFeedback.tone === 'emerald'
                ? 'text-[var(--accent-emerald)]'
                : vaultFeedback.tone === 'amber'
                  ? 'text-[var(--accent-amber)]'
                  : 'text-[var(--accent-red)]'
            }`}
          >
            {vaultFeedback.tone === 'red' ? (
              <WarningCircle size={15} weight="fill" />
            ) : (
              <CheckCircle size={15} weight="fill" />
            )}
            <span>{vaultFeedback.text}</span>
          </div>
        )}

        {/* Official Key Links */}
        <div className="rounded-[12px] bg-[var(--bg-surface-2)] p-3 flex flex-col gap-2">
          <span className="caption-5 text-[var(--ink-muted)]">
            Official Key Portals
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {BYOK_PROVIDERS.map((provider) => (
              <a
                key={provider.id}
                href={provider.keyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3 py-1.5 rounded-[8px] bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] hover:border-[var(--accent-cyan)] caption-4 text-[var(--accent-cyan)] flex items-center gap-1.5 whitespace-nowrap motion-jarvis-fast active:scale-[0.98]"
              >
                <span>{provider.label}</span>
                <ArrowSquareOut size={13} weight="regular" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Jarvis Bangla TTS System Shortcut */}
      <button
        type="button"
        onClick={() => void handleOpenAndroidTts()}
        className="w-full text-left rounded-[20px] jarvis-card hover:border-[var(--accent-cyan)] p-4 flex flex-col gap-2 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 shrink-0 rounded-[12px] bg-[var(--accent-cyan-soft)] flex items-center justify-center text-[var(--accent-cyan)]">
              <SpeakerHigh size={20} weight="fill" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="title-4 text-[var(--ink-primary)]">
                Set Jarvis Bangla Voice in Android Settings
              </p>
              <p className="body-6 text-[var(--ink-secondary)]">
                Opens native Android Text to Speech engine picker for Bangla VITS
              </p>
            </div>
          </div>
          <ArrowSquareOut
            size={18}
            weight="regular"
            aria-hidden="true"
            className="text-[var(--ink-muted)] shrink-0"
          />
        </div>

        {ttsStatus && (
          <p className="caption-4 text-[var(--accent-cyan)] pt-1">{ttsStatus}</p>
        )}
      </button>

      {/* Offline Model Weights Status */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu size={16} weight="fill" className="text-[var(--accent-emerald)]" />
            <h2 className="title-4 text-[var(--ink-primary)]">
              Offline Model Weights
            </h2>
          </div>
          <span className="caption-4 text-[var(--accent-emerald)]">
            {totalVerifiedMb} MB Verified
          </span>
        </div>

        <div className="rounded-[20px] jarvis-card p-3 flex flex-col gap-2">
          {modelWeights.map((model) => {
            const isVerified = model.status === 'verified';
            const isDownloading = model.status === 'downloading';
            const progress = downloadProgress[model.id] ?? (isVerified ? 1 : 0);

            return (
              <div
                key={model.id}
                className="rounded-[12px] bg-[var(--bg-surface-2)] p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="title-4 text-[var(--ink-primary)]">
                      {model.name} ({model.sizeMb} MB)
                    </p>
                    <p className="caption-5 text-[var(--ink-muted)]">
                      {model.runtimeLabel} · SHA {model.checksumShort}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={() => handleToggleModelVerify(model)}
                    className={`min-h-[42px] px-3 py-1.5 rounded-[10px] border caption-4 whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer disabled:opacity-60 motion-jarvis-fast active:scale-[0.98] ${
                      isVerified
                        ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)]/45 text-[var(--accent-emerald)]'
                        : isDownloading
                          ? 'bg-[var(--accent-amber-soft)] border-[var(--accent-amber)]/45 text-[var(--accent-amber)]'
                          : 'bg-[var(--bg-surface-1)] border-[var(--border-subtle)] text-[var(--accent-cyan)]'
                    }`}
                  >
                    {isVerified ? (
                      <>
                        <CheckCircle size={14} weight="fill" />
                        <span>Verified</span>
                      </>
                    ) : isDownloading ? (
                      <span>Verifying...</span>
                    ) : (
                      <>
                        <DownloadSimple size={14} weight="regular" />
                        <span>Download</span>
                      </>
                    )}
                  </button>
                </div>

                {isDownloading && (
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-3)] overflow-hidden">
                    <div
                      style={{
                        transform: `scaleX(${progress})`,
                        transformOrigin: 'left center',
                      }}
                      className="h-full w-full bg-[var(--accent-amber)] motion-jarvis"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    
      <div className="rounded-[20px] jarvis-card p-3.5 flex flex-col gap-3">
        <div className="rounded-[12px] bg-[var(--bg-surface-2)] p-2.5">
          <p className="caption-5 text-[var(--accent-cyan)]">Live Device &amp; Compute Profile</p>
          <p className="caption-4 text-[var(--ink-primary)] mt-0.5">{devInfo}</p>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="title-4 text-[var(--ink-primary)]">Fallback Model Hub &amp; Auto-Import</h3>
            <p className="caption-5 text-[var(--ink-muted)]">Auto-install, Direct Link, or Scan Downloads/JarvisModels</p>
          </div>
          <button type="button" disabled={hubBusy} onClick={() => void handleScanDownloads()} className="min-h-[38px] px-3 py-1.5 rounded-[10px] border border-[var(--accent-cyan)]/50 bg-[var(--accent-cyan-soft)] text-[var(--accent-cyan)] caption-4 whitespace-nowrap">Scan Downloads</button>
        </div>
        {hubStatusNote && <p className="caption-4 text-[var(--accent-amber)] bg-[var(--bg-surface-2)] rounded-[10px] px-3 py-2">{hubStatusNote}</p>}
        <div className="flex flex-col gap-2">
          {SUGGESTED_MODELS.map((item) => (
            <div key={item.name} className="rounded-[12px] bg-[var(--bg-surface-2)] p-2.5 flex items-center justify-between gap-2">
              <span className="caption-4 text-[var(--ink-primary)] truncate">{item.name}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button type="button" disabled={hubBusy} onClick={() => void handleInstallCustomUrl(item.category, item.url)} className="px-2.5 py-1.5 rounded-[8px] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] caption-5">Auto Install</button>
                <button type="button" onClick={() => void jarvisBridge.openExternalUrl({ url: item.url })} className="px-2.5 py-1.5 rounded-[8px] bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] caption-5">Direct Link</button>
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 pt-1">
          <select value={customCategory} onChange={(e) => setCustomCategory(e.target.value as 'llm' | 'stt' | 'tts')} className="min-h-[38px] px-2 rounded-[10px] bg-[var(--bg-surface-2)] text-[var(--ink-primary)] caption-4 border border-[var(--border-subtle)]">
            <option value="llm">LLM</option><option value="stt">STT</option><option value="tts">TTS</option>
          </select>
          <input type="url" value={customUrl} onChange={(e) => setCustomUrl(e.target.value)} placeholder="Paste .gguf / .onnx URL" className="flex-1 min-w-0 min-h-[38px] px-2.5 rounded-[10px] bg-[var(--bg-surface-2)] text-[var(--ink-primary)] caption-4 border border-[var(--border-subtle)]" />
          <button type="button" disabled={hubBusy || !customUrl.trim()} onClick={() => void handleInstallCustomUrl(customCategory, customUrl)} className="min-h-[38px] px-3 rounded-[10px] bg-[var(--accent-cyan-soft)] text-[var(--accent-cyan)] caption-4">Add</button>
        </div>
      </div>
    </section>
  );
}
