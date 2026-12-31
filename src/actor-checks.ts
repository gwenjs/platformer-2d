// What the actors of a level lack, said to the author of the game. Dev only: the build does not know them.
import { invalid } from "./level-checks.js";
import type { PlatformerLevel } from "./level-data.js";
import type { PlatformerActors } from "./level.js";

function* missing(level: PlatformerLevel, actors: Partial<PlatformerActors>): Generator<string> {
  const { blocks, platforms = [], enemies = [], coins = [], respawns = [] } = level;
  // TypeScript says it first, in a game that has it.
  const players = [
    ["hero", [level.hero], "hero"],
    ["blocks", blocks, "block"],
    ["platforms", platforms, "platform"],
    ["enemies", enemies, "enemy"],
    ["coins", coins, "coin"],
    ["respawns", respawns, "respawn"],
  ] as const;
  for (const [name, things, player] of players)
    if (things.length > 0 && !actors[player])
      yield `level.${name} has no actor to play it. Give \`${player}\` in the last argument.`;
  if (level.gravity !== undefined && !actors.gravity)
    yield `The gravity is ${level.gravity}, in the level or in its world, and nothing gives it to the crates. Add \`gravity: useGravity\` to the last argument, with \`import { useGravity } from "@gwenjs/physics2d"\`. For the hero only, write it in the \`hero\` of the level.`;
}

/** Throws the error of `checkLevel` for the actors, once the data of the level is right. */
export function checkActors(level: PlatformerLevel, actors: Partial<PlatformerActors> = {}): void {
  const lines = [...missing(level, actors)];
  if (lines.length > 0) throw invalid(lines, "usePlatformerLevel");
}
