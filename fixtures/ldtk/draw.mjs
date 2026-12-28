// Draws the levels of this game: the platformer sample of LDtk, with what the author of a game adds
// to it in the editor. The argument is the root of the repository.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

const sample = path.join(process.argv[2], "tests/fixtures/ldtk/platformer-1.5.3.ldtk.gz");
const project = JSON.parse(gunzipSync(readFileSync(sample)).toString("utf8"));
const [cave, , bottom] = project.levels;
[cave.identifier, bottom.identifier] = ["Cave", "Bottom"];
const thingsOf = (level) => level.layerInstances[0].entityInstances;
const one = (name) => thingsOf(cave).find(({ __identifier }) => __identifier === name);

/** Puts a copy of an entity with its feet at the middle of this cell. */
function place(level, entity, [x, y], fields = {}) {
  const fieldInstances = Object.entries(fields).map(([name, value]) => ({
    __identifier: name,
    __type: "String",
    __value: value,
  }));
  const px = [x * 16 + 8, (y + 1) * 16];
  thingsOf(level).push({ ...entity, px, __grid: [x, y], fieldInstances });
}
place(cave, one("Chest"), [13, 12]);
place(cave, one("Door"), [15, 12], { name: "out" });
place(bottom, one("Door"), [12, 10], { name: "gate" });
// The other doors of the sample have no name.
for (const level of [cave, bottom])
  level.layerInstances[0].entityInstances = thingsOf(level).filter(
    ({ __identifier, fieldInstances: [field] }) =>
      __identifier !== "Door" || field.__identifier === "name",
  );
// It comes and goes at the right of the gate.
const patrol = thingsOf(bottom)[0].fieldInstances.find((field) => field.__identifier === "patrol");
patrol.__value = [{ cx: 16, cy: 10 }];

const levels = path.join(import.meta.dirname, "src/levels");
mkdirSync(levels, { recursive: true });
writeFileSync(path.join(levels, "world.ldtk"), JSON.stringify(project, null, "\t"));
