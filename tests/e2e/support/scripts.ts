/** What the build of a game writes. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";

/** What only the levels of a world put in the scripts of a game. */
export const WORLD = /PLATFORMER:WORLD_MOVE|platformer:door/;

/** The errors of `useGravity` of physics2d name it: a build keeps this text. */
export const GRAVITY = /useGravity/;

/** The names of the ready actors of the kit. Its coin and its door have the names of its events. */
export const READY = /platformer:(hero|block|platform|enemy|score-text)\b/;

/** Every script of the game that this test plays. The other games may be in another job. */
export function scripts(): string {
  const folder = path.join(process.env["E2E_GAMES"] ?? "", test.info().project.name, "dist");
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(path.join(folder, file), "utf8"))
    .join("\n");
}
