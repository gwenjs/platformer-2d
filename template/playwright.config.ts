import { defineConfig } from "@playwright/test";

const url = "http://localhost:4173";

/** `npm test` builds the game, opens it in a browser, and runs the files of tests/. */
export default defineConfig({
  testDir: "tests",
  use: { baseURL: url },
  webServer: { command: "npm run build && npm run preview", url },
});
