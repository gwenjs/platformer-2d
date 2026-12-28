import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { defineGwenModule } from "@gwenjs/kit/module";
import { checkNames, checkOptions, invalid, openProject, readLevels } from "./level.js";
import type { LdtkOptions } from "./level.js";
import type { Project } from "./project.js";
import { codeOf, namesOf, typesOf } from "./write.js";

/** What Vite has for the page. */
interface Page {
  readonly name: string;
  readonly moduleGraph: { getModulesByFile(file: string): Iterable<unknown> | undefined };
}

const nothing = (): void => {};
/** A project of the game. `opened` gets each other file that its levels are in. */
function projectAt(root: string, file: string, opened: (file: string) => void = nothing): Project {
  const open = (name: string): string => {
    const other = path.join(path.dirname(file), name);
    opened(other);
    return readFileSync(other, "utf8");
  };
  return openProject(path.relative(root, file), readFileSync(file, "utf8"), open);
}

/** The projects of a game, by their path from its root. */
function projectsIn(root: string): Map<string, Project> {
  const src = path.join(root, "src");
  const files = (existsSync(src) ? readdirSync(src, { recursive: true, encoding: "utf8" }) : [])
    // LDtk keeps the backups of a project beside it, with the same name.
    .filter((file) => file.endsWith(".ldtk") && !file.split(path.sep).includes("backups"))
    .map((file) => path.join("src", file))
    .sort();
  const names = new Map<string, string>();
  for (const file of files) {
    const same = names.get(path.basename(file));
    if (same !== undefined)
      throw invalid(
        `${same} and ${file} have the same name: TypeScript cannot tell one from the other. Rename one.`,
      );
    names.set(path.basename(file), file);
  }
  return new Map(files.map((file) => [file, projectAt(root, path.join(root, file))]));
}

/** Writes the names of the projects, of their levels and of their places, for TypeScript. */
function writeTypes(root: string, options: LdtkOptions): void {
  const write = (name: string, text: string): void => {
    const file = path.join(root, ".gwen/types", name);
    if (existsSync(file) && readFileSync(file, "utf8") === text) return;
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const projects = projectsIn(root);
  if (projects.size === 0 && !existsSync(path.join(root, ".gwen/types/ldtk.d.ts"))) return;
  // Before the config is read: an editor then offers the names that it misses.
  write("ldtk-names.d.ts", namesOf([...projects.values()]));
  if (projects.size > 0) checkNames(projects.values(), options);
  const types = [...projects].map(([file, project]) =>
    typesOf(path.basename(file), readLevels(file, project, options)),
  );
  write("ldtk.d.ts", types.join(""));
}

/**
 * Reads the projects of the editor LDtk: `import { Cave } from "./levels/world.ldtk"` gives the
 * level `Cave`, as if it was written by hand.
 *
 * @example
 * ```ts
 * // gwen.config.ts
 * modules: [ldtk({ solid: ["dirt"], entities: { Player: "hero", Coin: "coins", Tree: false } })],
 * ```
 */
export const ldtk = defineGwenModule<LdtkOptions>({
  meta: { name: "@gwenjs/platformer-2d/ldtk" },
  validate: checkOptions,
  setup(options, kit) {
    // `gwen prepare` runs in the folder of the game, and does not start Vite.
    writeTypes(process.cwd(), options);
    let root = process.cwd();
    /** What the page has of each project. */
    const made = new Map<string, string>();
    /** The mistake of the last save. */
    let wrong: unknown;
    const codeAt = (file: string, opened?: (file: string) => void): string =>
      codeOf(readLevels(path.relative(root, file), projectAt(root, file, opened), options));
    kit.addVitePlugin({
      name: "platformer-2d:ldtk",
      configResolved(config: { readonly root: string }) {
        root = config.root;
        writeTypes(root, options);
      },
      load(this: { addWatchFile(file: string): void }, id: string) {
        if (!id.endsWith(".ldtk")) return null;
        if (wrong !== undefined) throw wrong;
        const code = codeAt(id, (file) => this.addWatchFile(file));
        made.set(id, code);
        return { code, map: { mappings: "" }, moduleType: "js" };
      },
      hotUpdate(this: { readonly environment: Page }, { file }: { readonly file: string }) {
        const { name, moduleGraph } = this.environment;
        if (name !== "client" || !/\.ldtkl?$/.test(file)) return undefined;
        const failed = wrong !== undefined;
        try {
          writeTypes(root, options);
          // A colour or a tile was changed: the page has nothing to do. After a mistake it gets all
          // of its projects: the message goes away.
          const changed = [...made]
            .filter(([id, code]) => existsSync(id) && (failed || codeAt(id) !== code))
            .flatMap(([id]) => [...(moduleGraph.getModulesByFile(id) ?? [])]);
          wrong = undefined;
          return changed;
        } catch (error) {
          // Vite says it on the page, and the game goes on with the level it has.
          wrong = error;
          throw error;
        }
      },
    });
  },
});
