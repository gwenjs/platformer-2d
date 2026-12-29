import { defineConfig } from "vitest/config";
import { project } from "./vitest.wasm.config.js";

/** Times, on the real WASM. Alone, with no other test beside it. */
export default defineConfig({
  test: { projects: [project("bench", ["bench/**/*.bench.ts"])], reporters: ["default"] },
});
