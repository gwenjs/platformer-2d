/**
 * Writes the files that `gwen eject` copies into a game: one for each actor of `gwen.eject` in
 * `package.json`. It is the source of the ready actor, where each import of the kit reads the public
 * entry that exports the name. A name that no entry exports stops the build: the copy could not run.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { engineEntryAliases } from "@gwenjs/vite";
import { format } from "oxfmt";
import ts from "typescript";
import type { Plugin } from "vite";

interface Manifest {
  readonly name: string;
  readonly version: string;
  readonly exports: Readonly<Record<string, unknown>>;
  readonly gwen: { readonly eject: Readonly<Record<string, { file: string; from: string }>> };
}

/** What a game has with this kit, and may import itself. */
const OF_THE_GAME = /^(@gwenjs\/core(\/|$)|@gwenjs\/physics2d$|#gwen\/(visual|hud)$)/;

const parse = (file: string): ts.SourceFile =>
  ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);

/** Where the module of an import is: a file of `src`, or the name of a package. */
const moduleOf = (file: string, spec: string): string =>
  spec.startsWith(".") ? path.resolve(path.dirname(file), spec).replace(/\.js$/, ".ts") : spec;

/** `<module> <name>` to the public entry that exports it. The main entry goes first. */
function publicNames(root: string, { name, exports }: Manifest): Map<string, string> {
  const found = new Map<string, string>();
  for (const entry of Object.keys(exports).sort()) {
    if (entry === "./package.json") continue;
    const file = path.join(root, "src", `${entry === "." ? "index" : entry.slice(2)}.ts`);
    for (const node of parse(file).statements) {
      if (!ts.isExportDeclaration(node) || !node.exportClause || !node.moduleSpecifier) continue;
      if (!ts.isNamedExports(node.exportClause) || !ts.isStringLiteral(node.moduleSpecifier))
        continue;
      for (const item of node.exportClause.elements) {
        const key = `${moduleOf(file, node.moduleSpecifier.text)} ${item.name.text}`;
        // A name that the entry renames is not the one that the actor imports.
        if (!item.propertyName && !found.has(key)) found.set(key, `${name}${entry.slice(1)}`);
      }
    }
  }
  return found;
}

/** The text of the file to copy. */
async function copyOf(
  actor: string,
  file: string,
  { name, version }: Manifest,
  names: ReadonlyMap<string, string>,
): Promise<string> {
  const source = parse(file);
  const text = source.getFullText();
  const edits: { start: number; end: number; with: string }[] = [];
  const imports = new Map<string, string[]>();
  for (const node of source.statements) {
    if (!ts.isImportDeclaration(node)) continue;
    const spec = ts.isStringLiteral(node.moduleSpecifier) ? node.moduleSpecifier.text : "";
    const bindings = node.importClause?.namedBindings;
    if (node.importClause?.name || !bindings || !ts.isNamedImports(bindings))
      throw new Error(
        `${actor} cannot be copied: it imports "${spec}" without the names it takes.`,
      );
    const core = engineEntryAliases().find(({ find }) => find.test(spec))?.replacement;
    for (const item of bindings.elements) {
      const taken = item.propertyName?.text ?? item.name.text;
      const known = names.get(`${moduleOf(file, spec)} ${taken}`) ?? core ?? spec;
      if (!known.startsWith(`${name}/`) && known !== name && !OF_THE_GAME.test(known))
        throw new Error(
          `${actor} cannot be copied: no entry of ${name} exports ${taken}, that it imports from "${spec}".`,
        );
      const type = node.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword;
      const line = `import ${type ? "type " : ""}{ %s } from ${JSON.stringify(known)};`;
      imports.set(line, [...(imports.get(line) ?? []), item.getText()]);
    }
    edits.push({ start: node.getStart(), end: node.end, with: "" });
  }
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.getText() === "defineActor") {
      const [first] = node.arguments;
      // Two actors of one name in a game: the engine keeps the first one only.
      if (first && ts.isStringLiteral(first))
        edits.push({
          start: first.getStart(),
          end: first.end,
          with: JSON.stringify(first.text.replace(/^.*:/, "")),
        });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  let body = text;
  for (const edit of edits.sort((a, b) => b.start - a.start))
    body = body.slice(0, edit.start) + edit.with + body.slice(edit.end);
  const head = [...imports].map(([line, items]) => line.replace("%s", items.sort().join(", ")));
  const code = [
    `// Copied from ${name} ${version}. This file is yours: change what you want.`,
    // The copy only: its source, in the kit, keeps the licence of the kit.
    "// SPDX-License-Identifier: CC0-1.0",
    "// Use it for anything, with no condition: https://creativecommons.org/publicdomain/zero/1.0/",
    "// The kit that it imports is under MPL-2.0.",
    ...head.sort((a, b) =>
      a.slice(a.indexOf(" from ")).localeCompare(b.slice(b.indexOf(" from "))),
    ),
    "",
    body.replaceAll("/* @__PURE__ */ ", "").trim(),
    "",
  ].join("\n");
  const written = await format(`${actor}.ts`, code);
  const [error] = written.errors;
  if (error) throw new Error(`${actor} cannot be copied: ${error.message}`);
  return written.code;
}

/** The source of a ready actor: the file that its entry takes it from. */
function sourceOf(actor: string, from: string, names: ReadonlyMap<string, string>): string {
  for (const [key, entry] of names)
    if (entry === from && key.endsWith(` ${actor}`)) return key.slice(0, -actor.length - 1);
  throw new Error(`${actor} cannot be copied: ${from} does not export it.`);
}

export function ejectActors(root: string): Plugin {
  return {
    name: "gwen-kit:eject",
    apply: "build",
    async generateBundle() {
      const manifest: Manifest = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
      const names = publicNames(root, manifest);
      for (const [actor, { file, from }] of Object.entries(manifest.gwen.eject))
        this.emitFile({
          type: "asset",
          fileName: path.relative("dist", file),
          source: await copyOf(actor, sourceOf(actor, from, names), manifest, names),
        });
    },
  };
}
