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
    // The real WASM: vitest.wasm.config.ts runs them.
    exclude: ["tests/**/*.wasm.test.ts", "tests/ejected/**"],
    typecheck: {
      enabled: true,
      include: ["tests/types/**/*.test-d.ts"],
      // The types of `dist`, as a game reads them: this program holds no file of `src`.
      tsconfig: "tests/types/tsconfig.json",
    },
  },
});
