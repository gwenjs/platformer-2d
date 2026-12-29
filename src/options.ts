// What a game gives in its config, where nothing checks its types.
import { formatReceived } from "@gwenjs/schema";
import type { GwenConfigIssue } from "@gwenjs/schema";
import type { PlatformerControls } from "./keys.js";
import { KIT_SETTINGS } from "./settings.js";

type Rule = readonly [expected: string, is: (value: unknown) => boolean];

/** The keys of `@gwenjs/input`, that a game may not have. */
const CODES =
  /^(?:Key[A-Z]|Digit\d|F(?:[1-9]|1[0-2])|Arrow(?:Up|Down|Left|Right)|Numpad(?:\d|Add|Subtract|Multiply|Divide|Enter|Decimal)|(?:Shift|Control|Alt|Meta|Bracket)(?:Left|Right)|Page(?:Up|Down)|(?:Caps|Num|Scroll)Lock|Space|Enter|Escape|Backspace|Tab|Delete|Insert|Home|End|Semicolon|Quote|Backquote|Backslash|Comma|Period|Slash|Minus|Equal)$/;
const isKey = (value: unknown): boolean => typeof value === "string" && CODES.test(value);
const isKeys = (value: unknown): boolean => Array.isArray(value) && value.every(isKey);
const isRecord = (value: unknown): value is object =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const NUMBER: Rule = ["a finite number", Number.isFinite];
const KEY: Rule = ['the code of a key, such as "KeyA"', isKey];
const CONTROLS: Readonly<Record<keyof PlatformerControls, Rule>> = {
  left: KEY,
  right: KEY,
  up: KEY,
  down: KEY,
  jump: ['a list of codes, such as ["KeyW"]', isKeys],
};
const SETTINGS = new Map(Object.keys(KIT_SETTINGS).map((name) => [name, NUMBER]));

function check(given: object, rules: ReadonlyMap<string, Rule>, at = ""): GwenConfigIssue[] {
  const unknown: Rule = [`one of ${[...rules.keys()].join(", ")}`, () => false];
  return Object.entries(given).flatMap(([name, value]: [string, unknown]) => {
    const [expected, is] = rules.get(name) ?? unknown;
    if (value === undefined || is(value)) return [];
    const received = formatReceived(value);
    return [{ path: at + name, expected, received, owner: "@gwenjs/platformer-2d" }];
  });
}

/** What is wrong in the settings of a game, one line for each mistake. */
export const checkSettings = (given: object): GwenConfigIssue[] => check(given, SETTINGS);

/** The same for the options of `platformer()`: the settings, and `controls`. */
export function checkOptions(given: { readonly controls?: unknown }): GwenConfigIssue[] {
  const { controls } = given;
  return [
    ...check(given, new Map([...SETTINGS, ["controls", ["an object", isRecord]]])),
    ...(isRecord(controls) ? check(controls, new Map(Object.entries(CONTROLS)), "controls.") : []),
  ];
}
