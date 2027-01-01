import type { PackLinks } from './pack-links';
import type { Box } from './relation-lines';

/**
 * The packs in columns: a pack stands one column behind the last of the packs
 * it depends on. Packs that need each other in a circle have no order among
 * themselves, so those dependencies place nothing, and neither does one on a
 * pack the offering does not have. Place only; it says nothing about the packs.
 */
export function packColumns(packs: PackLinks[]): PackLinks[][] {
  const byName = new Map(packs.map((links) => [links.pack.packId, links]));
  const needs = new Map(
    packs.map((links) => [
      links,
      links.dependsOn.flatMap(({ name, held }) => (held ? (byName.get(name) ?? []) : [])),
    ]),
  );
  const behind = new Map(packs.map((links) => [links, reachable(links, needs)]));

  const columns = new Map<PackLinks, number>();
  const columnOf = (links: PackLinks): number => {
    let column = columns.get(links);
    if (column === undefined) {
      const placing = needs.get(links)!.filter((other) => !behind.get(other)!.has(links));
      column = 1 + Math.max(-1, ...placing.map(columnOf));
      columns.set(links, column);
    }
    return column;
  };
  const placed: PackLinks[][] = [];
  for (const links of packs) (placed[columnOf(links)] ??= []).push(links);
  // A column is only counted up from one before it, so none is left out.
  return placed;
}

/** All that is reached from here in one step or more; itself only by a circle. */
function reachable<T>(from: T, next: ReadonlyMap<T, T[]>): Set<T> {
  const reached = new Set<T>();
  const waiting = [from];
  while (waiting.length > 0) {
    for (const other of next.get(waiting.pop()!)!) {
      if (reached.has(other)) continue;
      reached.add(other);
      waiting.push(other);
    }
  }
  return reached;
}

/** A box by its column and its place in it. */
export interface Place {
  column: number;
  row: number;
}

export interface LineEnds {
  from: Place;
  to: Place;
}

/** Where lines can cross a column: between two boxes, above the first or below the last. */
interface Lane {
  top: number;
  bottom: number;
  /** The height the lines gather around. */
  at: number;
  /** The lines that cross here, each with the height it comes from and goes to. */
  lines: { line: number; height: number }[];
}

/** Between two lines of a lane, and between an outer lane and its box. */
const APART = 3;
const CLEAR = 11;
/** How far a line that goes back reaches beside a column to turn. */
const TURN = 16;

/**
 * A path for each line, measured from the canvas's own corner: from the right
 * of one box to the left of another. On its way it crosses each column between
 * them in a lane, so that it never runs behind a box. A line of a circle may
 * have to go back; it turns beside the column.
 */
export function packLines(canvas: Box, columns: Box[][], lines: LineEnds[]): string[] {
  // Nothing is laid out yet.
  if (canvas.right <= canvas.left) return [];

  const lanes = columns.map((boxes) => lanesOf(canvas, boxes));
  const middle = ({ column, row }: Place) =>
    (columns[column][row].top + columns[column][row].bottom) / 2;

  const routes = lines.map(({ from, to }, line) => {
    const end = middle(to);
    let y = middle(from);
    return crossed(from.column, to.column).map((column) => {
      const lane = nearest(lanes[column], (y + end) / 2);
      lane.lines.push({ line, height: y + end });
      y = lane.at;
      return { column, lane };
    });
  });
  // The higher a line comes from and goes to, the higher it runs: fewer lines cross.
  for (const lane of lanes.flat()) lane.lines.sort((a, b) => a.height - b.height);

  return lines.map(({ from, to }, line) => {
    const forth = to.column > from.column;
    const pen = new Pen(canvas, columns[from.column][from.row].right, middle(from));
    for (const { column, lane } of routes[line]) {
      const { left, right } = columns[column][0];
      const y = heightIn(lane, line);
      pen.curve(forth ? left : right, y, forth ? 1 : -1);
      pen.across(forth ? right : left);
    }
    pen.curve(columns[to.column][to.row].left, middle(to), 1);
    return pen.path;
  });
}

/** The columns a line passes, in its order; back in a circle also those of its two boxes. */
function crossed(from: number, to: number): number[] {
  return to > from
    ? Array.from({ length: to - from - 1 }, (_, i) => from + 1 + i)
    : Array.from({ length: from - to + 1 }, (_, i) => from - i);
}

function lanesOf(canvas: Box, boxes: Box[]): Lane[] {
  const first = boxes[0].top;
  const last = boxes[boxes.length - 1].bottom;
  return [
    { top: canvas.top, bottom: first, at: first - CLEAR, lines: [] },
    ...boxes.slice(1).map((box, i) => {
      const top = boxes[i].bottom;
      return { top, bottom: box.top, at: (top + box.top) / 2, lines: [] };
    }),
    { top: last, bottom: canvas.bottom, at: last + CLEAR, lines: [] },
  ];
}

function nearest(lanes: Lane[], y: number): Lane {
  return lanes.reduce((a, b) => (Math.abs(b.at - y) < Math.abs(a.at - y) ? b : a));
}

/** The lines of a lane stand apart, closer when there are many, and all within it. */
function heightIn({ top, bottom, at, lines }: Lane, line: number): number {
  const apart = Math.min(APART, (bottom - top) / (lines.length + 1));
  const half = (apart * (lines.length - 1)) / 2;
  const middle = Math.min(Math.max(at, top + apart + half), bottom - apart - half);
  return middle - half + apart * lines.findIndex((other) => other.line === line);
}

/** Writes a path; the numbers it takes are those of the window. */
class Pen {
  path: string;
  private heading = 1;

  constructor(
    private readonly canvas: Box,
    private x: number,
    private y: number,
  ) {
    this.path = `M${this.point(x, y)}`;
  }

  /** Leaves the way it was going, and arrives going right (1) or left (-1). */
  curve(x: number, y: number, heading: 1 | -1): void {
    const reach = this.heading === heading ? Math.abs(x - this.x) / 2 : TURN;
    const [leave, arrive] = [this.x + this.heading * reach, x - heading * reach];
    this.path += `C${this.point(leave, this.y)} ${this.point(arrive, y)} ${this.point(x, y)}`;
    [this.x, this.y, this.heading] = [x, y, heading];
  }

  across(x: number): void {
    this.path += `H${round(x - this.canvas.left)}`;
    this.x = x;
  }

  private point(x: number, y: number): string {
    return `${round(x - this.canvas.left)} ${round(y - this.canvas.top)}`;
  }
}

const round = (n: number) => Math.round(n * 10) / 10;
