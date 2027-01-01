/**
 * ComplianceRateTrend – Line chart of daily briefing completion % over last 30 days.
 * Loading / empty / error states per project pattern.
 */

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { format, parseISO } from "date-fns";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export interface DailyCompliancePoint {
  date: string;
  percentage: number;
  completed: number;
  total: number;
}

interface ComplianceRateTrendProps {
  data: DailyCompliancePoint[];
  targetPercent?: number;
  isLoading?: boolean;
  error: Error | null;
  refetch: () => void;
}

export default function ComplianceRateTrend({
  data,
  targetPercent = 95,
  isLoading,
  error,
  refetch,
}: ComplianceRateTrendProps) {
  if (isLoading) {
    return (
      <div className="relative min-w-0 rounded-none border border-line-light bg-paper p-4 text-ink sm:p-5">
        <FrameTicks />
      <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink mb-3">Completion rate (30 days)</h3>
        <div className="h-64 w-full animate-pulse motion-reduce:animate-none rounded-none bg-ink/10" aria-hidden />
      </div>
    );
  }

  if (error) {
    return (
      <div className="relative rounded-none border border-danger/40 bg-surface-1 p-4 text-bone">
        <FrameTicks />
      <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone mb-2">Completion rate (30 days)</h3>
        <p className="text-sm text-danger" role="alert">
          {error.message}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="min-h-11 mt-2 border border-line-dark bg-surface-2 text-sm font-medium text-bone-2 hover:text-bone focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember rounded-none px-2 py-1"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className="relative rounded-none border border-line-light bg-paper p-4 text-ink sm:p-5 flex flex-col items-center justify-center min-h-[200px]">
        <FrameTicks />
        <p className="text-sm text-ink-2">No briefing data for this period.</p>
      </div>
    );
  }

  const chartData = [...data].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  return (
    <div className="relative min-w-0 rounded-none border border-line-light bg-paper p-4 text-ink sm:p-5">
      <FrameTicks />
      <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink mb-3">
        Completion rate (30 days) — target {targetPercent}%
      </h3>
      <div className="h-64 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 8, right: 8, left: 0, bottom: 24 }}
          >
            <XAxis
              dataKey="date"
              tick={{ fill: "#6A6966", fontSize: 11 }}
              tickLine={{ stroke: "rgba(39,38,37,0.16)" }}
              tickFormatter={(v) => format(parseISO(v), "M/d")}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fill: "#6A6966", fontSize: 11 }}
              tickLine={{ stroke: "rgba(39,38,37,0.16)" }}
              axisLine={{ stroke: "rgba(39,38,37,0.16)" }}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#EFEEEA",
                border: "1px solid rgba(39,38,37,0.16)",
                borderRadius: 0,
              }}
              labelStyle={{ color: "#272625" }}
              itemStyle={{ color: "#272625" }}
              labelFormatter={(v) => format(parseISO(v), "MMM d, yyyy")}
              formatter={(value, _name, props) => [
                `${value ?? 0}% (${props?.payload?.completed ?? 0}/${props?.payload?.total ?? 0})`,
                "Completed",
              ]}
            />
            <ReferenceLine
              y={targetPercent}
              stroke="#6A6966"
              strokeDasharray="4 4"
              strokeWidth={1}
            />
            <Line
              type="monotone"
              dataKey="percentage"
              stroke="#00A1FF"
              strokeWidth={2}
              dot={{ fill: "#00A1FF", r: 3 }}
              isAnimationActive={false}
              name="Completed %"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
