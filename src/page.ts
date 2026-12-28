// Says a mistake of a level, or of a world, on the page of the game. Dev only: a shipped game has none of it.
import { tryUseEngine } from "@gwenjs/kit";

/** Whose message it is: a game, or a file that makes a world. No game runs when that file is read. */
const files = /* @__PURE__ */ new Map<string, object>();
function keyOf(file: string): object {
  const known = files.get(file) ?? {};
  files.set(file, known);
  return known;
}
const shown = /* @__PURE__ */ new WeakMap<object, Element>();
/** Holds the messages, one under the other. */
let list: HTMLElement | undefined;
function close(box?: Element): void {
  box?.remove();
  if (list?.childElementCount === 0) list.remove();
}

/**
 * Shows a message over the game, in place of the last one. With no message, takes it away. GWEN says
 * in the console that a scene is broken: on the page, the author would see an empty game.
 * It goes away when GWEN shows the errors of a scene on the page: gwen#2095.
 */
export function sayOnPage(message?: string, file = ""): void {
  // A script in the head of a page is read before there is a body.
  if (typeof document === "undefined" || document.body === null) return;
  const engine = tryUseEngine();
  const key = engine ?? keyOf(file);
  close(shown.get(key));
  if (message === undefined) return;
  const box = document.createElement("pre");
  box.setAttribute("role", "alert");
  box.title = "Click to close";
  box.style.cssText =
    "margin:0;padding:1rem;background:#300;color:#fcc;white-space:pre-wrap;border-bottom:1px solid";
  // The scenes were not read, so Vite does not load a page that opened on a wrong world again.
  box.textContent = engine
    ? message
    : `${message}\n\nIf this message stays after the fix, load the page again.`;
  // The game may go on in a scene that has no level.
  box.addEventListener("click", () => close(box));
  // The game may have emptied its page.
  if (!list?.isConnected) {
    list = document.createElement("div");
    list.style.cssText = "position:fixed;inset:0 0 auto;z-index:9999";
    document.body.append(list);
  }
  list.append(box);
  if (!shown.has(key)) engine?.hooks.hook("engine:stop", () => close(shown.get(key)));
  shown.set(key, box);
}
