/** The kit, as a game names it. */
export const KIT = "@gwenjs/platformer-2d";
/** What a game of fixtures/ installs, at the versions of this repository, beside what it lists. */
const TOOLS = ["app", "core", "kit", "physics2d", "schema", "vite"]
  .map((name) => `@gwenjs/${name}`)
  .concat("typescript", "vite");

/**
 * A game of the template keeps its own list. The registry of the stack holds one version of each
 * package of GWEN, under the tag `integration`: the next versions, that the template names, are not out.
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
 * The packages of a game of fixtures/. `versions` are the ones of this repository.
 * @param {{ dependencies?: Readonly<Record<string, string>>; kit?: boolean }} game A game that left the kit says so.
 * @param {string} tarball
 * @param {Readonly<Record<string, string>>} versions
 * @returns {Record<string, string>}
 */
export const ofFixture = ({ dependencies = {}, kit = true }, tarball, versions) => ({
  ...Object.fromEntries(
    Object.entries(dependencies).map(([name, range]) => [name, versions[name] ?? range]),
  ),
  ...(kit ? { [KIT]: `file:./${tarball}` } : {}),
  ...Object.fromEntries(TOOLS.map((name) => [name, versions[name] ?? ""])),
});
