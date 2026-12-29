// Plays the games as they are, then with one line changed at a time. Throwaway branch only.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const g = "fixtures/own-parts/";
const p = `${g}plugins/`;
const runs = [
  ["control"],
  ["the camera does not move",
    `${g}src/parts/camera.ts`, "x: at.x", "x: 1000",
    `${p}src/parts/camera.ts`, "use2DCamera({ bounds })", "use2DCamera({ bounds, position: { x: 1000, y: 0 } })",
    `${p}src/parts/camera.ts`, "  onEnter(() => camera.follow(hero.entityId, { lerp: 1 }));\n", "  onEnter(() => void [camera, hero]);\n"],
  ["the coin plays the sound of the jump",
    `${g}src/parts/sounds.ts`, "new Howl({ src: coin })", "new Howl({ src: [jump, coin] })",
    `${p}src/parts/sounds.ts`, "coin: useSound(coin)", "coin: useSound(jump)"],
  ["no key for the jump",
    `${g}src/parts/keys.ts`, `down.has("KeyW")`, `down.has("KeyQ")`,
    `${p}gwen.config.ts`, "[Keys.W]", "[Keys.Q]"],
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
