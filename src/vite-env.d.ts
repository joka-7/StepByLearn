/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/** Version, commit and build date, replaced at build time (see vite.config.ts). */
declare const __APP_BUILD__: string;

interface ImportMetaEnv {
  /** OAuth Web client ID for Google Drive sync; empty or unset disables cloud sync. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}
