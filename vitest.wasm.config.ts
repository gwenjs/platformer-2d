import { engineEntryAliases } from "@gwenjs/vite";
import { defineConfig } from "vitest/config";

/** The real WASM of physics2d, through a real engine. */
export default defineConfig({
  resolve: { alias: engineEntryAliases() },
  define: { __GWEN_DEV__: "true" },
  test: {
    environment: "node",
    // The plugins import `#gwen/*`: only Vite resolves it, with the alias above.
    server: { deps: { inline: [/@gwenjs\//] } },
    include: ["tests/**/*.wasm.test.ts"],
  },
});
