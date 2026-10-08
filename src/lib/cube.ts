/**
 * A small 3x3 sticker simulator, used to draw OLL/PLL diagrams from their setups
 * and to verify algorithms in tests.
 *
 * Coordinates: x = right, y = up, z = front. Each sticker has a position (each axis
 * in -1..1) and an outward normal. Colors follow the hold used throughout the site:
 * yellow U, white D, green F, blue B, red R, orange L.
 */
import { tokens } from './alg';

export type Vec = [number, number, number];
export type Color = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';

export interface Sticker {
  id: number;
  pos: Vec;
  normal: Vec;
  color: Color;
}

const FACE_NORMALS: Record<Color, Vec> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

export function solvedCube(): Sticker[] {
  const out: Sticker[] = [];
  let id = 0;
  for (const [color, n] of Object.entries(FACE_NORMALS) as [Color, Vec][]) {
    const axis = n.findIndex((v) => v !== 0);
    const others = [0, 1, 2].filter((i) => i !== axis);
    for (const a of [-1, 0, 1])
      for (const b of [-1, 0, 1]) {
        const pos: Vec = [0, 0, 0];
        pos[axis] = n[axis];
        pos[others[0]] = a;
        pos[others[1]] = b;
        out.push({ id: id++, pos, normal: [...n] as Vec, color });
      }
  }
  return out;
}

/** Quarter turn about an axis; dir +1 = counterclockwise looking from the positive end. */
function rot(v: Vec, axis: 0 | 1 | 2, dir: 1 | -1): Vec {
  const [x, y, z] = v;
  if (axis === 0) return [x, -dir * z, dir * y];
  if (axis === 1) return [dir * z, y, -dir * x];
  return [-dir * y, dir * x, z];
}

interface MoveDef {
  axis: 0 | 1 | 2;
  dir: 1 | -1;
  layers: number[];
}

// dir -1 = clockwise looking at the positive face (R, U, F); L, D, B turn the other way.
const MOVES: Record<string, MoveDef> = {
  R: { axis: 0, dir: -1, layers: [1] },
  L: { axis: 0, dir: 1, layers: [-1] },
  U: { axis: 1, dir: -1, layers: [1] },
  D: { axis: 1, dir: 1, layers: [-1] },
  F: { axis: 2, dir: -1, layers: [1] },
  B: { axis: 2, dir: 1, layers: [-1] },
  r: { axis: 0, dir: -1, layers: [0, 1] },
  l: { axis: 0, dir: 1, layers: [-1, 0] },
  u: { axis: 1, dir: -1, layers: [0, 1] },
  d: { axis: 1, dir: 1, layers: [-1, 0] },
  f: { axis: 2, dir: -1, layers: [0, 1] },
  b: { axis: 2, dir: 1, layers: [-1, 0] },
  M: { axis: 0, dir: 1, layers: [0] },
  E: { axis: 1, dir: 1, layers: [0] },
  S: { axis: 2, dir: -1, layers: [0] },
  x: { axis: 0, dir: -1, layers: [-1, 0, 1] },
  y: { axis: 1, dir: -1, layers: [-1, 0, 1] },
  z: { axis: 2, dir: -1, layers: [-1, 0, 1] },
};

function parseMove(tok: string): { def: MoveDef; turns: number } {
  const m = tok.match(/^([RLUDFBrludfbMESxyz])(w?)(2?)('?)(2?)$/);
  if (!m) throw new Error(`Unknown move "${tok}"`);
  let face = m[1];
  if (m[2]) face = face.toLowerCase(); // Rw -> r
  const def = MOVES[face];
  if (!def) throw new Error(`Unknown move "${tok}"`);
  const double = m[3] === '2' || m[5] === '2';
  const prime = m[4] === "'";
  return { def, turns: double ? 2 : prime ? 3 : 1 };
}

export function applyMove(cube: Sticker[], tok: string): Sticker[] {
  const { def, turns } = parseMove(tok);
  return cube.map((s) => {
    if (!def.layers.includes(s.pos[def.axis])) return s;
    let pos = s.pos;
    let normal = s.normal;
    for (let i = 0; i < turns; i++) {
      pos = rot(pos, def.axis, def.dir);
      normal = rot(normal, def.axis, def.dir);
    }
    return { ...s, pos, normal };
  });
}

export function applyAlg(cube: Sticker[], alg: string): Sticker[] {
  return tokens(alg).reduce(applyMove, cube);
}

const key = (pos: Vec, n: Vec) => `${pos.join(',')}|${n.join(',')}`;

export function stickerAt(cube: Sticker[], pos: Vec, normal: Vec): Sticker {
  const k = key(pos, normal);
  const s = cube.find((c) => key(c.pos, c.normal) === k);
  if (!s) throw new Error(`No sticker at ${k}`);
  return s;
}

/** If an algorithm contains a net cube rotation (e.g. a wide move), rotate back so the centers are home. */
export function normalizeOrientation(cube: Sticker[]): Sticker[] {
  const centersHome = (c: Sticker[]) =>
    (Object.entries(FACE_NORMALS) as [Color, Vec][]).every(([color, n]) => stickerAt(c, n, n).color === color);
  if (centersHome(cube)) return cube;
  for (const a of ['', 'x', 'x2', "x'", 'z', "z'"])
    for (const b of ['', 'y', 'y2', "y'"]) {
      const c = applyAlg(cube, `${a} ${b}`);
      if (centersHome(c)) return c;
    }
  throw new Error('Could not normalize orientation');
}

/** True when every sticker outside the top layer matches its face center (cross + F2L solved). */
export function f2lSolved(cube: Sticker[]): boolean {
  const c = normalizeOrientation(cube);
  return c.every((s) => s.pos[1] === 1 || s.color === colorOfFace(s.normal));
}

export function isSolved(cube: Sticker[]): boolean {
  const c = normalizeOrientation(cube);
  return c.every((s) => s.color === colorOfFace(s.normal));
}

function colorOfFace(n: Vec): Color {
  return (Object.entries(FACE_NORMALS) as [Color, Vec][]).find(([, v]) => v[0] === n[0] && v[1] === n[1] && v[2] === n[2])![0];
}

/**
 * The top layer as seen from above, front at the bottom of the picture.
 * `top[row][col]` with row 0 = back; sides are read left-to-right as seen from above.
 */
export interface TopView {
  top: Color[][];
  back: Color[];
  front: Color[];
  left: Color[];
  right: Color[];
}

export function topView(cube: Sticker[]): TopView {
  const c = normalizeOrientation(cube);
  const at = (pos: Vec, n: Vec) => stickerAt(c, pos, n).color;
  const cols = [-1, 0, 1];
  return {
    top: cols.map((z) => cols.map((x) => at([x, 1, z], [0, 1, 0]))),
    back: cols.map((x) => at([x, 1, -1], [0, 0, -1])),
    front: cols.map((x) => at([x, 1, 1], [0, 0, 1])),
    left: cols.map((z) => at([-1, 1, z], [-1, 0, 0])),
    right: cols.map((z) => at([1, 1, z], [1, 0, 0])),
  };
}

/** Cell (col,row) in the 3x3 top grid of a top-layer position. */
const cellOf = (pos: Vec): [number, number] => [pos[0] + 1, pos[2] + 1];

/**
 * For a PLL-style case: where each top-layer piece travels when `alg` is applied to the
 * case state. Returns moves between top-grid cells, ignoring pieces that stay put.
 */
export function pieceMoves(caseState: Sticker[], alg: string): { from: [number, number]; to: [number, number] }[] {
  const start = normalizeOrientation(caseState);
  const end = normalizeOrientation(applyAlg(start, alg));
  const out: { from: [number, number]; to: [number, number] }[] = [];
  for (const s of start) {
    if (s.pos[1] !== 1 || s.normal[1] !== 1) continue; // U-facing stickers of top pieces
    if (s.pos[0] === 0 && s.pos[2] === 0) continue; // center
    const e = end.find((t) => t.id === s.id)!;
    if (e.normal[1] !== 1) continue; // piece left the top face (not a PLL)
    const from = cellOf(s.pos);
    const to = cellOf(e.pos);
    if (from[0] !== to[0] || from[1] !== to[1]) out.push({ from, to });
  }
  return out;
}
