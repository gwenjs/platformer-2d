import { defineStore, useStore } from "#gwen/store";
import type { StoreDefinition } from "#gwen/store";

export interface ScoreOptions {
  coin?: number;
  stomp?: number;
}

export const Score: StoreDefinition<{ points: number }> = /* @__PURE__ */ defineStore(
  "platformer:score",
  () => ({ points: 0 }),
  { scope: "scene" },
);

export function useScore(_options: ScoreOptions = {}): { points: number } {
  return useStore(Score);
}
