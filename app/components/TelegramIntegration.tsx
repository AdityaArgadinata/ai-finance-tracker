"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  RefreshCw,
  Sparkles,
  Unlink,
} from "lucide-react";
import { createTelegramLinkCode, disconnectTelegram } from "@/app/actions/telegram";
import { removeGroqApiKey, saveGroqApiKey } from "@/app/actions/ai-settings";
import { CustomSelect, type SelectOption } from "@/app/components/CustomSelect";
import { AI_PRESETS } from "@/lib/ai-provider";

interface TelegramIntegrationProps {
  telegram: { chatId: number; linkedAt: string } | null;
  linkCode: { code: string; expiresAt: string } | null;
  groq: {
    keyHint: string;
    model: string;
    endpoint?: string;
    provider?: string;
    updatedAt: string;
  } | null;
  aiStatus?: string;
  aiReason?: string;
}

export function TelegramIntegration({
  telegram,
  linkCode,
  groq,
  aiStatus,
  aiReason,
}: TelegramIntegrationProps) {
  const [copied, setCopied] = useState(false);
  const [isRefreshing, startRefresh] = useTransition();
  const router = useRouter();

  const [selectedPresetId, setSelectedPresetId] = useState<string>("deepseek");
  const currentPreset = AI_PRESETS.find((p) => p.id === selectedPresetId) ?? AI_PRESETS[1];
  const [endpoint, setEndpoint] = useState<string>(currentPreset.defaultEndpoint);
  const [model, setModel] = useState<string>(currentPreset.defaultModel);

  const presetOptions = useMemo<SelectOption[]>(
    () => AI_PRESETS.map((preset) => ({ value: preset.id, label: preset.name })),
    [],
  );

  const command = linkCode ? `/link ${linkCode.code}` : "";

  function handlePresetChange(presetId: string) {
    setSelectedPresetId(presetId);
    const preset = AI_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setEndpoint(preset.defaultEndpoint);
      setModel(preset.defaultModel);
    }
  }

  const provider = groq?.provider?.toLowerCase();
  const activeProviderPreset = provider ? AI_PRESETS.find((p) => p.id === provider) : null;
  const connectedProviderName = activeProviderPreset?.name ?? provider?.toUpperCase() ?? "AI";

  return (
    <section className="account-section">
      <div className="account-section-head">
        <div>
          <h2>Integrations</h2>
          <p>Connect Telegram bot and AI provider for automated tracking</p>
        </div>
        <button
          className="account-refresh-btn"
          type="button"
          disabled={isRefreshing}
          onClick={() => startRefresh(() => router.refresh())}
        >
          <RefreshCw className={isRefreshing ? "spin" : ""} />
          <span>{isRefreshing ? "Refreshing…" : "Refresh"}</span>
        </button>
      </div>

      <div className="account-panel-list">
        {/* Telegram Connection Row */}
        <div className="account-int-row">
          <span className={`account-int-icon${telegram ? " connected" : ""}`} aria-hidden="true">
            {telegram ? <CheckCircle2 /> : <Bot />}
          </span>

          <div className="account-int-body">
            <div className="account-int-title">
              <strong>Telegram Bot</strong>
              <span className={`account-status-pill${telegram ? " connected" : ""}`}>
                <i aria-hidden="true" />
                {telegram ? "Connected" : "Not connected"}
              </span>
            </div>

            {telegram ? (
              <small>
                Chat ID {telegram.chatId} · Linked {telegram.linkedAt} · Daily 21:00, weekly Sunday 19:00 WIB
              </small>
            ) : (
              <small>Link your account to record transactions directly from Telegram.</small>
            )}

            {!telegram && linkCode && (
              <div className="telegram-code" style={{ marginTop: 10 }}>
                <div className="telegram-command">
                  <strong>{command}</strong>
                  <button
                    type="button"
                    aria-label="Copy link command"
                    onClick={async () => {
                      await navigator.clipboard.writeText(command);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1500);
                    }}
                  >
                    {copied ? <Check /> : <Copy />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <div className="telegram-code-meta">
                  <small title={`Expires ${linkCode.expiresAt}`}>Expires in 10 min</small>
                  <a href="https://telegram.me/normiuz_bot" target="_blank" rel="noreferrer">
                    Open bot <ExternalLink />
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="account-int-action">
            {telegram ? (
              <form action={disconnectTelegram}>
                <button className="account-btn danger">
                  <Unlink /> Disconnect
                </button>
              </form>
            ) : !linkCode ? (
              <form action={createTelegramLinkCode}>
                <button className="account-btn primary">
                  <Bot /> Generate code
                </button>
              </form>
            ) : null}
          </div>
        </div>

        {/* AI Provider Row */}
        <div className="account-int-row">
          <span className={`account-int-icon${groq ? " connected" : ""}`} aria-hidden="true">
            {groq ? <CheckCircle2 /> : <Sparkles />}
          </span>

          <div className="account-int-body">
            <div className="account-int-title">
              <strong>{groq ? connectedProviderName : "AI Provider"}</strong>
              <span className={`account-status-pill${groq ? " connected" : ""}`}>
                <i aria-hidden="true" />
                {groq ? "Connected" : "Not connected"}
              </span>
            </div>

            {groq ? (
              <>
                <small>
                  {groq.keyHint} · {groq.model}
                  {groq.endpoint ? ` · ${groq.endpoint.replace(/^https?:\/\//, "")}` : ""} · Updated {groq.updatedAt}
                </small>
                {activeProviderPreset?.docsUrl && (
                  <a
                    className="integration-site-link"
                    href={activeProviderPreset.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Visit {activeProviderPreset.name} <ExternalLink />
                  </a>
                )}
              </>
            ) : (
              <>
                <small>
                  Use your own API key and endpoint (DeepSeek, Gemini, OpenAI, Claude, Groq, 9Router, or Custom). Stored encrypted in Supabase Vault.
                </small>
                {aiStatus === "invalid" && (
                  <small className="ai-key-error">
                    {aiReason
                      ? `Connection failed: ${aiReason}`
                      : "Invalid API key or model, or endpoint unreachable."}
                  </small>
                )}

                <form className="integration-ai-form" action={saveGroqApiKey}>
                  <input type="hidden" name="provider" value={selectedPresetId} />

                  <div className="integration-ai-grid">
                    <div className="ai-form-group">
                      <label>Provider Preset</label>
                      <CustomSelect
                        value={selectedPresetId}
                        options={presetOptions}
                        variant="filter"
                        ariaLabel="AI Provider Preset"
                        onChange={handlePresetChange}
                      />
                    </div>

                    <div className="ai-form-group">
                      <label htmlFor="ai-endpoint-input">API Base URL / Endpoint</label>
                      <input
                        id="ai-endpoint-input"
                        required
                        name="endpoint"
                        value={endpoint}
                        onChange={(e) => setEndpoint(e.target.value)}
                        placeholder="https://api.openai.com/v1"
                        className="ai-input"
                      />
                    </div>

                    <div className="ai-form-group">
                      <label htmlFor="ai-model-input">Model ID</label>
                      <input
                        id="ai-model-input"
                        required
                        name="model"
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        placeholder="e.g. deepseek-chat"
                        className="ai-input"
                      />
                    </div>

                    <div className="ai-form-group">
                      <label htmlFor="ai-key-input">API Key</label>
                      <input
                        id="ai-key-input"
                        required
                        type="password"
                        name="api_key"
                        autoComplete="off"
                        placeholder={currentPreset.placeholderKey}
                        className="ai-input"
                      />
                    </div>

                    <div className="ai-form-submit">
                      <button type="submit" className="account-btn primary">
                        <KeyRound /> Connect
                      </button>
                    </div>
                  </div>
                </form>
              </>
            )}
          </div>

          {groq && (
            <div className="account-int-action">
              <form action={removeGroqApiKey}>
                <button className="account-btn danger">
                  <Unlink /> Revoke
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
