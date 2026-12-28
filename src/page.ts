// Says a mistake of a level, or of a world, on the page of the game. Dev only: a shipped game has none of it.
import { tryUseEngine } from "@gwenjs/kit";

/** `defineWorld` runs when its file is read: there is no game yet. */
const NO_GAME = {};
/** The message of each game. */
const shown = /* @__PURE__ */ new WeakMap<object, Element>();

/**
 * Shows a message over the game, in place of the last one. With no message, takes it away. GWEN says
 * in the console that a scene is broken: on the page, the author would see an empty game.
 * It goes away when GWEN shows the errors of a scene on the page: gwen#2095.
 */
export function sayOnPage(message?: string): void {
  if (typeof document === "undefined") return;
  const engine = tryUseEngine();
  const game = engine ?? NO_GAME;
  shown.get(game)?.remove();
  if (message === undefined) return;
  const box = document.createElement("pre");
  box.setAttribute("role", "alert");
  box.title = "Click to close";
  box.style.cssText =
    "position:fixed;inset:0 0 auto;z-index:9999;margin:0;padding:1rem;background:#300;color:#fcc;white-space:pre-wrap";
  box.textContent = message;
  // The game may go on in a scene that has no level.
  box.addEventListener("click", () => box.remove());
  document.body.append(box);
  if (!shown.has(game)) engine?.hooks.hook("engine:stop", () => shown.get(game)?.remove());
  shown.set(game, box);
}
