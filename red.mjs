// Plays the games as they are, then with one line changed at a time. Throwaway branch only.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const g = "fixtures/own-parts/";
const runs = [
  ["control"],
  ["no sounds in the scene", `${g}src/scenes/Level.ts`, "  usePlatformerSounds(useSounds());\n", "  useSounds();\n"],
  ["no camera in the scene", `${g}src/scenes/Level.ts`, "  useCamera(hero, bounds);\n", ""],
  ["no keys for the hero", `${g}src/actors/Hero.ts`, "intent: useKeys()", "intent: () => ({ x: 0, jumpPressed: false, jumpHeld: false })"],
  ["game B depends on @gwenjs/input", `${g}package.json`, `"@gwenjs/renderer-html"`, `"@gwenjs/input": "*",\n    "@gwenjs/renderer-html"`],
];
const result = [];
for (const [name, file, from, to] of runs) {
  const text = file && readFileSync(file, "utf8");
  if (file) {
    if (text.split(from).length !== 2) throw new Error(`not once in ${file}: ${from}`);
    writeFileSync(file, text.replace(from, to));
  }
  console.log(`\n##### ${name}`);
  const { status } = spawnSync("pnpm", ["test:e2e"], { stdio: "inherit" });
  if (file) writeFileSync(file, text);
  result.push(`${name}: ${status === 0 ? "GREEN" : "RED"}`);
}
console.log(`\n##### RESULT\n${result.join("\n")}`);
process.exit(result.every((line, i) => line.endsWith(i === 0 ? "GREEN" : "RED")) ? 0 : 1);
