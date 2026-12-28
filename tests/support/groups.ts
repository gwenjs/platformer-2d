import { onAnyContact, useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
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
  // Each pair once: a world holds 64 entities.
  const pairs = groups.flatMap((one, i) => groups.slice(i).map((two) => [one, two] as const));
  const touches = new Set<string>();
  for (const [i, [one, two]] of pairs.entries()) {
    const boxes: EntityId[] = [];
    for (const [, group] of [one, two])
      boxes.push(
        await spawn(i * 100, 0, () => {
          useDynamicBody();
          useBoxCollider({ w: 20, h: 20, group });
        }),
      );
    await advance(2);
    if (met.has(boxes.join(" "))) touches.add(`${one[0]} ${two[0]}`).add(`${two[0]} ${one[0]}`);
  }
  const names = groups.map(([name]) => name);
  return Object.fromEntries(
    names.map((name) => [name, names.filter((other) => touches.has(`${name} ${other}`))]),
  );
}
