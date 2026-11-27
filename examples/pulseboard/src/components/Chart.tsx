import { useEffect, useId, useRef, useState } from 'react';
import { compact, shortDate, whole, type Point } from '../data';

export type ChartStyle = 'area' | 'line' | 'bar';

export function chartStyle(value: unknown): ChartStyle {
  return value === 'line' || value === 'bar' ? value : 'area';
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function niceCeiling(value: number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * power >= value) ?? 10;
  return step * power;
}

/** Averages long ranges into weeks, so a year of bars stays readable. */
function weekly(points: Point[]): Point[] {
  if (points.length <= 120) return points;
  const weeks: Point[] = [];
  for (let start = points.length % 7; start < points.length; start += 7) {
    const week = points.slice(start, start + 7);
    weeks.push({ date: week[0].date, value: Math.round(week.reduce((sum, point) => sum + point.value, 0) / week.length) });
  }
  return weeks;
}

const HEIGHT = 250;
const PAD = { top: 14, right: 14, bottom: 30, left: 48 };

/** The overview's main chart. Its style comes from the chart_style flag. */
export function Chart({ points: raw, style, label }: { points: Point[]; style: ChartStyle; label: string }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const gradient = useId().replace(/:/g, '');
  const points = style === 'bar' ? weekly(raw) : raw;
  const max = niceCeiling(Math.max(...points.map((point) => point.value)) * 1.06);
  const innerWidth = width - PAD.left - PAD.right;
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  const band = innerWidth / points.length;
  const x = (index: number) => (style === 'bar' ? PAD.left + band * (index + 0.5) : PAD.left + (points.length === 1 ? innerWidth / 2 : (index / (points.length - 1)) * innerWidth));
  const y = (value: number) => PAD.top + innerHeight - (value / max) * innerHeight;
  const line = points.map((point, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(point.value).toFixed(1)}`).join('');
  const area = `${line}L${x(points.length - 1).toFixed(1)},${PAD.top + innerHeight}L${x(0).toFixed(1)},${PAD.top + innerHeight}Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => fraction * max);
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(innerWidth / 90))));

  const onMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const position = event.clientX - box.left - PAD.left;
    const index = style === 'bar' ? Math.floor(position / band) : Math.round((position / innerWidth) * (points.length - 1));
    setHover(index >= 0 && index < points.length ? index : null);
  };

  const hovered = hover === null ? null : points[hover];
  return (
    <div className="chart" ref={ref}>
      <svg width={width} height={HEIGHT} role="img" aria-label={`${label}, shown as a ${style} chart`} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--chart-1)', stopOpacity: 0.3 }} />
            <stop offset="100%" style={{ stopColor: 'var(--chart-1)', stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="chart-grid" x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
            <text className="chart-axis" x={PAD.left - 10} y={y(tick) + 4} textAnchor="end">
              {compact.format(tick)}
            </text>
          </g>
        ))}
        {points.map((point, index) =>
          index % labelEvery === 0 ? (
            <text key={point.date.getTime()} className="chart-axis" x={x(index)} y={HEIGHT - 8} textAnchor="middle">
              {shortDate.format(point.date)}
            </text>
          ) : null,
        )}
        {style === 'bar' ? (
          points.map((point, index) => (
            <rect
              key={point.date.getTime()}
              className={`chart-bar${hover === index ? ' is-hover' : ''}`}
              x={x(index) - Math.max(1, band * 0.34)}
              y={y(point.value)}
              width={Math.max(2, band * 0.68)}
              height={PAD.top + innerHeight - y(point.value)}
              rx={Math.min(4, band * 0.2)}
            />
          ))
        ) : (
          <>
            {style === 'area' && <path d={area} fill={`url(#${gradient})`} />}
            <path d={line} className="chart-line" />
          </>
        )}
        {hovered && style !== 'bar' && (
          <g>
            <line className="chart-cursor" x1={x(hover!)} x2={x(hover!)} y1={PAD.top} y2={PAD.top + innerHeight} />
            <circle className="chart-dot" cx={x(hover!)} cy={y(hovered.value)} r={4.5} />
          </g>
        )}
      </svg>
      {hovered && (
        <div className="chart-tip" style={{ left: Math.min(Math.max(x(hover!), 70), width - 70), top: Math.max(y(hovered.value) - 52, 0) }}>
          <strong>{whole.format(hovered.value)}</strong>
          <span>
            {style === 'bar' && points !== raw ? 'Week of ' : ''}
            {shortDate.format(hovered.date)}
          </span>
        </div>
      )}
    </div>
  );
}

export function Sparkline({ values, tone }: { values: number[]; tone: 'good' | 'bad' }) {
  const width = 104;
  const height = 34;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const path = values
    .map((value, index) => `${index ? 'L' : 'M'}${((index / (values.length - 1)) * width).toFixed(1)},${(height - 3 - ((value - min) / span) * (height - 6)).toFixed(1)}`)
    .join('');
  return (
    <svg className={`spark spark--${tone}`} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
