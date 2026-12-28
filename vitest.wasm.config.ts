import path from "node:path";
import { gwen } from "@gwenjs/vite";
import { defineConfig } from "vitest/config";

/** The real WASM of physics2d, through a real engine, in the project of `tests/gwen.config.ts`. */
export default defineConfig({
  root: path.join(import.meta.dirname, "tests"),
  plugins: gwen(),
  define: { __GWEN_DEV__: "true" },
  test: {
    environment: "node",
    // The plugins import `#gwen/*`, which only Vite resolves.
    server: { deps: { inline: [/@gwenjs\//] } },
    include: ["**/*.wasm.test.ts"],
  },
});
