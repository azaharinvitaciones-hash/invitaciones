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
  webServer: { command: "npm run dev", url: "http://localhost:3000/dev", reuseExistingServer: true, timeout: 120_000 },
});
