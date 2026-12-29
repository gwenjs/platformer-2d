// Plays the games as they are, then with one line changed at a time. Throwaway branch only.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const g = "fixtures/own-parts/";
const p = `${g}plugins/`;
const runs = [
  ["control"],
  ["the camera stays after its scene", `${g}src/parts/camera.ts`, "  onCleanup(() => cameras.clearFrame());\n", "  onCleanup(() => {});\n"],
  ["game B depends on @gwenjs/assets", `${g}package.json`, `"@gwenjs/renderer-html"`, `"@gwenjs/assets": "*",\n    "@gwenjs/renderer-html"`],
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
  for (const [file, text] of saved.reverse()) writeFileSync(file, text);
  result.push(`${name}: ${status === 0 ? "GREEN" : "RED"}`);
}
console.log(`\n##### RESULT\n${result.join("\n")}`);
process.exit(result.every((line, i) => line.endsWith(i === 0 ? "GREEN" : "RED")) ? 0 : 1);
