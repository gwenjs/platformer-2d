// @ts-check
/** The kit, as a game names it. */
export const KIT = "@gwenjs/platformer-2d";
/** What a game of fixtures/ installs beside what it lists. */
const TOOLS = ["app", "core", "kit", "physics2d", "schema", "vite"]
  .map((name) => `@gwenjs/${name}`)
  .concat("typescript", "vite");

/**
 * The registry of the stack holds one version of each package of GWEN, under the tag `integration`. A
 * game asks for the tag: the versions that the template and the kit name are not out, and the check of
 * GWEN (gwenjs/gwen#2062) is to refuse one that is out of the range of the kit and asked by its number.
 * @param {Readonly<Record<string, string>>} packages
 * @param {string} tarball
 * @returns {Record<string, string>}
 */
export const ofStack = (packages, tarball) =>
  Object.fromEntries(
    Object.entries(packages).map(([name, range]) => {
      if (name === KIT) return [name, `file:./${tarball}`];
      return [name, name.startsWith("@gwenjs/") ? "integration" : range];
    }),
  );

/**
 * The packages of a game of fixtures/. `versions` are the ones of this repository: the packages that do
 * not come from the stack have them.
 * @param {{ dependencies?: Readonly<Record<string, string>>; kit?: boolean }} game A game that left the kit says so.
 * @param {string} tarball
 * @param {Readonly<Record<string, string>>} versions
 */
export const ofFixture = ({ dependencies = {}, kit = true }, tarball, versions) => {
  /** @type {Record<string, string>} */
  const packages = {};
  for (const name of [...Object.keys(dependencies), ...(kit ? [KIT] : []), ...TOOLS])
    packages[name] = versions[name] ?? dependencies[name] ?? "*";
  return ofStack(packages, tarball);
};
