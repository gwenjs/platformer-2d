// The same games on the same packages, twice: as they are, then with the way around in each dev.mjs.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const play = (name) => {
  console.log(`##### ${name}`);
  const { status } = spawnSync("pnpm", ["test:e2e"], { stdio: "inherit" });
  console.log(`##### END ${name}: exit ${status}`);
  return status;
};
const without = play("WITHOUT the way around");
for (const game of ["cave", "ldtk", "own-parts", "two-levels"]) {
  const file = `fixtures/${game}/dev.mjs`;
  const text = readFileSync(file, "utf8");
  const next = text.replace(
    "  plugins: gwen(),\n",
    '  plugins: gwen(),\n  optimizeDeps: { include: ["@gwenjs/camera-core"] },\n',
  );
  if (next === text) throw new Error(`nothing changed in ${file}`);
  writeFileSync(file, next);
}
const withIt = play("WITH the way around");
process.exit(without !== 0 && withIt === 0 ? 0 : 1);
