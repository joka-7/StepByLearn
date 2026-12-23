import { Capacitor } from "@capacitor/core";
import { useEffect, useState } from "react";

/** Chrome's install prompt event; not in the DOM typings because it is not a standard yet. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

function isBeforeInstallPrompt(event: Event): event is BeforeInstallPromptEvent {
  return "prompt" in event && typeof event.prompt === "function";
}

function isAlreadyInstalled(): boolean {
  return Capacitor.isNativePlatform() || window.matchMedia("(display-mode: standalone)").matches;
}

export interface InstallOptions {
  /** True inside the installed app (Android app or installed web app), where nothing needs installing. */
  alreadyInstalled: boolean;
  /** Opens the browser's own install dialog; null when the browser is not offering one right now. */
  promptInstall: (() => Promise<void>) | null;
}

/** What the learner can do to install the app from where they are now. */
export function useInstallPrompt(): InstallOptions {
  const [offered, setOffered] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    function onOffer(event: Event) {
      if (!isBeforeInstallPrompt(event)) return;
      event.preventDefault();
      setOffered(event);
    }
    function onInstalled() {
      setOffered(null);
    }
    window.addEventListener("beforeinstallprompt", onOffer);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onOffer);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return {
    alreadyInstalled: isAlreadyInstalled(),
    promptInstall: offered
      ? async () => {
          await offered.prompt();
          setOffered(null);
        }
      : null,
  };
}
