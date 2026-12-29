import { engineEntryAliases } from "@gwenjs/vite";
import { defineConfig } from "vitest/config";

const CONFORMANCE = "tests/conformance.test.ts";

/** The tests read `dist` too: run `pnpm build` first. */
export default defineConfig({
  resolve: { alias: engineEntryAliases() },
  define: { __GWEN_DEV__: "true" },
  test: {
    environment: "node",
    // The plugins import `#gwen/*`: only Vite resolves it, with the alias above.
    server: { deps: { inline: [/@gwenjs\//] } },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/**/*.test.ts"],
          // The real WASM: vitest.wasm.config.ts runs them.
          exclude: ["tests/**/*.wasm.test.ts", "tests/ejected/**", CONFORMANCE],
          typecheck: {
            enabled: true,
            include: ["tests/types/**/*.test-d.ts"],
            // The types of `dist`, as a game reads them: this program holds no file of `src`.
            tsconfig: "tests/types/tsconfig.json",
          },
        },
      },
      {
        extends: true,
        // It reads the whole package, and takes all of a processor: it starts when the other files are done.
        test: { name: "conformance", include: [CONFORMANCE], sequence: { groupOrder: 1 } },
      },
    ],
  },
});
