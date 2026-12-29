// Plays the games as they are, then with one line changed at a time. Throwaway branch only.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const g = "fixtures/leave/steps/";
const runs = [
  ["control"],
  ["the hero with no kit climbs, step 1 changes only the speed", `${g}4-no-kit/src/actors/Hero.ts`, "useCharacterController({ stepHeight: 0 })", "useCharacterController()", `${g}1-setting/src/scenes/Level.ts`, "  jump: 500,\n  gravity: 1200,\n", ""],
  ["the game starts with the setting of step 1", "fixtures/leave/src/scenes/Level.ts", "const level = {\n", "const level = {\n  jump: 500,\n  gravity: 1200,\n"],
];
const result = [];
for (const [name, ...changes] of runs) {
  const saved = [];
  for (let i = 0; i < changes.length; i += 3) {
    const [file, from, to] = changes.slice(i, i + 3);
    const text = readFileSync(file, "utf8");
    if (text.split(from).length !== 2) throw new Error(`not once in ${file}: ${from}`);
    saved.push([file, text]);
    writeFileSync(file, text.replace(from, to));
  }
  console.log(`\n##### ${name}`);
  const { status } = spawnSync("pnpm", ["test:e2e"], { stdio: "inherit" });
  for (const [file, text] of saved) writeFileSync(file, text);
  result.push(`${name}: ${status === 0 ? "GREEN" : "RED"}`);
}
console.log(`\n##### RESULT\n${result.join("\n")}`);
process.exit(result.every((line, i) => line.endsWith(i === 0 ? "GREEN" : "RED")) ? 0 : 1);
