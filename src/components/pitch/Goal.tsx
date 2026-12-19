/**
 * A pixel-art goal seen from the front, in Ballzy's style (black outline,
 * cream posts with a shaded side). The top goal stands on a pitch stripe edge;
 * the bottom one is the far goal, mirrored. Pure SVG, no JavaScript.
 */
const W = 108; // units; one unit is one Ballzy pixel (--px in CSS)
const H = 30;
const POST = 4; // outline, cream, shade, outline
const MESH = 4;

const K = "#141414";
const CREAM = "#f6f2e6";
const SHADE = "#cbc3ae";

function rect(x: number, y: number, w: number, h: number, fill: string, key: string, opacity?: number) {
  return <rect key={key} x={x} y={y} width={w} height={h} fill={fill} opacity={opacity} />;
}

function shapes() {
  const out = [];
  // Net: dark inside, cream mesh lines.
  out.push(rect(POST, POST, W - 2 * POST, H - POST, K, "net-bg", 0.28));
  for (let x = POST + MESH; x < W - POST; x += MESH) out.push(rect(x, POST, 1, H - POST, CREAM, `nv${x}`, 0.32));
  for (let y = POST + MESH; y < H; y += MESH) out.push(rect(POST, y, W - 2 * POST, 1, CREAM, `nh${y}`, 0.32));
  // Frame: black first, then the cream and shade lines over it, so the posts
  // and the crossbar join into one outlined shape (outline, cream, shade, outline).
  out.push(rect(0, 0, W, POST, K, "bar"));
  for (const left of [0, W - POST]) out.push(rect(left, 0, POST, H, K, `p${left}`));
  out.push(rect(1, 1, W - 2, 1, CREAM, "bar-c"));
  out.push(rect(2, 2, W - 4, 1, SHADE, "bar-s"));
  for (const left of [0, W - POST]) {
    out.push(rect(left + 1, 1, 1, H - 2, CREAM, `pc${left}`));
    out.push(rect(left + 2, 2, 1, H - 3, SHADE, `ps${left}`));
  }
  return out;
}

export function Goal({ side }: { side: "top" | "bottom" }) {
  return (
    <svg
      className={`pitch-goal pitch-goal--${side}`}
      viewBox={`0 0 ${W} ${H}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <g transform={side === "bottom" ? `translate(0 ${H}) scale(1 -1)` : undefined}>{shapes()}</g>
    </svg>
  );
}
