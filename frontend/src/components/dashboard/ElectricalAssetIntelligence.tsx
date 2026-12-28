import { TrendingUp, Brain, Wifi, RefreshCw } from "lucide-react";
import {
  useLSTMPredictions,
  type AssetPrediction,
} from "../../hooks/useLSTMPredictions";
import type { ProcessedAsset, LSTMFutureStatus } from "../../types/firebase";

interface ElectricalAssetIntelligenceProps {
  assets: ProcessedAsset[] | Record<string, ProcessedAsset>;
}

/**
 * Section 2: Electrical Asset Intelligence
 * Reads live LSTM future_prediction data from the ProcessedAsset[]
 * array produced by subscribeToAssets — no secondary Firebase listener.
 */
export default function ElectricalAssetIntelligence({
  assets,
}: ElectricalAssetIntelligenceProps) {
  const assetArray = Array.isArray(assets) ? assets : Object.values(assets);

  const { trends, assetPredictions, loading, lastUpdated } = useLSTMPredictions(
    assetArray as ProcessedAsset[],
  );

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-8 border-b border-slate-100 bg-gradient-to-r from-blue-50 to-indigo-50">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-blue-600 rounded-lg">
                <Brain className="w-5 h-5 text-white" />
              </div>
              <h3 className="font-black text-slate-800 uppercase tracking-tight text-lg">
                Electrical Asset Intelligence
              </h3>
            </div>
            <p className="text-xs text-slate-600 uppercase font-bold tracking-wider ml-11">
              LSTM Predictive Analytics & Trend Detection
            </p>
          </div>

          {/* Sync indicator */}
          <div className="flex flex-col items-end gap-1">
            {loading ? (
              <div className="flex items-center gap-1.5 text-slate-400 text-xs font-bold">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Syncing…
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-emerald-600 text-xs font-bold">
                <Wifi className="w-3.5 h-3.5" />
                Live
              </div>
            )}
            {lastUpdated && (
              <span className="text-[10px] text-slate-400">
                Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-8">
        {/* Degradation Trends */}
        <div className="mb-8">
          <h4 className="text-sm font-black text-slate-700 uppercase mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            Degradation Trends Detected
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <TrendCard
              label="Voltage Decline"
              count={trends?.voltageDecline ?? 0}
              icon="📉"
            />
            <TrendCard
              label="Increasing Load"
              count={trends?.increasingLoad ?? 0}
              icon="⚡"
            />
            <TrendCard
              label="Rising Temperature"
              count={trends?.risingTemp ?? 0}
              icon="🌡️"
            />
          </div>
        </div>

        {/* Per-Asset LSTM Table */}
        {assetPredictions.length > 0 && (
          <div className="mb-8">
            <h4 className="text-sm font-black text-slate-700 uppercase mb-4 flex items-center gap-2">
              <Brain className="w-4 h-4" />
              Asset-Level LSTM Forecast
              <span className="ml-auto text-[10px] font-bold text-slate-400 normal-case">
                {assetPredictions.length} assets with active predictions
              </span>
            </h4>

            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    {[
                      "Asset ID",
                      "LSTM Status",
                      "Fault Probability",
                      "Est. Time to Fault",
                    ].map((h) => (
                      <th
                        key={h}
                        className="text-left px-4 py-3 text-[10px] font-black text-slate-500 uppercase tracking-wider"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assetPredictions.slice(0, 10).map((ap) => (
                    <AssetPredictionRow key={ap.assetId} prediction={ap} />
                  ))}
                </tbody>
              </table>

              {assetPredictions.length > 10 && (
                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 font-semibold">
                  +{assetPredictions.length - 10} more assets with active LSTM
                  predictions
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// SUB-COMPONENTS
// ============================================================

function TrendCard({
  label,
  count,
  icon,
}: {
  label: string;
  count: number;
  icon: string;
}) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3">
      <div className="text-3xl">{icon}</div>
      <div>
        <div className="text-xs font-bold text-slate-500 uppercase">
          {label}
        </div>
        <div className="text-2xl font-black text-slate-800">
          {count} <span className="text-sm text-slate-500">assets</span>
        </div>
      </div>
    </div>
  );
}

const lstmStatusConfig: Record<
  LSTMFutureStatus,
  { label: string; className: string }
> = {
  HIGH_RISK: { label: "High Risk", className: "bg-red-100 text-red-700" },
  MEDIUM_RISK: {
    label: "Medium Risk",
    className: "bg-orange-100 text-orange-700",
  },
  LOW_RISK: { label: "Low Risk", className: "bg-green-100 text-green-700" },
  WAITING_SEQUENCE: {
    label: "Warming Up",
    className: "bg-slate-100 text-slate-500",
  },
  UNAVAILABLE: {
    label: "Unavailable",
    className: "bg-slate-100 text-slate-400",
  },
  PENDING: { label: "Pending", className: "bg-slate-100 text-slate-400" },
  ERROR: { label: "Error", className: "bg-red-50 text-red-400" },
};

function AssetPredictionRow({ prediction }: { prediction: AssetPrediction }) {
  const statusCfg = lstmStatusConfig[prediction.futureStatus] ?? {
    label: prediction.futureStatus,
    className: "bg-slate-100 text-slate-500",
  };

  const barColor =
    prediction.probability >= 0.85
      ? "bg-red-500"
      : prediction.probability >= 0.65
        ? "bg-orange-400"
        : "bg-emerald-400";

  return (
    <tr className="hover:bg-slate-50 transition-colors">
      <td className="px-4 py-3 font-mono text-xs font-bold text-slate-700">
        {prediction.assetId}
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-block px-2 py-1 rounded text-[10px] font-black uppercase ${statusCfg.className}`}
        >
          {statusCfg.label}
        </span>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex-1 bg-slate-200 rounded-full h-1.5 w-24">
            <div
              className={`h-1.5 rounded-full ${barColor} transition-all duration-500`}
              style={{ width: `${Math.round(prediction.probability * 100)}%` }}
            />
          </div>
          <span className="text-xs font-black text-slate-700 w-10 text-right">
            {Math.round(prediction.probability * 100)}%
          </span>
        </div>
      </td>
      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
        {prediction.timeToFault}
      </td>
    </tr>
  );
}
