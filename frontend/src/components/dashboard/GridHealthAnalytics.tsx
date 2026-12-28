import { Activity, Zap, TrendingUp, Thermometer } from "lucide-react";
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from "recharts";

import type { GridHealthAnalyticsProps, Asset } from "../../types";
interface ScatterDataPoint {
  current: number;
  voltage: number;
  name: string;
  status: string;
  id: string;
}

/**
 * Section 3: Grid Health & Voltage vs Current Analytics
 * Real-time metrics + scatter plot visualization
 */
export default function GridHealthAnalytics({
  assets,
}: GridHealthAnalyticsProps) {
  // Calculate metrics
  const metrics = calculateGridMetrics(assets);

  // Prepare data for scatter plot
  const scatterData = Object.values(assets).map((asset: Asset) => ({
    current: asset.current || 0,
    voltage: asset.voltage || 0,
    name: asset.name,
    status: getAssetStatus(asset),
    id: asset.id,
  }));

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-8 border-b border-slate-100 bg-gradient-to-r from-emerald-50 to-teal-50">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-emerald-600 rounded-lg">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <h3 className="font-black text-slate-800 uppercase tracking-tight text-lg">
            Grid Health & Analytics
          </h3>
        </div>
        <p className="text-xs text-slate-600 uppercase font-bold tracking-wider ml-11">
          Real-time Electrical Parameters & Visual Analysis
        </p>
      </div>

      {/* Content */}
      <div className="p-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left: Grid Metrics */}
          <div className="space-y-4">
            <h4 className="text-sm font-black text-slate-700 uppercase mb-4">
              System Metrics
            </h4>

            <MetricBox
              icon={<Zap className="w-5 h-5 text-blue-600" />}
              label="System Load"
              value={`${metrics.systemLoad.toFixed(1)} MW`}
              trend="+2.1%"
              trendUp
            />

            <MetricBox
              icon={<Activity className="w-5 h-5 text-purple-600" />}
              label="Average Voltage"
              value={`${metrics.avgVoltage.toFixed(1)}V`}
              subtitle={`${metrics.voltageStability.toFixed(1)}% stable`}
              status={
                metrics.avgVoltage >= 220 && metrics.avgVoltage <= 240
                  ? "good"
                  : "warning"
              }
            />

            <MetricBox
              icon={<TrendingUp className="w-5 h-5 text-emerald-600" />}
              label="Average Power Factor"
              value={metrics.avgPowerFactor.toFixed(3)}
              status={metrics.avgPowerFactor >= 0.9 ? "good" : "warning"}
            />

            <MetricBox
              icon={<Thermometer className="w-5 h-5 text-orange-600" />}
              label="Average Temperature"
              value={`${metrics.avgTemperature.toFixed(1)}°C`}
              status={
                metrics.avgTemperature <= 30
                  ? "good"
                  : metrics.avgTemperature <= 35
                    ? "warning"
                    : "critical"
              }
            />

            {/* Quality Indicators */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-black text-slate-500 uppercase mb-3">
                Quality Indicators
              </div>
              <div className="space-y-2 text-sm">
                <QualityIndicator
                  label="Voltage Violations"
                  count={metrics.voltageViolations}
                  critical={metrics.voltageViolations > 5}
                />
                <QualityIndicator
                  label="Overload Events"
                  count={metrics.overloadEvents}
                  critical={metrics.overloadEvents > 3}
                />
                <QualityIndicator
                  label="Poor PF Assets"
                  count={metrics.poorPF}
                  critical={metrics.poorPF > 10}
                />
              </div>
            </div>
          </div>

          {/* Right: Voltage vs Current Scatter Plot */}
          <div className="lg:col-span-2">
            <h4 className="text-sm font-black text-slate-700 uppercase mb-4">
              Voltage vs Current Analysis
            </h4>

            <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
              <ResponsiveContainer width="100%" height={400}>
                <ScatterChart
                  margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" />
                  <XAxis
                    type="number"
                    dataKey="current"
                    name="Current (A)"
                    unit="A"
                    domain={[0, 35]}
                    label={{
                      value: "Current (A)",
                      position: "insideBottom",
                      offset: -10,
                      style: { fontSize: 12, fontWeight: "bold" },
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="voltage"
                    name="Voltage (V)"
                    unit="V"
                    domain={[200, 250]}
                    label={{
                      value: "Voltage (V)",
                      angle: -90,
                      position: "insideLeft",
                      style: { fontSize: 12, fontWeight: "bold" },
                    }}
                  />

                  {/* Safe voltage range */}
                  <ReferenceLine
                    y={220}
                    stroke="#10b981"
                    strokeDasharray="3 3"
                    label={{ value: "Min Safe (220V)", fontSize: 10 }}
                  />
                  <ReferenceLine
                    y={240}
                    stroke="#10b981"
                    strokeDasharray="3 3"
                    label={{ value: "Max Safe (240V)", fontSize: 10 }}
                  />

                  {/* Safe current range */}
                  <ReferenceLine
                    x={25}
                    stroke="#f59e0b"
                    strokeDasharray="3 3"
                    label={{
                      value: "Warning (25A)",
                      fontSize: 10,
                      position: "top",
                    }}
                  />
                  <ReferenceLine
                    x={30}
                    stroke="#ef4444"
                    strokeDasharray="3 3"
                    label={{
                      value: "Danger (30A)",
                      fontSize: 10,
                      position: "top",
                    }}
                  />

                  <Tooltip content={<CustomTooltip />} />

                  <Scatter data={scatterData}>
                    {scatterData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={getStatusColor(entry.status)}
                        opacity={0.8}
                      />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>

              {/* Legend */}
              <div className="flex items-center justify-center gap-6 mt-4">
                <LegendItem color="bg-emerald-500" label="Normal" />
                <LegendItem color="bg-amber-500" label="Warning" />
                <LegendItem color="bg-red-500" label="Critical" />
              </div>
            </div>

            {/* Insights */}
            <div className="mt-4 bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="text-xs font-black text-blue-900 uppercase mb-2">
                📊 Key Insights
              </div>
              <ul className="text-sm text-slate-700 space-y-1">
                <li>
                  •{" "}
                  <strong>
                    {
                      scatterData.filter(
                        (d) => d.voltage < 220 || d.voltage > 240,
                      ).length
                    }
                  </strong>{" "}
                  assets outside safe voltage range
                </li>
                <li>
                  •{" "}
                  <strong>
                    {scatterData.filter((d) => d.current > 30).length}
                  </strong>{" "}
                  assets in critical overload condition
                </li>
                <li>
                  • High current correlates with voltage drop in{" "}
                  <strong>{calculateCorrelation(scatterData)}%</strong> of cases
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================
// SUB-COMPONENTS
// ============================================

interface MetricBoxProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  subtitle?: string;
  trend?: string;
  trendUp?: boolean;
  status?: "good" | "warning" | "critical";
}

function MetricBox({
  icon,
  label,
  value,
  subtitle,
  trend,
  trendUp,
  status,
}: MetricBoxProps) {
  const statusColors = {
    good: "border-emerald-200 bg-emerald-50",
    warning: "border-amber-200 bg-amber-50",
    critical: "border-red-200 bg-red-50",
  };

  return (
    <div
      className={`border rounded-xl p-4 ${status ? statusColors[status] : "border-slate-200 bg-slate-50"}`}
    >
      <div className="flex items-center gap-3 mb-2">
        {icon}
        <div className="text-xs font-bold text-slate-600 uppercase">
          {label}
        </div>
      </div>
      <div className="text-2xl font-black text-slate-800">{value}</div>
      {subtitle && (
        <div className="text-xs text-slate-600 mt-1">{subtitle}</div>
      )}
      {trend && (
        <div
          className={`text-xs font-bold mt-1 ${trendUp ? "text-emerald-600" : "text-red-600"}`}
        >
          {trendUp ? "↑" : "↓"} {trend}
        </div>
      )}
    </div>
  );
}

function QualityIndicator({
  label,
  count,
  critical,
}: {
  label: string;
  count: number;
  critical: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-600">{label}</span>
      <span
        className={`font-bold ${critical ? "text-red-600" : "text-slate-800"}`}
      >
        {count}
      </span>
    </div>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className={`w-3 h-3 rounded-full ${color}`}></div>
      <span className="text-xs font-semibold text-slate-600">{label}</span>
    </div>
  );
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: { name: string; voltage: number; current: number; status: string };
  }>;
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-white border-2 border-slate-300 rounded-lg p-3 shadow-lg">
        <div className="font-bold text-sm text-slate-800 mb-1">{data.name}</div>
        <div className="text-xs text-slate-600">
          <div>
            Voltage: <strong>{data.voltage.toFixed(1)}V</strong>
          </div>
          <div>
            Current: <strong>{data.current.toFixed(1)}A</strong>
          </div>
          <div className="mt-1">
            Status:{" "}
            <strong
              className={
                data.status === "danger"
                  ? "text-red-600"
                  : data.status === "warning"
                    ? "text-amber-600"
                    : "text-emerald-600"
              }
            >
              {data.status.toUpperCase()}
            </strong>
          </div>
        </div>
      </div>
    );
  }
  return null;
}

// ============================================
// HELPER FUNCTIONS
// ============================================

function calculateGridMetrics(assets: Record<string, Asset>) {
  const assetArray = Object.values(assets);
  const count = assetArray.length || 1; // avoid division by zero

  const systemLoad = assetArray.reduce(
    (sum, a) => sum + (a.powerConsumption || 0),
    0,
  );
  const avgVoltage =
    assetArray.reduce((sum, a) => sum + (a.voltage || 0), 0) / count;
  const avgPowerFactor =
    assetArray.reduce((sum, a) => sum + (a.powerFactor || 0), 0) / count;
  const avgTemperature =
    assetArray.reduce((sum, a) => sum + (a.temperature || 0), 0) / count;

  const voltageViolations = assetArray.filter(
    (a) => a.voltage < 220 || a.voltage > 240,
  ).length;
  const overloadEvents = assetArray.filter((a) => a.current > 30).length;
  const poorPF = assetArray.filter((a) => a.powerFactor < 0.9).length;

  const voltageStable = assetArray.filter(
    (a) => a.voltage >= 220 && a.voltage <= 240,
  ).length;
  const voltageStability = (voltageStable / count) * 100;

  return {
    systemLoad,
    avgVoltage,
    avgPowerFactor,
    avgTemperature,
    voltageViolations,
    overloadEvents,
    poorPF,
    voltageStability,
  };
}

function getAssetStatus(asset: Asset): "normal" | "warning" | "danger" {
  const voltage = asset.voltage || 0;
  const current = asset.current || 0;
  const temp = asset.temperature || 0;
  const pf = asset.powerFactor || 1;

  if (
    voltage < 220 ||
    voltage > 240 ||
    current > 30 ||
    temp > 35 ||
    pf < 0.85
  ) {
    return "danger";
  }
  if (voltage < 225 || voltage > 235 || current > 25 || temp > 25 || pf < 0.9) {
    return "warning";
  }
  return "normal";
}

function getStatusColor(status: string): string {
  const colors = {
    danger: "#ef4444",
    warning: "#f59e0b",
    normal: "#10b981",
  };
  return colors[status as keyof typeof colors] || colors.normal;
}

function calculateCorrelation(data: ScatterDataPoint[]): number {
  const highCurrent = data.filter((d) => d.current > 40);
  const lowVoltage = highCurrent.filter((d) => d.voltage < 225);
  return highCurrent.length > 0
    ? Math.round((lowVoltage.length / highCurrent.length) * 100)
    : 0;
}
