// Plays the games as they are, then with one line changed at a time. Throwaway branch only.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const g = "fixtures/leave/steps/";
const runs = [
  ["control"],
  ["step 1 changes no setting, step 4 keeps the kit", `${g}1-setting/src/scenes/Level.ts`, "  run: 120,\n", "", `${g}4-no-kit/package.json`, `"kit": false`, `"kit": true`],
  ["step 3 forgets the block", `${g}3-scene/src/scenes/Level.ts`, "    block.spawn({ w: 40, h: 40 }, { at: [160, 280] });\n", ""],
  ["the hero of step 2 has no keys, the one of step 4 does not jump", `${g}2-hero/src/actors/Hero.ts`, "intent: usePlayerIntent()", "intent: () => ({ x: 0, jumpPressed: false, jumpHeld: false })", `${g}4-no-kit/src/actors/Hero.ts`, "? -500 : 0", "? 0 : 0"],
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
