/**
 * The cells of the one table of a page whose first column has this title, with no line for its head.
 * It throws when the page has no such table, or more than one.
 */
export function tableOf(page: string, title: string): string[][] {
  // A table is the lines that follow each other and begin with a bar.
  const tables = (page.match(/(?:^\|.*\n)+/gm) ?? []).map((table) =>
    table
      .trimEnd()
      .split("\n")
      .map((line) =>
        line
          .split("|")
          .slice(1, -1)
          .map((cell) => cell.trim()),
      ),
  );
  const [found, ...others] = tables.filter(([head]) => head?.[0] === title);
  if (found === undefined || others.length > 0)
    throw new Error(`${found ? others.length + 1 : 0} tables begin with "${title}", 1 is wanted`);
  return found.slice(2);
}
