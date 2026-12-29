import { cpSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { root } from "./repo.js";

/** The packages that every game of the kit has. */
const NEEDED = ["core", "kit", "physics2d", "schema"];

/**
 * Installs the built kit in the folder of a game, with the packages that every game has and the ones of
 * `more`, and lists them all in its `package.json`. The other ones are missing there. Run `pnpm build` first.
 */
export function installKit(folder: string, more: readonly string[] = []): void {
  const packages = path.join(folder, "node_modules/@gwenjs");
  mkdirSync(packages, { recursive: true });
  // A copy: a link leads to the packages of this repository, which has them all.
  for (const file of ["dist", "package.json"])
    cpSync(path.join(root, file), path.join(packages, "platformer-2d", file), { recursive: true });
  for (const name of [...NEEDED, ...more])
    symlinkSync(path.join(root, "node_modules/@gwenjs", name), path.join(packages, name), "dir");
  const names = ["platformer-2d", ...NEEDED, ...more];
  const dependencies = names.map((name) => [
    `@gwenjs/${name}`,
    `link:./node_modules/@gwenjs/${name}`,
  ]);
  writeFileSync(
    path.join(folder, "package.json"),
    JSON.stringify({ private: true, dependencies: Object.fromEntries(dependencies) }),
  );
}
