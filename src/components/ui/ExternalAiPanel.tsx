import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { EXTERNAL_CHAT_PROVIDERS } from "modeldispatcher-browser-agent";
import { PasteExternalReply } from "modeldispatcher-react-ui";
import { useI18n } from "../../i18n/context";
import { describeError } from "../../i18n/errors";

interface Props {
  /** The full request for the chat app; shown, and copied when an app is opened. */
  prompt: string;
  /** Turns the pasted reply into saved data; throws if the reply cannot be used. */
  onReply: (rawReply: string) => Promise<void>;
}

/**
 * The apps to offer. The "Google AI Mode" entry only works with the question in
 * its address, which this panel avoids (see the links below).
 */
const CHAT_APPS = Object.values(EXTERNAL_CHAT_PROVIDERS).filter(({ id }) => id !== "gemini");

/** Best-effort clipboard copy — never throws (permissions/non-secure context). */
function copyToClipboard(text: string): Promise<boolean> {
  return (navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("no clipboard"))).then(
    () => true,
    () => false,
  );
}

/**
 * The no-key route to AI: hand the prompt to any free AI chat app, then paste
 * its reply back so the app continues as if it had called the AI itself.
 */
export function ExternalAiPanel({ prompt, onReply }: Props) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function copyPrompt() {
    setCopied(await copyToClipboard(prompt));
  }

  async function applyReply(raw: string) {
    setError(null);
    try {
      await onReply(raw);
    } catch (err) {
      setError(describeError(err, t));
    }
  }

  return (
    <div
      className="space-y-3 p-4 bg-slate-950 border border-slate-800 rounded-xl"
      data-testid="external_ai_panel"
    >
      <p className="text-xs font-semibold text-slate-200">{t.externalTitle}</p>
      <p className="text-[11px] text-slate-400">{t.externalAskStep}</p>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] text-slate-400">
        <button
          type="button"
          id="external_copy_prompt_btn"
          onClick={() => void copyPrompt()}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold"
        >
          {copied ? (
            <Check className="h-3 w-3" aria-hidden />
          ) : (
            <Copy className="h-3 w-3" aria-hidden />
          )}
          <span>{copied ? t.externalCopied : t.externalCopyPrompt}</span>
        </button>
        <span>{t.externalOpen}</span>
        {CHAT_APPS.map((provider) => (
          // Plain address, prompt on the clipboard: a prompt in the address would leave the
          // learner's background in browser history and in the site's request logs.
          <a
            key={provider.id}
            href={provider.homeUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => void copyPrompt()}
            className="font-semibold text-blue-400 hover:text-blue-300 underline"
          >
            {provider.name}
          </a>
        ))}
      </div>

      <details className="text-[11px] text-slate-400">
        <summary className="cursor-pointer select-none">{t.externalShowPrompt}</summary>
        <textarea
          readOnly
          aria-label={t.externalShowPrompt}
          dir="auto"
          value={prompt}
          rows={6}
          className="mt-2 w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-[11px] text-slate-300"
        />
      </details>

      <p className="text-[11px] text-slate-400">{t.externalPasteStep}</p>
      <p className="text-[11px] text-slate-500">{t.externalCopyTip}</p>
      <PasteExternalReply
        label={t.externalPasteLabel}
        placeholder={t.externalPastePlaceholder}
        applyLabel={t.externalApply}
        onApply={(raw) => void applyReply(raw)}
      />

      {error && (
        <div role="alert" className="text-xs text-rose-300 space-y-0.5">
          <p className="font-semibold">{error}</p>
          <p className="text-[11px] text-rose-400/90">{t.externalInvalidHint}</p>
        </div>
      )}
    </div>
  );
}
