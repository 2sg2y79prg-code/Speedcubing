import { memo, useMemo } from 'react';
import { applyAlg, pieceMoves, solvedCube, topView, type Color } from '../lib/cube';

const FILL: Record<Color, string> = {
  U: '#FFD500',
  D: '#FFFFFF',
  F: '#00A651',
  B: '#1F5FD6',
  R: '#D7263D',
  L: '#FF7A1A',
};
const GRAY = '#C9CBD1';
const INK = '#1F1E1D';

interface Props {
  setup: string;
  alg: string;
  /** "oll": only yellow vs gray. "pll": full colors plus arrows for moving pieces. */
  kind: 'oll' | 'pll';
  className?: string;
  label?: string;
}

/** Top-down diagram of the last layer, front at the bottom, drawn by applying the setup to a solved cube. */
export const CaseDiagram = memo(function CaseDiagram({ setup, alg, kind, className, label }: Props) {
  const { view, arrows } = useMemo(() => {
    const st = applyAlg(solvedCube(), setup);
    return { view: topView(st), arrows: kind === 'pll' ? pieceMoves(st, alg) : [] };
  }, [setup, alg, kind]);

  const fill = (c: Color) => (kind === 'oll' ? (c === 'U' ? FILL.U : GRAY) : FILL[c]);
  const cell = 30;
  const gap = 3;
  const side = 9;
  const o = side + gap * 2; // grid origin
  const size = o * 2 + cell * 3;
  const cx = (col: number) => o + col * cell + cell / 2;

  const rects: React.ReactNode[] = [];
  view.top.forEach((row, r) =>
    row.forEach((c, col) =>
      rects.push(<rect key={`t${r}${col}`} x={o + col * cell + 1.5} y={o + r * cell + 1.5} width={cell - 3} height={cell - 3} rx={4} fill={fill(c)} stroke={INK} strokeWidth={1.5} />),
    ),
  );
  const strip = (cs: Color[], pos: 'back' | 'front' | 'left' | 'right') =>
    cs.forEach((c, i) => {
      const along = o + i * cell + 3;
      const len = cell - 6;
      const [x, y, w, h] =
        pos === 'back' ? [along, gap, len, side] : pos === 'front' ? [along, size - gap - side, len, side] : pos === 'left' ? [gap, along, side, len] : [size - gap - side, along, side, len];
      rects.push(<rect key={pos + i} x={x} y={y} width={w} height={h} rx={2.5} fill={fill(c)} stroke={INK} strokeWidth={1.2} />);
    });
  strip(view.back, 'back');
  strip(view.front, 'front');
  strip(view.left, 'left');
  strip(view.right, 'right');

  // Merge two-way swaps into one double-headed arrow.
  const drawn = new Set<string>();
  const lines: React.ReactNode[] = [];
  for (const a of arrows) {
    const k = `${a.from}-${a.to}`;
    const back = `${a.to}-${a.from}`;
    if (drawn.has(k) || drawn.has(back)) continue;
    const swap = arrows.some((b) => `${b.from}-${b.to}` === back);
    drawn.add(k);
    const [x1, y1, x2, y2] = [cx(a.from[0]), cx(a.from[1]), cx(a.to[0]), cx(a.to[1])];
    const len = Math.hypot(x2 - x1, y2 - y1);
    const sh = 7 / len; // pull ends in from the sticker centers
    lines.push(
      <line
        key={k}
        x1={x1 + (x2 - x1) * sh}
        y1={y1 + (y2 - y1) * sh}
        x2={x2 - (x2 - x1) * sh}
        y2={y2 - (y2 - y1) * sh}
        stroke={INK}
        strokeWidth={2.4}
        strokeLinecap="round"
        markerEnd="url(#ah)"
        markerStart={swap ? 'url(#ah)' : undefined}
      />,
    );
  }

  return (
    <svg className={className} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label ?? 'Last-layer diagram'}>
      <defs>
        <marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={INK} />
        </marker>
      </defs>
      {rects}
      {lines}
    </svg>
  );
});
