import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { Climb, createPlatformerContext, Jump, Move } from "../src/controls.js";
import { PlatformerPlugin } from "../src/index.js";
import { root } from "./support/repo.js";

const src = path.join(root, "src");
const text = readdirSync(src, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".ts"))
  .map((file) => readFileSync(path.join(src, file), "utf8"))
  .join("\n");

describe("the names that a game shares with the kit", () => {
  it("the actions and the input context begin with platformer:", () => {
    expect([Move.name, Jump.name, Climb.name, createPlatformerContext().name]).toEqual([
      "platformer:move",
      "platformer:jump",
      "platformer:climb",
      "platformer:controls",
    ]);
  });

  it("the plugin and its service", () => {
    const { name, provides } = PlatformerPlugin();
    expect({ name, provides }).toEqual({ name: "platformer", provides: ["platformer:settings"] });
  });

  it("every define call of the sources writes a name that begins with platformer:", () => {
    // `defineCollisions`, `defineHooks`, `defineWorld` and `Object.defineProperty` take no name, `defineGwenModule` has the one of its entry, `definePlugin` gives its name in what it returns; `gwen-conformance` reads the hooks.
    const calls = [
      ...text.matchAll(
        /\bdefine(?!Collisions|Hooks|World|Property|GwenModule|Plugin)[A-Z]\w*(?:<[^()]*>)?\(\s*([^\s,)]+)/g,
      ),
    ];
    const names = calls.map(([, first]) => first);
    expect(names).toContain('"platformer:move"');
    expect(names.filter((name) => !/^"platformer:[\w-]+"$/.test(name ?? ""))).toEqual([]);
  });
});
