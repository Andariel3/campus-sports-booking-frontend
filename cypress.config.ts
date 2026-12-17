import { defineConfig } from "cypress";

// Configurare Cypress pentru testele end-to-end (TC-E2E-01 din Testiny, IP-57 în Jira)
export default defineConfig({
  e2e: {
    baseUrl: "http://localhost:8200",
    specPattern: "cypress/e2e/**/*.cy.ts",
    supportFile: false,
    viewportWidth: 1280,
    viewportHeight: 800,
    defaultCommandTimeout: 10000,
    video: false,
  },
});
