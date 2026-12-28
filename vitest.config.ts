import { engineEntryAliases } from "@gwenjs/vite";
import { defineConfig } from "vitest/config";

/** The tests read `dist` too: run `pnpm build` first. */
export default defineConfig({
  resolve: { alias: engineEntryAliases() },
  define: { __GWEN_DEV__: "true" },
  test: {
    environment: "node",
    // The plugins import `#gwen/*`: only Vite resolves it, with the alias above.
    server: { deps: { inline: [/@gwenjs\//] } },
    include: ["tests/**/*.test.ts"],
    exclude: ["tests/**/*.wasm.test.ts"],
  },
});
