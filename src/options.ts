// The settings that a game gives in its config, where nothing checks their types.
import { formatReceived } from "@gwenjs/schema";
import type { GwenConfigIssue } from "@gwenjs/schema";
import { KIT_SETTINGS } from "./settings.js";

/** What is wrong in the settings of a game, one line for each mistake. */
export function checkSettings(given: object): GwenConfigIssue[] {
  return Object.entries(given).flatMap(([path, value]: [string, unknown]) => {
    const known = Object.hasOwn(KIT_SETTINGS, path);
    if (known && Number.isFinite(value)) return [];
    const expected = known ? "a finite number" : `one of ${Object.keys(KIT_SETTINGS).join(", ")}`;
    const received = known ? formatReceived(value) : `"${path}"`;
    return [{ path, expected, received, owner: "@gwenjs/platformer-2d" }];
  });
}
