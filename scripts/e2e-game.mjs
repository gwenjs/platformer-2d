/**
 * Installs the packed kit in a copy of a game of fixtures/, outside this repository, builds the game
 * and serves it: `<game> <folder> <port>`. With `dev` at the end, its dev server serves it.
 * With `three`, the game has its `gwen.three.config.ts`: the same game on another renderer.
 * With `plugins`, the files of its folder `plugins/` take the place of its own ones. With `2`, the
 * ones of the first two folders of `steps/` do, one after the other.
 * Run `pnpm build` first.
 * pnpm reads the `.npmrc` of this repository: the stack harness writes the address of its registry there.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { preview } from "vite";

const [game, folder, port, ...modes] = process.argv.slice(2);
const root = path.resolve(import.meta.dirname, "..");
const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: "inherit" });
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const stepsOf = (from) =>
  existsSync(path.join(from, "steps"))
    ? readdirSync(path.join(from, "steps"))
        .sort()
        .map((step) => path.join("steps", step))
    : [];

cpSync(path.join(root, "fixtures", game), folder, { recursive: true });
if (existsSync(path.join(root, ".npmrc")))
  copyFileSync(path.join(root, ".npmrc"), path.join(folder, ".npmrc"));
const config = path.join(folder, `gwen.${modes[0]}.config.ts`);
if (existsSync(config)) renameSync(config, path.join(folder, "gwen.config.ts"));
const over = modes[0] === "plugins" ? ["plugins"] : stepsOf(folder).slice(0, Number(modes[0] || 0));
for (const files of over) cpSync(path.join(folder, files), folder, { recursive: true });
for (const files of ["plugins", "steps"])
  rmSync(path.join(folder, files), { recursive: true, force: true });
// The levels of a game that are drawn, not written.
if (existsSync(path.join(folder, "draw.mjs"))) run("node", ["draw.mjs", root], folder);
run("pnpm", ["pack", "--pack-destination", folder], root);
const tarball = readdirSync(folder).find((file) => file.endsWith(".tgz"));

// What the author of the game installs, at the versions of this repository.
const { devDependencies } = read(path.join(root, "package.json"));
const names = ["app", "core", "kit", "physics2d", "schema", "vite"].map(
  (name) => `@gwenjs/${name}`,
);
// A game that left the kit says so.
const { kit = true, ...own } = read(path.join(folder, "package.json"));
const manifest = {
  ...own,
  dependencies: {
    ...Object.fromEntries(
      Object.entries(own.dependencies ?? {}).map(([name, range]) => [
        name,
        devDependencies[name] ?? range,
      ]),
    ),
    ...(kit ? { "@gwenjs/platformer-2d": `file:./${tarball}` } : {}),
    ...Object.fromEntries(
      [...names, "typescript", "vite"].map((name) => [name, devDependencies[name]]),
    ),
  },
};
writeFileSync(path.join(folder, "package.json"), JSON.stringify(manifest, null, 2));
run("pnpm", ["install", "--ignore-workspace", "--no-frozen-lockfile"], folder);
run("pnpm", ["build"], folder);
run("pnpm", ["typecheck"], folder);
// The dev server runs until the tests stop it.
if (modes.at(-1) === "dev") run("node", ["dev.mjs", port], folder);

const server = await preview({
  root: folder,
  configFile: false,
  preview: { host: "127.0.0.1", port: Number(port), strictPort: true },
});
server.printUrls();
