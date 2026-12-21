import { en, type Strings } from "./en";
import { fr } from "./fr";
import { he } from "./he";
import type { Locale } from "./locale";

export type { Strings };
export const strings: Record<Locale, Strings> = { en, he, fr };
