import { createContext, useContext } from "react";
import type { Locale } from "./locale";
import { strings, type Strings } from "./strings";

export interface I18nValue {
  locale: Locale;
  t: Strings;
  setLocale: (next: Locale) => void;
}

export const I18nContext = createContext<I18nValue>({
  locale: "en",
  t: strings.en,
  setLocale: () => {},
});

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}
