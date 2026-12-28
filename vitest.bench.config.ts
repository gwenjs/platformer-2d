import { defineConfig, mergeConfig } from "vitest/config";
import wasm from "./vitest.wasm.config.js";

/** Times, on the real WASM. Alone, with no other test beside it. */
export default mergeConfig(
  { ...wasm, test: { ...wasm.test, include: [] } },
  defineConfig({ test: { include: ["tests/bench/**/*.bench.ts"], reporters: ["default"] } }),
);
