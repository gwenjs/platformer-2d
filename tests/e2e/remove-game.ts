import { rmSync } from "node:fs";

/** A game with its packages is 90 MB: it does not stay in the temporary folder. */
export default function removeGame(): void {
  const game = process.env["E2E_GAME"];
  if (game !== undefined) rmSync(game, { recursive: true, force: true });
}
