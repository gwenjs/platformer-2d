// Says a mistake of a level on the page of the game. Dev only: a shipped game has none of it.
import { tryUseEngine } from "@gwenjs/kit";

/** The message of each game. */
const shown = /* @__PURE__ */ new WeakMap<object, Element>();

/**
 * Shows a message over the game, in place of the last one. With no message, takes it away. GWEN says
 * in the console that a scene is broken: on the page, the author would see an empty game.
 * It goes away when GWEN shows the errors of a scene on the page: gwen#2095.
 */
export function sayOnPage(message?: string): void {
  const engine = tryUseEngine();
  if (engine === undefined || typeof document === "undefined") return;
  shown.get(engine)?.remove();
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
  if (!shown.has(engine)) engine.hooks.hook("engine:stop", () => shown.get(engine)?.remove());
  shown.set(engine, box);
}
