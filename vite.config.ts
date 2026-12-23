import { execSync } from "node:child_process";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { buildCsp, parseExtraConnectSources } from "./src/csp";

/** Short commit id of what is being built: the host's variable on Vercel/CI, else git, else "dev". */
function commitId(): string {
  const fromHost = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA;
  if (fromHost) return fromHost.slice(0, 7);
  try {
    return execSync("git rev-parse --short=7 HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "dev";
  }
}

/** Shown in Settings so a learner and a maintainer can tell which build is running. */
function buildLabel(): string {
  const date = new Date().toISOString().slice(0, 10);
  return `${process.env.npm_package_version ?? "0"} · ${commitId()} · ${date}`;
}

/**
 * Injects the Content-Security-Policy (src/csp.ts) into the production HTML
 * only: the dev server needs an inline script for hot reload. Being in the page
 * rather than an HTTP header, it also covers the copy bundled in the Android app.
 */
function contentSecurityPolicy(extraConnectSources: readonly string[]): Plugin {
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: buildCsp(extraConnectSources) },
        injectTo: "head-prepend",
      },
    ],
  };
}

// Pure client-side SPA — no backend. `base: "./"` keeps asset paths relative so
// the built site works when served from any static host or subpath.
export default defineConfig(({ mode }) => {
  // CSP_EXTRA_CONNECT_SRC (not VITE_-prefixed: it is build configuration, not app
  // code) lets a self-hoster allow e.g. an Ollama server on their network.
  const env = loadEnv(mode, process.cwd(), "");
  return {
    define: { __APP_BUILD__: JSON.stringify(buildLabel()) },
    base: "./",
    plugins: [
      react(),
      tailwindcss(),
      contentSecurityPolicy(parseExtraConnectSources(env.CSP_EXTRA_CONNECT_SRC)),
      VitePWA({
        registerType: "autoUpdate",
        manifest: false,
        // Registered by hand in main.tsx so the Android app (whose WebView would
        // keep serving the previous version after an update) can skip it.
        injectRegister: false,
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
          // The privacy page is a separate static file; without this an
          // installed app would answer /privacy.html with the app shell.
          navigateFallbackDenylist: [/^\/privacy(\.(he|fr))?\.html$/],
        },
      }),
    ],
  };
});
