// import type {
//   FirebaseAsset,
//   ProcessedAsset,
//   AssetStatus,
//   Stats,
//   RFStatus,
// } from "../types/firebase";

// // ============================================
// // TYPE GUARD
// // ============================================

// export function isValidAsset(asset: unknown): asset is FirebaseAsset {
//   if (typeof asset !== "object" || asset === null) return false;

//   const a = asset as Record<string, unknown>;

//   if (!("telemetry" in a) || !("prediction" in a) || !("metadata" in a)) {
//     return false;
//   }

//   const pred = a.prediction as Record<string, unknown> | null;
//   if (!pred || typeof pred.probability !== "number") {
//     return false;
//   }

//   return true;
// }

// // ============================================
// // STATUS MAPPING
// // ============================================

// const RF_STATUS_MAP: Record<RFStatus, AssetStatus> = {
//   CRITICAL_FAULT: "critical",
//   FAULT: "warning", // FAULT = orange warning tier, not full critical
//   WARNING: "warning",
//   NORMAL: "normal",
//   ERROR: "normal", // errors fall back to normal visually
// };

// export function mapStatus(status: string): AssetStatus {
//   const mapped = RF_STATUS_MAP[status as RFStatus];

//   if (mapped === undefined) {
//     console.warn(
//       `[assetUtils] Unknown RF status received from Firebase: "${status}". ` +
//         `Defaulting to "normal". Check VALID_RF_STATUSES in simulator_engine.py.`,
//     );
//     return "normal";
//   }

//   return mapped;
// }

// // ============================================
// // PROCESS FIREBASE → UI MODEL
// // ============================================

// export function processAsset(id: string, asset: FirebaseAsset): ProcessedAsset {
//   const timestamp =
//     asset.metadata.updated_at ??
//     (asset.metadata.timestamp
//       ? new Date(asset.metadata.timestamp * 1000).toISOString()
//       : new Date().toISOString());

//   return {
//     ...asset,
//     id,
//     displayStatus: mapStatus(asset.prediction.status),
//     lastSyncTime: new Date(timestamp).toLocaleTimeString(),
//   };
// }

// // ============================================
// // DASHBOARD STATS
// // ============================================

// export function calculateStats(assets: ProcessedAsset[]): Stats {
//   return assets.reduce(
//     (acc, asset) => {
//       acc.total++;
//       acc[asset.displayStatus]++;
//       return acc;
//     },
//     { total: 0, normal: 0, warning: 0, critical: 0 } as Stats,
//   );
// }

// // ============================================
// // DEBUG HELPER  (remove before production)
// // ============================================

// /**
//  * Call this once after subscribeToAssets fires to verify status mapping.
//  * Logs a breakdown of raw Firebase statuses vs mapped display statuses.
//  */
// export function debugStatusDistribution(assets: ProcessedAsset[]): void {
//   const raw: Record<string, number> = {};
//   const mapped: Record<string, number> = {};

//   for (const a of assets) {
//     const r = a.prediction?.status ?? "undefined";
//     raw[r] = (raw[r] ?? 0) + 1;
//     mapped[a.displayStatus] = (mapped[a.displayStatus] ?? 0) + 1;
//   }

//   console.group("[P-OMS] Asset status distribution");
//   console.table(raw);
//   console.table(mapped);
//   console.groupEnd();
// }

import type {
  FirebaseAsset,
  ProcessedAsset,
  AssetStatus,
  Stats,
  RFStatus,
} from "../types/firebase";

// ============================================
// TYPE GUARD
// ============================================

export function isValidAsset(asset: unknown): asset is FirebaseAsset {
  if (typeof asset !== "object" || asset === null) return false;
  const a = asset as Record<string, unknown>;
  if (!("telemetry" in a) || !("prediction" in a)) return false;
  const pred = a.prediction as Record<string, unknown> | null;
  if (!pred || typeof pred.probability !== "number") return false;
  return true;
}

// ============================================
// STATUS MAPPING
// ============================================

const RF_STATUS_MAP: Record<RFStatus, AssetStatus> = {
  CRITICAL_FAULT: "critical",
  FAULT: "warning",
  WARNING: "warning",
  NORMAL: "normal",
  ERROR: "normal",
};

export function mapStatus(status: string): AssetStatus {
  const mapped = RF_STATUS_MAP[status as RFStatus];
  if (mapped === undefined) {
    console.warn(
      `[assetUtils] Unknown RF status: "${status}" — defaulting to normal`,
    );
    return "normal";
  }
  return mapped;
}

// ============================================
// PROCESS FIREBASE → UI MODEL
// ============================================

export function processAsset(id: string, asset: FirebaseAsset): ProcessedAsset {
  // Simulator v4.1 writes metadata.updated_at (ISO string)
  // Fallback chain: updated_at → last_updated → timestamp (epoch ms) → now
  const raw =
    asset.metadata?.updated_at ?? asset.metadata?.last_updated ?? null;

  const lastSyncTime = raw
    ? new Date(raw).toLocaleTimeString()
    : asset.metadata?.timestamp
      ? new Date(asset.metadata.timestamp * 1000).toLocaleTimeString()
      : new Date().toLocaleTimeString();

  return {
    ...asset,
    id,
    displayStatus: mapStatus(asset.prediction.status),
    lastSyncTime,
  };
}

// ============================================
// DASHBOARD STATS
// ============================================

export function calculateStats(assets: ProcessedAsset[]): Stats {
  return assets.reduce(
    (acc, asset) => {
      acc.total++;
      acc[asset.displayStatus]++;
      return acc;
    },
    { total: 0, normal: 0, warning: 0, critical: 0 } as Stats,
  );
}

// ============================================
// DEBUG HELPER
// ============================================

export function debugStatusDistribution(assets: ProcessedAsset[]): void {
  const raw: Record<string, number> = {};
  const mapped: Record<string, number> = {};
  for (const a of assets) {
    const r = a.prediction?.status ?? "undefined";
    raw[r] = (raw[r] ?? 0) + 1;
    mapped[a.displayStatus] = (mapped[a.displayStatus] ?? 0) + 1;
  }
  console.group("[P-OMS] Asset status distribution");
  console.table(raw);
  console.table(mapped);
  console.groupEnd();
}
