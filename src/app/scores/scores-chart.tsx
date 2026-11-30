"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { SCORE_NAMES, type ScoredDay } from "@/server/journal/entry";
import { formatDay } from "../_shared/format-day";
import { chartScales, nearestDay, scoreLines, SCORE_LABELS, xTicks, Y_TICKS, type Padding } from "./chart";

// from and to are the whole period shown, which can run past today; days are the ones with Scores.
type Props = { from: string; to: string; days: ScoredDay[] };

const HEIGHT = 220;
const TOOLTIP_WIDTH = 200;
const PADDING: Padding = { top: 12, right: 12, bottom: 28, left: 28 };

// A line chart drawn by hand in SVG, in the app's colours. Hovering, or the arrow keys once it
// has focus, shows every Score for the nearest Day with an Entry.
export function ScoresChart({ from, to, days }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);
  const [active, setActive] = useState<ScoredDay | null>(null);

  // Draws at the real width, so text and lines keep their size on any screen.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const range = { from, to };
  const size = { width, height: HEIGHT };
  const { x, y } = chartScales(range, size, PADDING);
  const lines = scoreLines(days, range, size, PADDING);

  function pointAt(event: PointerEvent<SVGSVGElement>) {
    const left = event.currentTarget.getBoundingClientRect().left;
    setActive(nearestDay(days, event.clientX - left, x));
  }

  function step(event: KeyboardEvent<SVGSVGElement>) {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
    if (!(event.key in moves) || !days.length) return;
    event.preventDefault();
    const at = active ? days.indexOf(active) : moves[event.key] > 0 ? -1 : days.length;
    setActive(days[Math.min(days.length - 1, Math.max(0, at + moves[event.key]))]);
  }

  return (
    <div className="chart" ref={box}>
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={`Line chart of Happiness, Contentment and Productivity, ${formatDay(from)} to ${formatDay(to)}. The table below has every value.`}
        tabIndex={0}
        onPointerMove={pointAt}
        onPointerLeave={() => setActive(null)}
        onKeyDown={step}
        onBlur={() => setActive(null)}
      >
        {Y_TICKS.map((tick) => (
          <g key={tick} className="chart-grid">
            <line x1={PADDING.left} x2={width - PADDING.right} y1={y(tick)} y2={y(tick)} />
            <text x={PADDING.left - 8} y={y(tick)} textAnchor="end" dominantBaseline="middle">
              {tick}
            </text>
          </g>
        ))}
        {xTicks(range).map((tick) => (
          <text key={tick.date} className="chart-axis" x={x(tick.date)} y={HEIGHT - 8} textAnchor="middle">
            {tick.label}
          </text>
        ))}

        {active && <line className="chart-crosshair" x1={x(active.date)} x2={x(active.date)} y1={PADDING.top} y2={HEIGHT - PADDING.bottom} />}

        {lines.map((line) => (
          <g key={line.name} className={`chart-series series-${line.name}`} data-testid={`line-${line.name}`}>
            {line.paths.map((path) => (
              <path key={path} d={path} />
            ))}
            {line.dots.map((dot) => (
              <circle key={dot.date} cx={dot.x} cy={dot.y} r={4} />
            ))}
            {active?.scores[line.name] != null && <circle className="chart-active" cx={x(active.date)} cy={y(active.scores[line.name]!)} r={5} />}
          </g>
        ))}
      </svg>

      {active && (
        <div
          className="chart-tooltip"
          role="status"
          style={{ width: TOOLTIP_WIDTH, left: Math.min(Math.max(x(active.date) - TOOLTIP_WIDTH / 2, 0), width - TOOLTIP_WIDTH) }}
        >
          <p className="muted">{formatDay(active.date)}</p>
          {SCORE_NAMES.map((name) => (
            <p key={name}>
              <span className={`swatch series-${name}`} aria-hidden="true" />
              <strong>{active.scores[name] ?? "–"}</strong> <span className="muted">{SCORE_LABELS[name]}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
