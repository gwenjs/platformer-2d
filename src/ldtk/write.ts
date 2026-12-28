import type { WorldLevel } from "../world/data.js";

/**
 * A level is exported under its name as a text: LDtk takes names that a variable cannot have, such
 * as `class`.
 */
const exported = (names: Iterable<string>): string =>
  [...names].map((name, i) => `level${i} as ${JSON.stringify(name)}`).join(", ");

/** The module that the game imports: each level is a value of its own, that a build can drop. */
export function codeOf(levels: ReadonlyMap<string, WorldLevel>): string {
  const values = [...levels.values()].map(
    (level, i) => `const level${i} = ${JSON.stringify(level)};\n`,
  );
  return `${values.join("")}export { ${exported(levels.keys())} };\n`;
}

/** The types of that module, for any path to `file`. */
export function typesOf(file: string, levels: ReadonlyMap<string, WorldLevel>): string {
  const union = (names: string[]): string =>
    names.map((name) => JSON.stringify(name)).join(" | ") || "never";
  const values = [...levels.values()].map((level, i) => {
    const lists = (["platforms", "enemies", "coins"] as const).filter(
      (list) => level[list]?.length,
    );
    const places = Object.keys(level.places ?? {});
    return `  const level${i}: import("@gwenjs/platformer-2d/ldtk").LdtkLevel<${union(lists)}, ${union(places)}>;\n`;
  });
  return `declare module ${JSON.stringify(`*/${file}`)} {\n${values.join("")}  export { ${exported(levels.keys())} };\n}\n`;
}
