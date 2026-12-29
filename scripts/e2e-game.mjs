/**
 * Installs the packed kit in a copy of a game of fixtures/, outside this repository, builds the game
 * and serves it: `<game> <folder> <port>`. With `dev` at the end, its dev server serves it.
 * With `three`, the game has its `gwen.three.config.ts`: the same game on another renderer.
 * With `tuned`, its `gwen.tuned.config.ts`: the same game with the options of `platformer()`.
 * With `plugins`, the files of its folder `plugins/` take the place of its own ones. With `2`, the
 * ones of the first two folders of `steps/` do, one after the other.
 * With `eject`, the game owns each ready actor: `gwen eject` copies it.
 * The game `template` is the one of `template/`, made from the packed kit as `gwen init` makes it.
 * With `dev`, its own `gwen dev` serves it. With `tutorial`, it is changed as docs/guide/your-first-platformer.md says, one section after the other.
 * Run `pnpm build` first.
 * pnpm reads the `.npmrc` of this repository: the stack harness writes the address of its registry there.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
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

const template = game === "template";
if (template) mkdirSync(folder);
else cpSync(path.join(root, "fixtures", game), folder, { recursive: true });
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
if (template) {
  // The files that npm gives: one that is not in the package is missing here too.
  run("tar", ["-xzf", tarball, "--strip-components=2", "package/template"], folder);
  renameSync(path.join(folder, "_gitignore"), path.join(folder, ".gitignore"));
}

// What the author of the game installs, at the versions of this repository.
const { devDependencies } = read(path.join(root, "package.json"));
const names = ["app", "core", "kit", "physics2d", "schema", "vite"].map(
  (name) => `@gwenjs/${name}`,
);
// A game that left the kit says so.
const { kit = true, ...own } = read(path.join(folder, "package.json"));
// A game of the template keeps its own list. The registry of the stack holds one version of each
// package of GWEN, under the tag `integration`: the next versions, that the template names, are not out.
const ofStack = (packages) =>
  Object.fromEntries(
    Object.entries(packages).map(([name, range]) => {
      if (name === "@gwenjs/platformer-2d") return [name, `file:./${tarball}`];
      return [name, name.startsWith("@gwenjs/") ? "integration" : range];
    }),
  );
const ofTemplate = () => ({
  ...own,
  name: "my-game",
  dependencies: ofStack(own.dependencies),
  devDependencies: ofStack(own.devDependencies),
});
const ofFixture = () => ({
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
});
const manifest = template ? ofTemplate() : ofFixture();
const eject = modes[0] === "eject";
if (eject) manifest.devDependencies = { "@gwenjs/cli": "integration" };
writeFileSync(path.join(folder, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);
run("pnpm", ["install", "--ignore-workspace", "--no-frozen-lockfile"], folder);
const build = () => ["build", "typecheck"].forEach((script) => run("pnpm", [script], folder));
if (modes[0] === "tutorial") {
  const page = path.join(root, "docs", "guide", "your-first-platformer.md");
  let count = 0;
  for (const section of readFileSync(page, "utf8").split("\n## ")) {
    const blocks = [...section.matchAll(/^```ts\n\/\/ (\S+)\n(.*?)^```$/gms)];
    for (const [, file, code] of blocks) {
      mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
      writeFileSync(path.join(folder, file), code);
    }
    if (blocks.length === 0) continue;
    // The game is whole after each section, not at the end only: the tests play `<folder>-1` too.
    build();
    count += 1;
    cpSync(path.join(folder, "dist"), path.join(`${folder}-${count}`, "dist"), { recursive: true });
  }
}
const KIT = "@gwenjs/platformer-2d";
if (eject) {
  // As in each game of the CLI: it writes the types of `#gwen/hud`.
  run("pnpm", ["exec", "gwen", "prepare"], folder);
  for (const actor of Object.keys(read(path.join(root, "package.json")).gwen.eject)) {
    const args = ["exec", "gwen", "eject", KIT, actor];
    const said = execFileSync("pnpm", args, { cwd: folder, encoding: "utf8" });
    process.stdout.write(said);
    // What the author of the game does then: each line that the command shows takes its new text.
    const places = [...said.matchAll(/^(src\/\S+):\d+\n((?: {2}[-+] .*\n)+)/gm)];
    if (said.includes("change its import") !== places.length > 0)
      throw new Error("no line to change");
    for (const [, file, lines] of places) {
      const marked = (mark) => lines.match(new RegExp(`(?<=^  \\${mark} ).*`, "gm")).join("\n");
      const source = readFileSync(path.join(folder, file), "utf8");
      const changed = source.replace(marked("-"), marked("+"));
      if (changed === source) throw new Error(`${file} does not have the line that gwen shows`);
      writeFileSync(path.join(folder, file), changed);
    }
  }
}
if (template) for (const check of ["format:check", "lint"]) run("pnpm", [check], folder);
build();
// The dev server runs until the tests stop it.
if (modes.at(-1) === "dev" && template) run("pnpm", ["dev", "--port", port], folder);
else if (modes.at(-1) === "dev") run("node", ["dev.mjs", port], folder);

const server = await preview({
  root: folder,
  configFile: false,
  preview: { host: "127.0.0.1", port: Number(port), strictPort: true },
});
server.printUrls();
