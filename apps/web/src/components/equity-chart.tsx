'use client';

// The equity curve (S3b): lightweight-charts over the stored daily snapshots. Numbers come from lib/chart-data.ts and only
// position pixels; every figure the user reads is the server string (equity-details.tsx). Loaded dynamically.
import {
  AreaSeries,
  ColorType,
  LineStyle,
  createChart,
  createSeriesMarkers,
} from 'lightweight-charts';
import { useEffect, useRef } from 'react';
import type { EquitySnapshot } from '@vantage/contracts';
import { axisLabel, plotNumber, toEquityPoints } from '../lib/chart-data';

const cssVar = (name: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export default function EquityChart(props: {
  snapshots: readonly EquitySnapshot[];
  start: string;
  label: string;
}) {
  const host = useRef<HTMLDivElement | null>(null);
  // the portfolio refreshes often; the chart is rebuilt only when what it draws changes
  const latest = useRef(props);
  latest.current = props;
  const drawn = props.snapshots
    .map((s) => `${s.date} ${s.equity} ${String(s.valuedComplete)}`)
    .join('|');

  useEffect(() => {
    const el = host.current;
    if (el === null) return undefined;
    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: cssVar('--bg-1') },
        textColor: cssVar('--text-3'),
        fontFamily: cssVar('--font-num'),
        fontSize: 11,
        attributionLogo: false, // CSP (D-103 amendment); the attribution is under the chart
      },
      grid: { vertLines: { visible: false }, horzLines: { color: cssVar('--chart-grid') } },
      handleScroll: false,
      handleScale: false,
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, fixLeftEdge: true, fixRightEdge: true },
      localization: { priceFormatter: (p: number) => axisLabel(p, 2) },
    });
    el.querySelectorAll('table').forEach((t) => t.setAttribute('role', 'presentation'));
    const accent = cssVar('--accent');
    const series = chart.addSeries(AreaSeries, {
      lineColor: accent,
      topColor: cssVar('--accent-glow-strong'),
      bottomColor: cssVar('--accent-glow'),
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const points = toEquityPoints(latest.current.snapshots);
    series.setData(points.map(({ time, value }) => ({ time, value })));
    series.createPriceLine({
      price: plotNumber(latest.current.start),
      color: cssVar('--text-3'),
      lineStyle: LineStyle.Dashed,
      lineWidth: 1,
      axisLabelVisible: false,
      title: 'Start',
    });
    createSeriesMarkers(
      series,
      points
        .filter((p) => !p.complete)
        .map((p) => ({
          time: p.time,
          position: 'inBar' as const,
          shape: 'circle' as const,
          color: cssVar('--warn'),
        })),
    );
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [drawn, props.start]);

  return (
    <div
      ref={host}
      role="img"
      aria-label={props.label}
      data-testid="equity-chart"
      data-points={props.snapshots.length}
      className="h-full w-full"
    />
  );
}
