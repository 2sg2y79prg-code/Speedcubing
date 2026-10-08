import { describe, expect, it } from 'vitest';
import { applyAlg, f2lSolved, isSolved, pieceMoves, solvedCube, topView, type Color, type Sticker } from './cube';
import { invertAlg } from './alg';
import oll from '../../algsets/oll.json';
import pll from '../../algsets/pll.json';
import f2l from '../../algsets/f2l_cases.json';

const S = solvedCube();

describe('cube simulator', () => {
  it('returns to solved after basic identities', () => {
    expect(isSolved(applyAlg(S, 'R R R R'))).toBe(true);
    expect(isSolved(applyAlg(S, "R U R' U' ".repeat(6)))).toBe(true);
    expect(isSolved(applyAlg(S, 'M2 E2 S2 M2 E2 S2'))).toBe(true);
    expect(isSolved(applyAlg(S, 'x y z'))).toBe(true); // rotations only
    expect(isSolved(applyAlg(S, 'R'))).toBe(false);
  });
  it('wide moves equal face + slice', () => {
    const a = applyAlg(S, "r U R'");
    const b = applyAlg(S, "R M' U R'");
    expect(JSON.stringify(topView(a))).toBe(JSON.stringify(topView(b)));
  });
  it('every F2L setup leaves the cross and the other three slots solved', () => {
    for (const c of f2l.core) {
      const st = applyAlg(S, c.setup);
      const bad = st.filter((s) => {
        const inFR = s.pos[0] === 1 && s.pos[2] === 1 && s.pos[1] <= 0; // front-right slot pieces
        return s.pos[1] !== 1 && !inFR && s.color !== faceColor(s);
      });
      expect(bad.length, `F2L #${c.id}`).toBe(0);
    }
  });
});

function faceColor(s: Sticker): Color {
  const [x, y, z] = s.normal;
  return y === 1 ? 'U' : y === -1 ? 'D' : z === 1 ? 'F' : z === -1 ? 'B' : x === 1 ? 'R' : 'L';
}

/** Orientation pattern (which top-layer stickers are yellow), canonical under U turns. */
function ollKey(st: Sticker[]): string {
  const keys = [0, 1, 2, 3].map((k) => {
    const v = topView(applyAlg(st, 'U '.repeat(k)));
    const y = (c: Color) => (c === 'U' ? '1' : '0');
    return [v.top.flat(), v.back, v.right, v.front, v.left].flat().map(y).join('');
  });
  return keys.sort()[0];
}

/** Permutation pattern relative to centers, canonical under pre-AUF, post-AUF and viewing angle. */
function pllKey(st: Sticker[]): string {
  const order: Color[] = ['F', 'R', 'B', 'L'];
  const keys: string[] = [];
  for (let k = 0; k < 4; k++) {
    const v = topView(applyAlg(st, 'U '.repeat(k)));
    // Faces read clockwise from above: front (right-to-left), left, back, right, each as seen from outside.
    const faces: [Color, Color[]][] = [
      ['F', [...v.front]],
      ['R', [...v.right].reverse()],
      ['B', [...v.back].reverse()],
      ['L', [...v.left]],
    ];
    const rel = faces.map(([face, cs]) => cs.map((c) => (order.indexOf(c) - order.indexOf(face) + 4) % 4));
    for (let j = 0; j < 4; j++)
      for (let c = 0; c < 4; c++) {
        const seq = [0, 1, 2, 3].flatMap((i) => rel[(i + j) % 4].map((o) => (o + c) % 4));
        keys.push(seq.join(''));
      }
  }
  return keys.sort()[0];
}

describe('OLL set', () => {
  it('has 57 cases whose setup is the reverse of the algorithm', () => {
    expect(oll.cases).toHaveLength(57);
    for (const c of oll.cases) expect(invertAlg(c.alg), `OLL ${c.id}`).toBe(c.setup);
  });
  it('every algorithm keeps F2L intact and the case is not already oriented', () => {
    for (const c of oll.cases) {
      const st = applyAlg(S, c.setup);
      expect(f2lSolved(st), `OLL ${c.id} breaks F2L`).toBe(true);
      expect(topView(st).top.flat().every((x) => x === 'U'), `OLL ${c.id} already oriented`).toBe(false);
    }
  });
  it('all 57 orientation patterns are different', () => {
    const seen = new Map<string, number | string>();
    for (const c of oll.cases) {
      const k = ollKey(applyAlg(S, c.setup));
      expect(seen.get(k), `OLL ${c.id} duplicates OLL ${seen.get(k)}`).toBeUndefined();
      seen.set(k, c.id);
    }
  });
});

describe('PLL set', () => {
  it('has 21 cases whose setup is the reverse of the algorithm', () => {
    expect(pll.cases).toHaveLength(21);
    for (const c of pll.cases) expect(invertAlg(c.alg), `PLL ${c.id}`).toBe(c.setup);
  });
  it('every case is oriented with F2L intact and is not solved', () => {
    for (const c of pll.cases) {
      const st = applyAlg(S, c.setup);
      expect(f2lSolved(st), `PLL ${c.id} breaks F2L`).toBe(true);
      expect(topView(st).top.flat().every((x) => x === 'U'), `PLL ${c.id} not oriented`).toBe(true);
      expect(pllKey(st), `PLL ${c.id} is solved`).not.toBe(pllKey(S));
    }
  });
  it('no algorithm hides an extra AUF (so the arrows show only the pieces that really move)', () => {
    for (const c of pll.cases) {
      const moved = (alg: string) => pieceMoves(applyAlg(S, invertAlg(alg)), alg).length;
      const best = Math.min(...['U', 'U2', "U'"].map((a) => moved(`${c.alg} ${a}`)));
      expect(moved(c.alg), `PLL ${c.id}`).toBeLessThanOrEqual(best);
    }
  });
  it('all 21 permutations are different', () => {
    const seen = new Map<string, string>();
    for (const c of pll.cases) {
      const k = pllKey(applyAlg(S, c.setup));
      expect(seen.get(k), `PLL ${c.id} duplicates ${seen.get(k)}`).toBeUndefined();
      seen.set(k, c.id);
    }
  });
});
