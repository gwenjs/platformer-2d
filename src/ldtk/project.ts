// Reads a project of the editor LDtk: https://ldtk.io/json. It knows nothing of the kit.

/** The versions of the format that were tried, whatever their last number. Add one with its sample. */
export const VERSIONS = ["1.0", "1.1", "1.2", "1.3", "1.4", "1.5"];

export type Point = readonly [x: number, y: number];

/** A value that the author gave to an entity. */
export interface Field {
  /** Its type in LDtk: `Float`, `Array<Point>`. */
  readonly type: string;
  /** `null` when the author left it empty. */
  readonly value: unknown;
  /** The cells of a field of type `Point` or `Array<Point>`. With any other type, none. */
  readonly cells: readonly Point[];
}

/** A thing that the author placed. In pixels of its level: +y is down. */
export interface Entity {
  readonly name: string;
  /** Where LDtk shows it: its pivot. */
  readonly at: Point;
  readonly centre: Point;
  readonly w: number;
  readonly h: number;
  /** The cell it stands in, and the size of a cell. */
  readonly cell: Point;
  readonly grid: number;
  readonly fields: ReadonlyMap<string, Field>;
}

/** A layer of cells. */
export interface Cells {
  /** Its top left, in pixels of its level. */
  readonly at: Point;
  /** The size of a cell. */
  readonly grid: number;
  readonly columns: number;
  /** The value of each cell, row by row. 0 is empty. */
  readonly values: readonly number[];
  /** The name of each value that has one. */
  readonly names: ReadonlyMap<number, string>;
}

export interface Drawn {
  readonly name: string;
  readonly entities: readonly Entity[];
  readonly layers: readonly Cells[];
}

export interface Project {
  readonly levels: readonly Drawn[];
  /** The name of each entity that the author defined, placed or not. */
  readonly entities: readonly string[];
}

/** Why a file is not a project that can be read. */
export class ProjectError extends Error {}

/** `open` gives the text of another file of the project, by its path from the project. */
export function readProject(
  _file: string,
  _text: string,
  _open: (path: string) => string,
): Project {
  return { levels: [], entities: [] };
}
