// import { useReducer, useEffect } from "react";
// import type { ProcessedAsset, LSTMFutureStatus } from "../types/firebase";

// // ============================================
// // PUBLIC TYPES
// // ============================================

// export interface LSTMPredictions {
//   next1hr: number;
//   next4hr: number;
//   next12hr: number;
//   next24hr: number;
// }

// export interface TrendAnalysis {
//   voltageDecline: number;
//   increasingLoad: number;
//   risingTemp: number;
//   highRisk: number;
//   hotspots: number;
//   poorPF: number;
// }

// export interface AssetPrediction {
//   assetId: string;
//   probability: number;
//   timeToFault: string;
//   trend: "improving" | "stable" | "degrading";
//   futureStatus: LSTMFutureStatus;
// }

// export interface UseLSTMPredictionsReturn {
//   predictions: LSTMPredictions | null;
//   trends: TrendAnalysis | null;
//   assetPredictions: AssetPrediction[];
//   loading: boolean;
//   lastUpdated: Date | null;
// }

// // ============================================
// // REDUCER — single dispatch replaces 5x setState
// // ============================================

// interface LSTMState {
//   predictions: LSTMPredictions | null;
//   trends: TrendAnalysis | null;
//   assetPredictions: AssetPrediction[];
//   loading: boolean;
//   lastUpdated: Date | null;
// }

// const initialState: LSTMState = {
//   predictions: null,
//   trends: null,
//   assetPredictions: [],
//   loading: true,
//   lastUpdated: null,
// };

// type LSTMAction =
//   | {
//       type: "UPDATE";
//       payload: {
//         predictions: LSTMPredictions;
//         trends: TrendAnalysis;
//         assetPredictions: AssetPrediction[];
//       };
//     }
//   | { type: "NO_DATA" };

// function lstmReducer(state: LSTMState, action: LSTMAction): LSTMState {
//   switch (action.type) {
//     case "UPDATE":
//       return {
//         predictions: action.payload.predictions,
//         trends: action.payload.trends,
//         assetPredictions: action.payload.assetPredictions,
//         loading: false,
//         lastUpdated: new Date(),
//       };
//     case "NO_DATA":
//       return { ...state, loading: false };
//     default:
//       return state;
//   }
// }

// // ============================================
// // HELPERS
// // ============================================

// /** Status values that mean the LSTM hasn't produced a usable reading yet. */
// const INACTIVE_STATUSES = new Set<LSTMFutureStatus>([
//   "WAITING_SEQUENCE",
//   "UNAVAILABLE",
//   "PENDING",
//   "ERROR",
// ]);

// function probabilityToTimeEstimate(
//   probability: number | null,
//   status: LSTMFutureStatus,
// ): string {
//   if (probability === null) return "—";
//   if (status === "HIGH_RISK") {
//     const hrs = Math.max(1, Math.round((1 - probability) * 4));
//     return `~${hrs}hr${hrs !== 1 ? "s" : ""}`;
//   }
//   if (status === "MEDIUM_RISK") {
//     const hrs = 4 + Math.round((1 - probability) * 8);
//     return `~${hrs}hrs`;
//   }
//   return ">12hrs";
// }

// function deriveTrend(
//   rfProbability: number,
//   futureStatus: LSTMFutureStatus,
//   lstmProbability: number, // ← add this
// ): "improving" | "stable" | "degrading" {
//   // HIGH_RISK or MEDIUM_RISK from LSTM = clearly degrading
//   if (futureStatus === "HIGH_RISK" || futureStatus === "MEDIUM_RISK") {
//     return "degrading";
//   }
//   // LOW_RISK but RF also elevated = stable (not improving yet)
//   if (rfProbability > 0.3 || lstmProbability > 0.4) {
//     return "stable";
//   }
//   // Both models agree it's low risk = improving
//   return "improving";
// }

// function estimateTimeline(assets: ProcessedAsset[]): LSTMPredictions {
//   let next1hr = 0,
//     next4hr = 0,
//     next12hr = 0,
//     next24hr = 0;

//   for (const asset of assets) {
//     const fp = asset.future_prediction;
//     if (!fp || INACTIVE_STATUSES.has(fp.status) || fp.probability === null)
//       continue;

//     const { probability: prob, status } = fp;

//     if (status === "HIGH_RISK") {
//       next1hr++;
//       next4hr++;
//       next12hr++;
//       next24hr++;
//     } else if (status === "MEDIUM_RISK") {
//       if (prob >= 0.75) next4hr++;
//       next12hr++;
//       next24hr++;
//     } else if (status === "LOW_RISK") {
//       if ((asset.prediction?.probability ?? 0) >= 0.4) next24hr++;
//     }
//   }

//   return { next1hr, next4hr, next12hr, next24hr };
// }

// function deriveState(assets: ProcessedAsset[]) {
//   const perAsset: AssetPrediction[] = assets
//     .filter((a) => {
//       const fp = a.future_prediction;
//       return (
//         fp &&
//         fp.status &&
//         fp.probability !== null &&
//         fp.probability !== undefined &&
//         !isNaN(fp.probability as number) && // ← guard NaN
//         !INACTIVE_STATUSES.has(fp.status as LSTMFutureStatus)
//       );
//     })
//     .map((a) => {
//       const fp = a.future_prediction!;
//       const prob = fp.probability as number;

//       const assetId = String(a.id ?? a.sensor_id ?? "unknown");

//       const futureStatus: LSTMFutureStatus =
//         !fp.status || INACTIVE_STATUSES.has(fp.status as LSTMFutureStatus)
//           ? "LOW_RISK"
//           : (fp.status as LSTMFutureStatus);

//       return {
//         assetId,
//         probability: prob,
//         timeToFault: probabilityToTimeEstimate(prob, futureStatus),
//         trend: deriveTrend(a.prediction?.probability ?? 0, futureStatus, prob),
//         futureStatus,
//       };
//     })
//     .filter((a) => a.assetId !== "unknown" && !isNaN(a.probability))
//     .sort((x, y) => y.probability - x.probability); // ← highest first

//   const timeline = estimateTimeline(assets);

//   // ── Trend counts — read from telemetry sub-object ─────────

//   const tel = (a: ProcessedAsset) =>
//     (a.telemetry ?? {}) as unknown as Record<string, number>;

//   const getVoltage = (a: ProcessedAsset) => tel(a)["Voltage (V)"] ?? 230;
//   const getCurrent = (a: ProcessedAsset) => tel(a)["Current (A)"] ?? 0;
//   const getTemp = (a: ProcessedAsset) => tel(a)["Temperature (°C)"] ?? 25;
//   const getPF = (a: ProcessedAsset) => tel(a)["Power Factor"] ?? 1;

//   // REPLACE WITH (thresholds calibrated to your data — 230V nominal, current ~20A range, temp ~12–35°C):
//   const trends: TrendAnalysis = {
//     voltageDecline: assets.filter((a) => getVoltage(a) < 228).length,
//     increasingLoad: assets.filter((a) => getCurrent(a) > 25).length,
//     risingTemp: assets.filter((a) => getTemp(a) > 25).length,
//     poorPF: assets.filter((a) => getPF(a) < 0.9).length,
//     highRisk: assets.filter((a) => {
//       const s = a.future_prediction?.status;
//       return s === "HIGH_RISK" || s === "MEDIUM_RISK";
//     }).length,
//     hotspots: Math.floor(
//       assets.filter((a) => a.future_prediction?.status === "HIGH_RISK").length /
//         3,
//     ),
//   };

//   return { predictions: timeline, trends, assetPredictions: perAsset };
// }
// /**
//  * useLSTMPredictions
//  *
//  * Derives LSTM intelligence from the ProcessedAsset[] array already
//  * produced by subscribeToAssets. Uses a single useReducer dispatch
//  * inside the effect to avoid cascading setState renders.
//  */
// export function useLSTMPredictions(
//   assets: ProcessedAsset[] | Record<string, ProcessedAsset>,
// ): UseLSTMPredictionsReturn {
//   const [state, dispatch] = useReducer(lstmReducer, initialState);

//   // useEffect(() => {
//   //   // Normalise: parent may pass an array or a keyed object — handle both
//   //   const assetArray: ProcessedAsset[] = Array.isArray(assets)
//   //     ? assets
//   //     : Object.values(assets);

//   //   if (!assetArray || assetArray.length === 0) {
//   //     dispatch({ type: "NO_DATA" });
//   //     return;
//   //   }

//   //   // All computation is pure — one dispatch updates all state atomically
//   //   const derived = deriveState(assetArray);
//   //   dispatch({ type: "UPDATE", payload: derived });
//   // }, [assets]);

//   useEffect(() => {
//     const assetArray: ProcessedAsset[] = Array.isArray(assets)
//       ? assets
//       : Object.values(assets);

//     if (!assetArray || assetArray.length === 0) {
//       dispatch({ type: "NO_DATA" });
//       return;
//     }

//     const derived = deriveState(assetArray);
//     dispatch({ type: "UPDATE", payload: derived });
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [JSON.stringify(assets)]); // ← stable fingerprint, not the array ref
//   return state;
// }

import { useReducer, useEffect } from "react";
import type { ProcessedAsset, LSTMFutureStatus } from "../types/firebase";

// ============================================
// PUBLIC TYPES
// ============================================

export interface LSTMPredictions {
  next1hr: number;
  next4hr: number;
  next12hr: number;
  next24hr: number;
}

export interface TrendAnalysis {
  voltageDecline: number;
  increasingLoad: number;
  risingTemp: number;
  highRisk: number;
  hotspots: number;
  poorPF: number;
}

export interface AssetPrediction {
  assetId: string;
  probability: number;
  timeToFault: string;
  futureStatus: LSTMFutureStatus;
}

export interface UseLSTMPredictionsReturn {
  predictions: LSTMPredictions | null;
  trends: TrendAnalysis | null;
  assetPredictions: AssetPrediction[];
  loading: boolean;
  lastUpdated: Date | null;
}

// ============================================
// REDUCER
// ============================================

interface LSTMState {
  predictions: LSTMPredictions | null;
  trends: TrendAnalysis | null;
  assetPredictions: AssetPrediction[];
  loading: boolean;
  lastUpdated: Date | null;
}

const initialState: LSTMState = {
  predictions: null,
  trends: null,
  assetPredictions: [],
  loading: true,
  lastUpdated: null,
};

type LSTMAction =
  | {
      type: "UPDATE";
      payload: {
        predictions: LSTMPredictions;
        trends: TrendAnalysis;
        assetPredictions: AssetPrediction[];
      };
    }
  | { type: "NO_DATA" };

function lstmReducer(state: LSTMState, action: LSTMAction): LSTMState {
  switch (action.type) {
    case "UPDATE":
      return {
        predictions: action.payload.predictions,
        trends: action.payload.trends,
        assetPredictions: action.payload.assetPredictions,
        loading: false,
        lastUpdated: new Date(),
      };
    case "NO_DATA":
      return { ...state, loading: false };
    default:
      return state;
  }
}

// ============================================
// HELPERS
// ============================================

/**
 * Statuses that mean no usable LSTM reading yet.
 * WAITING_SEQUENCE = buffer filling (< 20 readings).
 * UNAVAILABLE      = LSTM model not loaded.
 * NOTE: we deliberately exclude ERROR and PENDING here so partial
 * predictions still surface in the table rather than being hidden.
 */
const INACTIVE_STATUSES = new Set<LSTMFutureStatus>([
  "WAITING_SEQUENCE",
  "UNAVAILABLE",
  "PENDING",
  "ERROR",
]);

function probabilityToTimeEstimate(
  probability: number | null,
  status: LSTMFutureStatus,
): string {
  if (probability === null || probability === undefined) return "—";
  if (status === "HIGH_RISK") {
    const hrs = Math.max(1, Math.round((1 - probability) * 4));
    return `~${hrs}hr${hrs !== 1 ? "s" : ""}`;
  }
  if (status === "MEDIUM_RISK") {
    const hrs = 4 + Math.round((1 - probability) * 8);
    return `~${hrs}hrs`;
  }
  return ">12hrs";
}

function estimateTimeline(assets: ProcessedAsset[]): LSTMPredictions {
  let next1hr = 0,
    next4hr = 0,
    next12hr = 0,
    next24hr = 0;
  for (const asset of assets) {
    const fp = asset.future_prediction;
    if (
      !fp ||
      INACTIVE_STATUSES.has(fp.status as LSTMFutureStatus) ||
      fp.probability === null
    )
      continue;
    const { probability: prob, status } = fp;
    if (status === "HIGH_RISK") {
      next1hr++;
      next4hr++;
      next12hr++;
      next24hr++;
    } else if (status === "MEDIUM_RISK") {
      if ((prob ?? 0) >= 0.75) next4hr++;
      next12hr++;
      next24hr++;
    } else if (status === "LOW_RISK") {
      if ((asset.prediction?.probability ?? 0) >= 0.4) next24hr++;
    }
  }
  return { next1hr, next4hr, next12hr, next24hr };
}

// ── Telemetry getters using exact Firebase key names ─────────────────────────
const tel = (a: ProcessedAsset) =>
  (a.telemetry ?? {}) as unknown as Record<string, number>;

const getVoltage = (a: ProcessedAsset) => tel(a)["Voltage (V)"] ?? 230;
const getCurrent = (a: ProcessedAsset) => tel(a)["Current (A)"] ?? 0;
const getTemp = (a: ProcessedAsset) => tel(a)["Temperature (°C)"] ?? 25;
const getPF = (a: ProcessedAsset) => tel(a)["Power Factor"] ?? 1;

function deriveState(assets: ProcessedAsset[]) {
  // ── Per-asset LSTM predictions ──────────────────────────────────────────
  // Include any asset that has a valid numeric probability, regardless of
  // whether it is HIGH/MEDIUM/LOW risk. Only truly inactive statuses are excluded.
  const perAsset: AssetPrediction[] = assets
    .filter((a) => {
      const fp = a.future_prediction;
      if (!fp) return false;
      if (INACTIVE_STATUSES.has(fp.status as LSTMFutureStatus)) return false;
      const prob = fp.probability;
      return prob !== null && prob !== undefined && !isNaN(prob as number);
    })
    .map((a) => {
      const fp = a.future_prediction!;
      const prob = fp.probability as number;
      const assetId = String(a.id ?? a.sensor_id ?? "unknown");
      const futureStatus = fp.status as LSTMFutureStatus;

      return {
        assetId,
        probability: prob,
        timeToFault: probabilityToTimeEstimate(prob, futureStatus),
        futureStatus,
      };
    })
    .filter((a) => a.assetId !== "unknown" && !isNaN(a.probability))
    .sort((x, y) => y.probability - x.probability); // highest risk first

  const timeline = estimateTimeline(assets);

  // ── Trend counts using correct Firebase key names ─────────────────────
  const trends: TrendAnalysis = {
    voltageDecline: assets.filter((a) => getVoltage(a) < 228).length,
    increasingLoad: assets.filter((a) => getCurrent(a) > 25).length,
    risingTemp: assets.filter((a) => getTemp(a) > 25).length,
    poorPF: assets.filter((a) => getPF(a) < 0.9).length,
    highRisk: assets.filter((a) => {
      const s = a.future_prediction?.status;
      return s === "HIGH_RISK" || s === "MEDIUM_RISK";
    }).length,
    hotspots: Math.floor(
      assets.filter((a) => a.future_prediction?.status === "HIGH_RISK").length /
        3,
    ),
  };

  return { predictions: timeline, trends, assetPredictions: perAsset };
}

// ============================================
// HOOK
// ============================================

export function useLSTMPredictions(
  assets: ProcessedAsset[] | Record<string, ProcessedAsset>,
): UseLSTMPredictionsReturn {
  const [state, dispatch] = useReducer(lstmReducer, initialState);

  useEffect(() => {
    const assetArray: ProcessedAsset[] = Array.isArray(assets)
      ? assets
      : Object.values(assets);

    if (!assetArray || assetArray.length === 0) {
      dispatch({ type: "NO_DATA" });
      return;
    }

    const derived = deriveState(assetArray);
    dispatch({ type: "UPDATE", payload: derived });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(assets)]);

  return state;
}
