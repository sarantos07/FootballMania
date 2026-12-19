/**
 * The pitch markings: touchlines and goal lines (from the top goal at 192px
 * down to the bottom goal above the footer), the halfway line and the centre
 * circle with its spot, in Ballzy pixels. Rendered inside .page by
 * SiteFooter, behind the content; pure CSS and SVG.
 */
const R = 48; // centre circle radius, in pixels (--px)

/** The ring's pixels, one rect each. */
function ring() {
  const size = 2 * R + 1;
  const out = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // The pixel is on the ring if the circle passes through its square.
      const corners = [0, 1].flatMap((cx) => [0, 1].map((cy) => Math.hypot(x + cx - R - 0.5, y + cy - R - 0.5)));
      if (Math.min(...corners) < R - 0.5 && Math.max(...corners) > R - 0.5) out.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />);
    }
  }
  return out;
}

export function PitchLines() {
  return (
    <div className="pitch-lines" aria-hidden="true">
      <span className="pitch-lines__half" />
      <svg className="pitch-lines__circle" viewBox={`0 0 ${2 * R + 1} ${2 * R + 1}`} shapeRendering="crispEdges">
        {ring()}
        <rect x={R - 1} y={R - 1} width={3} height={3} />
      </svg>
    </div>
  );
}
