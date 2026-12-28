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
  /** The cells of the layer that a field of type `Point` or `Array<Point>` holds, or none. */
  readonly cells: readonly Point[];
}

/** A thing that the author placed. In pixels of its level: +y is down. */
export interface Entity {
  readonly name: string;
  /** Its pivot: LDtk places it there. */
  readonly at: Point;
  readonly centre: Point;
  readonly w: number;
  readonly h: number;
  /** The cell of its layer it stands in, and the size of a cell. Compare it with `Field.cells`. */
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
  /** The name of each value, or its number when it has none. */
  readonly names: ReadonlyMap<number, string | number>;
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
  /** The values of its `IntGrid` layers: each number, and its name if it has one. */
  readonly values: readonly (string | number)[];
}

/** Why a file is not a project that can be read. */
export class ProjectError extends Error {}

/** One value of the file, with its path: a file that was changed by hand says where it is wrong. */
class Json {
  constructor(
    readonly value: unknown,
    readonly path: string,
  ) {}
  static parse(text: string, file: string): Json {
    try {
      return new Json(JSON.parse(text), file);
    } catch (cause) {
      throw new ProjectError(`${file} is not a file of LDtk: ${String(cause)}`, { cause });
    }
  }
  not(what: string): ProjectError {
    return new ProjectError(`${this.path} is not ${what}. Open the project in LDtk and save it.`);
  }
  get(key: string): Json {
    if (typeof this.value !== "object" || this.value === null) throw this.not("an object");
    const found: unknown = Reflect.get(this.value, key);
    return new Json(found, `${this.path}: ${key}`);
  }
  list(): Json[] {
    if (!Array.isArray(this.value)) throw this.not("a list");
    return this.value.map((item: unknown, i) => new Json(item, `${this.path}.${i}`));
  }
  text(): string {
    if (typeof this.value !== "string") throw this.not("a text");
    return this.value;
  }
  number(): number {
    if (typeof this.value !== "number") throw this.not("a number");
    return this.value;
  }
  /** A layer has up to a million of them: read at once. */
  numbers(): readonly number[] {
    const { value } = this;
    const right = (all: unknown): all is number[] =>
      Array.isArray(all) && all.every((one) => typeof one === "number");
    if (!right(value)) throw this.not("a list of numbers");
    return value;
  }
  point(): Point {
    const [x, y] = this.numbers();
    if (x === undefined || y === undefined) throw this.not("[x, y]");
    return [x, y];
  }
}

function checkVersion(project: Json): void {
  const version = project.get("jsonVersion").value;
  if (typeof version !== "string")
    throw new ProjectError(`${project.path} is not a project of LDtk: it has no jsonVersion.`);
  const [major, minor] = version.split(".");
  if (VERSIONS.includes(`${major}.${minor}`)) return;
  const fix =
    major === "0"
      ? "Open the project in a newer LDtk and save it."
      : "Ask for this version: https://github.com/gwenjs/platformer-2d/issues";
  throw new ProjectError(
    `The project has the format ${version} of LDtk. The formats ${VERSIONS.at(0)} to ${VERSIONS.at(-1)} are known. ${fix}`,
  );
}

function readField(field: Json): Field {
  const type = field.get("__type").text();
  const given = field.get("__value");
  // LDtk writes `null` for a point that is not placed yet, in a list too.
  const points = type === "Point" ? [given] : type === "Array<Point>" ? given.list() : [];
  const cells = points
    .filter(({ value }) => value !== null)
    .map((point): Point => [point.get("cx").number(), point.get("cy").number()]);
  return { type, value: given.value, cells };
}

function readEntity(entity: Json, offset: Point, grid: number): Entity {
  const px = entity.get("px").point();
  const [x, y] = [offset[0] + px[0], offset[1] + px[1]];
  const [pivotX, pivotY] = entity.get("__pivot").point();
  const [w, h] = [entity.get("width").number(), entity.get("height").number()];
  return {
    name: entity.get("__identifier").text(),
    at: [x, y],
    centre: [x + (0.5 - pivotX) * w, y + (0.5 - pivotY) * h],
    w,
    h,
    cell: entity.get("__grid").point(),
    grid,
    fields: new Map(
      entity
        .get("fieldInstances")
        .list()
        .map((field) => [field.get("__identifier").text(), readField(field)]),
    ),
  };
}

/** `open` gives the text of another file of the project, by its path from the project. */
export function readProject(file: string, text: string, open: (path: string) => string): Project {
  const project = Json.parse(text, file);
  checkVersion(project);
  // With the option Multi-worlds, the levels are in their world.
  const worlds = project.get("worlds").list();
  if (worlds.length > 1)
    throw new ProjectError(
      `${file} has ${worlds.length} worlds. Save each world in a project of its own: its levels need one name each.`,
    );
  const defs = project.get("defs");
  const names = new Map(
    defs
      .get("layers")
      .list()
      .map((layer) => {
        const values = layer.get("intGridValues").list();
        const named = values.map((one): [number, string | number] => {
          const [number, name] = [one.get("value").number(), one.get("identifier").value];
          return [number, typeof name === "string" ? name : number];
        });
        return [layer.get("uid").number(), new Map(named)];
      }),
  );
  const readLevel = (level: Json): Drawn => {
    const path = level.get("externalRelPath").value;
    const drawn = typeof path === "string" ? Json.parse(open(path), path) : level;
    const entities: Entity[] = [];
    const layers: Cells[] = [];
    for (const layer of drawn.get("layerInstances").list()) {
      const grid = layer.get("__gridSize").number();
      const at: Point = [
        layer.get("__pxTotalOffsetX").number(),
        layer.get("__pxTotalOffsetY").number(),
      ];
      for (const entity of layer.get("entityInstances").list())
        entities.push(readEntity(entity, at, grid));
      const cells = layer.get("intGridCsv");
      const values = cells.numbers();
      if (values.length === 0) continue;
      const [columns, rows] = [layer.get("__cWid").number(), layer.get("__cHei").number()];
      if (
        ![columns, rows].every(Number.isInteger) ||
        columns < 1 ||
        columns * rows !== values.length
      )
        throw cells.not(`a list of ${columns} by ${rows} cells`);
      const uid = layer.get("layerDefUid").number();
      layers.push({ at, grid, columns, values, names: names.get(uid) ?? new Map() });
    }
    return { name: level.get("identifier").text(), entities, layers };
  };
  return {
    levels: (worlds[0] ?? project).get("levels").list().map(readLevel),
    entities: defs
      .get("entities")
      .list()
      .map((entity) => entity.get("identifier").text()),
    values: [...names.values()].flatMap((named) => [...named].flat()),
  };
}
