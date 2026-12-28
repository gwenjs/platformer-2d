import type { EntityId } from "@gwenjs/schema";

export interface CoinOptions {
  w: number;
  h: number;
  onTake?: (hero: EntityId) => void;
}

export function useCoin(_options: CoinOptions): void {}
