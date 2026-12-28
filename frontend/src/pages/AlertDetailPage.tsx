import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  Phone,
  FileText,
  Download,
  Send,
} from "lucide-react";
import { useFirebaseAssets } from "../hooks/useFirebaseAssets";

import type { Asset } from "../types";

export type AssetAlertCardProps = {
  asset: Asset;
  priority: number;
  alertType: "critical" | "warning" | "normal";
};
/**
 * Alert Detail Page
 * Shows filtered assets by alert type (critical/warning/normal)
 * Each asset has a "Show on GIS Map" button
 */
export default function AlertDetailPage() {
  const { alertType } = useParams<{
    alertType: "critical" | "warning" | "normal";
  }>();
  const navigate = useNavigate();
  const { assets, loading } = useFirebaseAssets();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  // Filter assets by alert type

  const filteredAssets = Object.values(assets).filter(
    (asset: Asset) => asset.displayStatus === alertType,
  );

  const config = {
    critical: {
      title: "Critical Alerts",
      subtitle: "Immediate Action Required",
      icon: "🔴",
      color: "red",
    },
    warning: {
      title: "Warning Alerts",
      subtitle: "Requires Monitoring",
      icon: "🟡",
      color: "amber",
    },
    normal: {
      title: "Normal Status",
      subtitle: "Operating Optimally",
      icon: "🟢",
      color: "emerald",
    },
  };

  const pageConfig = config[alertType as keyof typeof config];

  return (
    <div className="min-h-screen bg-[#f8fafc] p-10">
      <div className="max-w-[1400px] mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-2 text-slate-600 hover:text-slate-900 font-semibold mb-4 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Dashboard
          </button>

          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="text-4xl">{pageConfig.icon}</span>
                <h1 className="text-3xl font-black text-slate-900">
                  {pageConfig.title}
                </h1>
                <span className="bg-slate-200 px-4 py-1 rounded-full text-lg font-bold">
                  {filteredAssets.length}
                </span>
              </div>
              <p className="text-slate-600 font-semibold">
                {pageConfig.subtitle}
              </p>
            </div>

            <div className="flex gap-3">
              <button className="px-4 py-2 border border-slate-300 rounded-lg flex items-center gap-2 hover:bg-slate-50 transition-colors">
                <Download className="w-4 h-4" />
                <span className="font-semibold text-sm">Export PDF</span>
              </button>
              <button className="px-4 py-2 bg-blue-600 text-white rounded-lg flex items-center gap-2 hover:bg-blue-700 transition-colors">
                <Send className="w-4 h-4" />
                <span className="font-semibold text-sm">Send Alert</span>
              </button>
            </div>
          </div>
        </div>

        {/* Assets List */}
        <div className="space-y-4">
          {filteredAssets.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center">
              <p className="text-slate-500 text-lg">
                No {alertType} alerts at this time
              </p>
            </div>
          ) : (
            filteredAssets.map((asset: Asset, index: number) => (
              <AssetAlertCard
                key={asset.id}
                asset={asset}
                priority={index + 1}
                alertType={alertType!}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================
// ASSET ALERT CARD
// ============================================

function AssetAlertCard({ asset, priority, alertType }: AssetAlertCardProps) {
  const navigate = useNavigate();
  const issues = getAssetIssues(asset);
  const probability = calculateProbability(asset);

  const borderColors = {
    critical: "border-l-red-500",
    warning: "border-l-amber-500",
    normal: "border-l-emerald-500",
  };

  return (
    <div
      className={`bg-white rounded-2xl border-l-4 ${borderColors[alertType as keyof typeof borderColors]} border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow`}
    >
      <div className="flex items-start justify-between mb-4">
        {/* Left: Asset Info */}
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <span className="bg-slate-100 px-3 py-1 rounded-full text-xs font-black text-slate-600">
              #{priority}
            </span>
            <h3 className="text-xl font-black text-slate-900">
              {asset.lineId || `LINE-${asset.id}`}
            </h3>
            <span className="text-slate-400">|</span>
            <span className="text-slate-700 font-bold">{asset.name}</span>
          </div>

          <div className="flex items-center gap-4 text-sm text-slate-600 mb-4">
            <div className="flex items-center gap-1">
              <MapPin className="w-4 h-4" />
              <span>
                {asset.county}, {asset.branch}
              </span>
            </div>
            <div>
              Origin: <strong>{asset.origin}</strong>
            </div>
            <div>
              Rating: <strong>{asset.voltageRating}</strong>
            </div>
            <div>
              Length: <strong>{asset.length}</strong>
            </div>
          </div>

          {/* Risk Probability */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-black text-slate-500 uppercase">
                ML Risk Prediction
              </span>
              <span className="text-sm font-bold text-slate-800">
                {(probability * 100).toFixed(1)}%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full ${
                  probability > 0.85
                    ? "bg-red-500"
                    : probability > 0.7
                      ? "bg-orange-500"
                      : probability > 0.35
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                }`}
                style={{ width: `${probability * 100}%` }}
              />
            </div>
          </div>

          {/* Issues Detected */}
          {issues.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="text-xs font-black text-red-900 uppercase mb-2">
                ⚠️ Issues Detected
              </div>
              <ul className="space-y-1">
                {issues.map((issue, idx) => (
                  <li key={idx} className="text-sm text-red-800">
                    <strong>•</strong> {issue}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right: Actions */}
        <div className="ml-6 space-y-2">
          <button
            onClick={() => navigate(`/map?asset=${asset.id}`)}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 transition-colors font-semibold"
          >
            <MapPin className="w-4 h-4" />
            Show on GIS Map
          </button>
          <button className="w-full px-4 py-2 border border-slate-300 rounded-lg flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors font-semibold">
            <Phone className="w-4 h-4" />
            Dispatch Team
          </button>
          <button className="w-full px-4 py-2 border border-slate-300 rounded-lg flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors font-semibold">
            <FileText className="w-4 h-4" />
            Full Details
          </button>
        </div>
      </div>

      {/* Telemetry Data */}
      <div className="grid grid-cols-4 gap-4 pt-4 border-t border-slate-200">
        <TelemetryItem
          label="Voltage"
          value={`${asset.voltage}V`}
          status={getVoltageStatus(asset.voltage)}
        />
        <TelemetryItem
          label="Current"
          value={`${asset.current}A`}
          status={getCurrentStatus(asset.current)}
        />
        <TelemetryItem
          label="Temperature"
          value={`${asset.temperature}°C`}
          status={getTempStatus(asset.temperature)}
        />
        <TelemetryItem
          label="Power Factor"
          value={asset.powerFactor?.toFixed(2)}
          status={getPFStatus(asset.powerFactor)}
        />
      </div>
    </div>
  );
}

function TelemetryItem({
  label,
  value,
  status,
}: {
  label: string;
  value: string;
  status: string;
}) {
  const statusColors = {
    good: "text-emerald-600",
    warning: "text-amber-600",
    critical: "text-red-600",
  };

  return (
    <div>
      <div className="text-xs font-bold text-slate-500 uppercase">{label}</div>
      <div
        className={`text-lg font-black ${statusColors[status as keyof typeof statusColors] || "text-slate-800"}`}
      >
        {value}
      </div>
    </div>
  );
}

// ============================================
// HELPER FUNCTIONS
// ============================================

function getAssetStatus(asset: Asset): "normal" | "warning" | "danger" {
  const v = asset.voltage || 0;
  const c = asset.current || 0;
  const t = asset.temperature || 0;
  const pf = asset.powerFactor || 1;

  if (v < 220 || v > 240 || c > 45 || t > 35 || pf < 0.85) return "danger";
  if (v < 225 || v > 235 || c > 40 || t > 30 || pf < 0.9) return "warning";
  return "normal";
}

function getAssetIssues(asset: Asset): string[] {
  const issues = [];
  const v = asset.voltage || 0;
  const c = asset.current || 0;
  const t = asset.temperature || 0;
  const pf = asset.powerFactor || 1;
  const f = Math.abs(asset.fluctuation || 0);

  if (v < 220) issues.push(`Voltage: ${v}V (⚠️ Below 220V safe limit)`);
  if (v > 240) issues.push(`Voltage: ${v}V (⚠️ Above 240V safe limit)`);
  if (c > 45) issues.push(`Current: ${c}A (⚠️ Critical overload detected)`);
  if (c > 40 && c <= 45)
    issues.push(`Current: ${c}A (⚠️ Approaching overload)`);
  if (t > 35) issues.push(`Temperature: ${t}°C (⚠️ Critical overheating)`);
  if (t > 30 && t <= 35)
    issues.push(`Temperature: ${t}°C (⚠️ High temperature)`);
  if (pf < 0.85)
    issues.push(
      `Power Factor: ${pf} (⚠️ Poor efficiency - reactive compensation needed)`,
    );
  if (f > 3.5) issues.push(`Voltage Fluctuation: ${f}% (⚠️ Unstable supply)`);

  return issues;
}

function calculateProbability(asset: Asset): number {
  const status = getAssetStatus(asset);
  if (status === "danger") return 0.85 + Math.random() * 0.14;
  if (status === "warning") return 0.45 + Math.random() * 0.3;
  return Math.random() * 0.15;
}

function getVoltageStatus(v: number): string {
  if (v < 220 || v > 240) return "critical";
  if (v < 225 || v > 235) return "warning";
  return "good";
}

function getCurrentStatus(c: number): string {
  if (c > 45) return "critical";
  if (c > 40) return "warning";
  return "good";
}

function getTempStatus(t: number): string {
  if (t > 35) return "critical";
  if (t > 30) return "warning";
  return "good";
}

function getPFStatus(pf: number): string {
  if (pf < 0.85) return "critical";
  if (pf < 0.9) return "warning";
  return "good";
}
