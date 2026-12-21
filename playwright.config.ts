import { defineConfig, devices } from "@playwright/test";

/**
 * E2E móvil de la invitación. Usa el servidor de desarrollo con la base local (PGlite)
 * cuando no hay Supabase configurado. Usa Google Chrome instalado (channel: "chrome").
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  use: { baseURL: "http://localhost:3000", locale: "es-CO", trace: "retain-on-failure" },
  // Viewport y táctil de iPhone 13, pero con el motor de Chrome (el instalado en la máquina).
  projects: [{ name: "movil", use: { ...devices["iPhone 13"], browserName: "chromium", channel: "chrome" } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/dev",
    reuseExistingServer: true,
    timeout: 120_000,
    // Base local y envíos simulados SIEMPRE, aunque .env.local apunte a Supabase.
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      SUPABASE_SECRET_KEY: "",
      DATABASE_URL: "",
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      LOCAL_DB_DIR: "e2e",
      WHATSAPP_SEND_ENABLED: "false",
      WHATSAPP_ACCESS_TOKEN: "",
      META_APP_SECRET: "dev-app-secret",
      WHATSAPP_WEBHOOK_VERIFY_TOKEN: "dev-verify-token",
    },
  },
});
