import type { PhysicsGroup } from "@gwenjs/physics2d";
import { Groups } from "../../src/index.js";

const touch = (a: PhysicsGroup, b: PhysicsGroup): boolean =>
  (a.membership & b.filter) !== 0 && (b.membership & a.filter) !== 0;

/** For each group of the kit, the groups it touches, in the order of `Groups`. */
export function touching(): Record<string, string[]> {
  const groups = Object.entries(Groups);
  return Object.fromEntries(
    groups.map(([name, group]) => [
      name,
      groups.filter(([, other]) => touch(group, other)).map(([other]) => other),
    ]),
  );
}
