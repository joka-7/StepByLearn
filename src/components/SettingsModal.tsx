import { FolderGit2, Globe, Mail, MessageSquare, Settings, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { ModelPicker } from "modeldispatcher-react-ui";
import "modeldispatcher-react-ui/styles.css";
import {
  loadExternalChatFavorite,
  saveExternalChatFavorite,
  type AgentConfig,
  type ExternalChatProviderId,
} from "modeldispatcher-browser-agent";
import { BackupSection } from "./BackupSection";
import { TrashSection } from "./TrashSection";
import { GithubIcon } from "./GithubIcon";
import { useI18n } from "../i18n/context";
import { LOCALES, LOCALE_NAMES, isLocale } from "../i18n/locale";
import type { AiMode } from "../repositories/aiModeRepository";
import { STEP_DELIVERIES, type StepDelivery } from "../repositories/stepDeliveryRepository";
import { APP_BUILD } from "../version";
import { useInstallPrompt } from "../hooks/useInstallPrompt";
import { closeViaHistoryBack, useBackClose } from "../hooks/useBackClose";
import {
  keepsKeysThisTabOnly,
  loadAgentConfig,
  saveConfig,
  setKeysThisTabOnly,
} from "../repositories/settingsRepository";
import { Modal } from "./ui/Modal";

/** The signed APK the Android workflow publishes with every release. */
const ANDROID_APK_URL =
  "https://github.com/joka-7/StepByLearn/releases/latest/download/StepByLearn.apk";

interface Props {
  onClose: () => void;
  aiMode: AiMode;
  onAiModeChange: (mode: AiMode) => void;
  delivery: StepDelivery;
  onDeliveryChange: (delivery: StepDelivery) => void;
  /** Notifies the parent so it can refresh the provider/key badge. Called on
   * every change — ModelPicker live-saves, matching its own convention. */
  onSaved: () => void;
}

/** Modal to configure the AI provider fallback list via the shared
 * `<ModelPicker>` — add one or more providers, each with a model and pooled
 * keys, plus saving a favorite free AI app. */
export function SettingsModal({
  onClose,
  aiMode,
  onAiModeChange,
  delivery,
  onDeliveryChange,
  onSaved,
}: Props) {
  const { t, locale, setLocale } = useI18n();
  const install = useInstallPrompt();
  useBackClose(true, onClose);
  const [config, setConfig] = useState<AgentConfig>(loadAgentConfig);
  const [thisTabOnly, setThisTabOnly] = useState(keepsKeysThisTabOnly);
  const [favorite, setFavorite] = useState<ExternalChatProviderId | null>(loadExternalChatFavorite);

  function handleConfigChange(next: AgentConfig): void {
    setConfig(next);
    saveConfig(next);
    onSaved();
  }

  function handleThisTabOnlyChange(next: boolean): void {
    setKeysThisTabOnly(next);
    setThisTabOnly(next);
  }

  function handleFavoriteChange(next: ExternalChatProviderId | null): void {
    setFavorite(next);
    saveExternalChatFavorite(next);
  }

  return (
    <Modal
      title={
        <>
          <Settings className="h-4 w-4" aria-hidden /> {t.settings}
        </>
      }
      onRequestClose={closeViaHistoryBack}
      widthClass="max-w-md"
    >
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="language_select" className="text-xs font-semibold text-slate-300">
          {t.language}
        </label>
        <select
          id="language_select"
          value={locale}
          onChange={(e) => {
            if (isLocale(e.target.value)) setLocale(e.target.value);
          }}
          className="bg-slate-800 text-sm border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 outline-none focus:border-blue-500"
        >
          {LOCALES.map((code) => (
            <option key={code} value={code}>
              {LOCALE_NAMES[code]}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold text-slate-300 mb-1.5">{t.aiModeLabel}</legend>
        <div
          className="flex gap-2 p-1 bg-slate-950 border border-slate-800 rounded-xl"
          role="radiogroup"
        >
          {(["api", "external"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              id={`ai_mode_${mode}_btn`}
              role="radio"
              aria-checked={aiMode === mode}
              onClick={() => onAiModeChange(mode)}
              className={`flex-1 py-2 px-2 rounded-lg text-xs font-semibold transition-colors ${
                aiMode === mode ? "bg-blue-600 text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {mode === "api" ? t.aiModeApi : t.aiModeExternal}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold text-slate-300 mb-1.5">{t.deliveryLabel}</legend>
        <div
          className="flex gap-2 p-1 bg-slate-950 border border-slate-800 rounded-xl"
          role="radiogroup"
        >
          {STEP_DELIVERIES.map((choice) => (
            <button
              key={choice}
              type="button"
              id={`delivery_${choice}_btn`}
              role="radio"
              aria-checked={delivery === choice}
              onClick={() => onDeliveryChange(choice)}
              className={`flex-1 py-2 px-2 rounded-lg text-xs font-semibold transition-colors ${
                delivery === choice
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.deliveryNames[choice]}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-slate-400">{t.deliveryHelp[delivery]}</p>
      </fieldset>

      {aiMode === "api" ? (
        <>
          <p className="text-xs text-slate-400 leading-relaxed">{t.settingsIntro}</p>

          <ModelPicker
            locale={locale}
            config={config}
            onConfigChange={handleConfigChange}
            externalChatFavorite={favorite}
            onExternalChatFavoriteChange={handleFavoriteChange}
          />

          <label className="flex items-start gap-2 text-xs text-slate-300">
            <input
              id="keys_this_tab_only"
              type="checkbox"
              checked={thisTabOnly}
              onChange={(e) => handleThisTabOnlyChange(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              {t.keysThisTabOnly}
              <span className="block text-[11px] text-slate-400">{t.keysThisTabOnlyHelp}</span>
            </span>
          </label>
        </>
      ) : (
        <p className="text-xs text-slate-400 leading-relaxed">{t.aiModeExternalHelp}</p>
      )}

      <BackupSection />

      <TrashSection />

      {!install.alreadyInstalled && (
        <section className="space-y-2" aria-labelledby="install_heading">
          <h3 id="install_heading" className="text-xs font-semibold text-slate-300">
            {t.installTitle}
          </h3>
          <div className="flex flex-wrap gap-2">
            <a
              id="install_apk_link"
              href={ANDROID_APK_URL}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold"
            >
              {t.installAndroid}
            </a>
            {install.promptInstall && (
              <button
                type="button"
                id="install_pwa_btn"
                onClick={() => void install.promptInstall?.()}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold"
              >
                {t.installBrowser}
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-400">{t.installHelp}</p>
        </section>
      )}

      <div className="flex flex-col items-center gap-1.5 pt-1 border-t border-slate-800">
        <span className="text-[11px] text-slate-500">{t.builtBy}</span>
        <span className="text-[11px] text-slate-500" dir="auto" id="app_version">
          {t.versionLabel(APP_BUILD)}
        </span>
        <div className="flex items-center justify-center gap-1">
          <a
            href="https://github.com/joka-7"
            target="_blank"
            rel="noreferrer"
            aria-label={t.linkGithub}
            title={t.linkGithub}
            className="tap-fx text-slate-500 hover:text-slate-300 p-2 rounded-lg hover:bg-slate-800 active:bg-slate-700 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5"
          >
            <GithubIcon size={16} />
            <span className="text-[11px] leading-none">{t.linkGithub}</span>
          </a>
          <a
            href="https://jk-dev-7.vercel.app"
            target="_blank"
            rel="noreferrer"
            aria-label={t.portfolioLabel}
            title={t.portfolioLabel}
            className="tap-fx text-slate-500 hover:text-slate-300 p-2 rounded-lg hover:bg-slate-800 active:bg-slate-700 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5"
          >
            <Globe size={16} />
            <span className="text-[11px] leading-none">{t.linkSite}</span>
          </a>
          <a
            href="https://github.com/joka-7/StepByLearn"
            target="_blank"
            rel="noreferrer"
            aria-label={t.viewRepository}
            title={t.viewRepository}
            className="tap-fx text-slate-500 hover:text-slate-300 p-2 rounded-lg hover:bg-slate-800 active:bg-slate-700 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5"
          >
            <FolderGit2 size={16} />
            <span className="text-[11px] leading-none">{t.linkCode}</span>
          </a>
          <a
            href={t.privacyHref}
            aria-label={t.linkPrivacy}
            title={t.linkPrivacy}
            className="tap-fx text-slate-500 hover:text-slate-300 p-2 rounded-lg hover:bg-slate-800 active:bg-slate-700 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5"
          >
            <ShieldCheck size={16} />
            <span className="text-[11px] leading-none">{t.linkPrivacy}</span>
          </a>
          <a
            href="mailto:joka.dev.7@gmail.com"
            rel="noreferrer"
            aria-label={t.sendFeedbackEmail}
            title={t.sendFeedbackEmail}
            className="tap-fx text-slate-500 hover:text-slate-300 p-2 rounded-lg hover:bg-slate-800 active:bg-slate-700 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5"
          >
            <Mail size={16} />
            <span className="text-[11px] leading-none">{t.linkEmail}</span>
          </a>
          <a
            href="https://github.com/joka-7/StepByLearn/issues/new"
            target="_blank"
            rel="noreferrer"
            aria-label={t.reportIssue}
            title={t.reportIssue}
            className="tap-fx text-slate-500 hover:text-slate-300 p-2 rounded-lg hover:bg-slate-800 active:bg-slate-700 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5"
          >
            <MessageSquare size={16} />
            <span className="text-[11px] leading-none">{t.linkFeedback}</span>
          </a>
        </div>
      </div>
    </Modal>
  );
}
