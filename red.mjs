// Plays the games as they are, then with one line changed at a time. Throwaway branch only.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const g = "fixtures/alone/";
const runs = [
  ["control"],
  ["the tape goes on in a pause", `${g}src/tape.ts`, "if (dt > 0) step += 1;", "if (dt >= 0) step += 1;"],
  ["the game depends on howler", `${g}package.json`, `"type": "module",`, `"type": "module",\n  "dependencies": { "howler": "2.2.4" },`],
];
const result = [];
for (const [name, file, from, to] of runs) {
  const text = file && readFileSync(file, "utf8");
  if (file) {
    if (text.split(from).length !== 2) throw new Error(`not once in ${file}: ${from}`);
    writeFileSync(file, text.replace(from, to));
  }
  console.log(`\n##### ${name}`);
  if (file?.startsWith("src/")) spawnSync("pnpm", ["build"], { stdio: "inherit" });
  const { status } = spawnSync("pnpm", ["test:e2e"], { stdio: "inherit" });
  if (file) writeFileSync(file, text);
  if (file?.startsWith("src/")) spawnSync("pnpm", ["build"], { stdio: "inherit" });
  result.push(`${name}: ${status === 0 ? "GREEN" : "RED"}`);
}
console.log(`\n##### RESULT\n${result.join("\n")}`);
process.exit(result.every((line, i) => line.endsWith(i === 0 ? "GREEN" : "RED")) ? 0 : 1);
