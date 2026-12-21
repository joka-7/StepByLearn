import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { I18nContext } from "./context";
import { LOCALE_STORAGE_KEY, directionOf, storedLocale, type Locale } from "./locale";
import { strings } from "./strings";

/** Holds the chosen language, saves it, and keeps <html lang dir> in step so layout mirrors for Hebrew. */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(storedLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = directionOf(locale);
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Private mode: the choice still applies until the page closes.
    }
    setLocaleState(next);
  }, []);

  const value = useMemo(() => ({ locale, t: strings[locale], setLocale }), [locale, setLocale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
