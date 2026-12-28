import { onAnyContact, useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import { Groups } from "../../src/index.js";
import { openWorld } from "./world.js";

/**
 * For each group of the kit, the groups it touches, in the order of `Groups`. Each pair is two boxes
 * at one place of a real world: a group shows no bit to read.
 */
export async function touching(): Promise<Record<string, string[]>> {
  const groups = Object.entries(Groups);
  const { engine, spawn, advance } = await openWorld();
  const met = new Set<string>();
  engine.run(() => onAnyContact((a, b) => void met.add(`${a} ${b}`).add(`${b} ${a}`)));
  const table: Record<string, string[]> = {};
  let x = 0;
  for (const [name, group] of groups) {
    const row: string[] = [];
    table[name] = row;
    for (const [other, otherGroup] of groups) {
      x += 100;
      const pair = [];
      for (const side of [group, otherGroup])
        pair.push(
          await spawn(x, 0, () => {
            useDynamicBody();
            useBoxCollider({ w: 20, h: 20, group: side });
          }),
        );
      await advance(2);
      if (met.has(pair.join(" "))) row.push(other);
    }
  }
  return table;
}
