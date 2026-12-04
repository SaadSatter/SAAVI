"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useId } from "react";
import { dateLabel, money, number } from "./analytics-data";
import { MissingData } from "./analytics-ui";

const grid = "#25243a";
const tick = { fill: "#a5a2b7", fontSize: 12 };
const tooltip = { background: "#181724", border: "1px solid #34324a", borderRadius: 10, color: "#f1eeff", fontSize: 13 };
const dayFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
type Day = { day: string; time: number; runs: number; tokens?: number; cost?: number; tokenCoverage: string; costCoverage: string };
type Series = "runs" | "tokens" | "cost";
const series = {
  runs: { title: "Review runs", color: "#a692ff", format: number },
  tokens: { title: "Measured tokens", color: "#60d7e5", format: number },
  cost: { title: "Estimated cost", color: "#62d7ac", format: money },
};
const shortNumber = (value: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);

export function TrendChart({ days, metric }: { days: Day[]; metric: Series }) {
  const gradient = useId().replace(/[^\w-]/g, "");
  const { title, color, format } = series[metric];
  if (!days.some((day) => day[metric] !== undefined)) {
    return <MissingData>No dated, measured records for this metric.</MissingData>;
  }
  return (
    <div className="analytics-chart" aria-label={title}>
      <ResponsiveContainer width="100%" height={256} minWidth={0}>
        <AreaChart data={days} margin={{ top: 14, right: 20, bottom: 0, left: -7 }} accessibilityLayer>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.30} />
              <stop offset="100%" stopColor={color} stopOpacity={0.015} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={grid} strokeDasharray="3 5" />
          <XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(value: number) => dayFormat.format(value)} tick={tick} tickLine={false} axisLine={false} minTickGap={26} />
          <YAxis width={58} tickFormatter={metric === "cost" ? money : shortNumber} tick={tick} tickLine={false} axisLine={false} allowDecimals={metric === "cost"} />
          <Tooltip
            content={({ active, payload }) => {
              const day = payload?.[0]?.payload as Day | undefined;
              if (!active || !day) return null;
              return (
                <div className="analytics-tooltip">
                  <strong>{dateLabel(day.day)}</strong>
                  <span>{title} · {format(day[metric])}</span>
                  {metric === "tokens" && <small>{day.tokenCoverage}</small>}
                  {metric === "cost" && <small>{day.costCoverage}</small>}
                </div>
              );
            }}
          />
          <Area dataKey={metric} name={title} type="linear" stroke={color} strokeWidth={2.3} fill={`url(#${gradient})`} activeDot={{ r: 5, fill: color, stroke: "#191528", strokeWidth: 2 }} dot={days.length <= 4 ? { r: 3, fill: color } : false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export type BarDatum = { label: string; value?: number; color?: string; detail?: string };

export function Distribution({ items, format = number, color = "#9a87ff", maxValue }: {
  items: BarDatum[]; format?: (value?: number) => string; color?: string; maxValue?: number;
}) {
  if (!items.some((item) => item.value !== undefined)) {
    return <MissingData>No measured values for this selection.</MissingData>;
  }
  const max = maxValue ?? Math.max(...items.map((entry) => entry.value ?? 0));
  return (
    <div className="analytics-list-bars">
      {items.map((item) => {
        const share = item.value !== undefined && max > 0 ? Math.min(1, item.value / max) : 0;
        return (
          <div className="analytics-list-bar" key={item.label}>
            <div>
              <span>{item.label}</span>
              <strong>{format(item.value)}</strong>
            </div>
            <div className="analytics-bar-track" aria-hidden="true">
              <span style={{ width: `${share * 100}%`, background: item.color ?? color }} />
            </div>
            {item.detail && <small>{item.detail}</small>}
          </div>
        );
      })}
    </div>
  );
}

export function DurationChart({ items }: { items: BarDatum[] }) {
  if (!items.some((item) => Boolean(item.value))) return <MissingData>No recorded durations for this selection.</MissingData>;
  return (
    <div className="analytics-chart" aria-label="Run duration distribution">
      <ResponsiveContainer width="100%" minWidth={0} height={215}>
        <BarChart data={items} margin={{ top: 12, right: 4, bottom: 0, left: -22 }} accessibilityLayer>
          <CartesianGrid vertical={false} stroke={grid} strokeDasharray="3 5" />
          <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} width={50} />
          <Tooltip cursor={{ fill: "#242039" }} contentStyle={tooltip} labelStyle={{ color: "#f1eeff" }} itemStyle={{ color: "#ddd8ff" }} />
          <Bar dataKey="value" name="Runs" fill="#a692ff" radius={[5, 5, 0, 0]} maxBarSize={37} isAnimationActive={false}>
            {items.map(({ label }) => <Cell key={label} fill="#947fff" />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
