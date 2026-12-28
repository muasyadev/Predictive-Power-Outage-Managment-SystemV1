// // ============================================
// // RAW FIREBASE STRUCTURE
// // ============================================

// export type LSTMFutureStatus =
//   | "HIGH_RISK"
//   | "MEDIUM_RISK"
//   | "LOW_RISK"
//   | "WAITING_SEQUENCE"
//   | "UNAVAILABLE"
//   | "ERROR"
//   | "PENDING";

// export interface FirebaseAsset {
//   sensor_id: string | number;

//   telemetry: {
//     voltage?: number;
//     current?: number;
//     temperature?: number;
//     humidity?: number;
//     voltage_fluctuation?: number;
//     power_consumption?: number;
//     reactive_power?: number;
//     power_factor?: number;
//   };

//   prediction: {
//     fault_detected: 0 | 1;
//     probability: number;
//     status: "CRITICAL_FAULT" | "FAULT" | "WARNING" | "NORMAL";
//     confidence: "HIGH" | "MEDIUM" | "LOW" | "SAFE";
//     threshold_used: number;
//   };

//   future_prediction?: {
//     probability: number | null;
//     status: LSTMFutureStatus;
//   };

//   metadata: {
//     last_updated: string;
//     timestamp: number;
//     model_version: string;
//   };

//   alerts?: Array<{
//     type: string;
//     severity: "HIGH" | "MEDIUM" | "LOW";
//     message: string;
//   }>;
// }

// // ============================================
// // PROCESSED TYPES
// // ============================================

// export type AssetStatus = "normal" | "warning" | "critical";

// export interface ProcessedAsset extends FirebaseAsset {
//   id: string;
//   displayStatus: AssetStatus;
//   lastSyncTime: string;
// }

// export interface Stats {
//   total: number;
//   normal: number;
//   warning: number;
//   critical: number;
// }

// ============================================
// RAW FIREBASE STRUCTURE  (matches simulator v3.1)
// ============================================

export type LSTMFutureStatus =
  | "HIGH_RISK"
  | "MEDIUM_RISK"
  | "LOW_RISK"
  | "WAITING_SEQUENCE"
  | "UNAVAILABLE"
  | "ERROR"
  | "PENDING";

export type RFStatus =
  | "CRITICAL_FAULT"
  | "FAULT"
  | "WARNING"
  | "NORMAL"
  | "ERROR";

export interface FirebaseAsset {
  sensor_id: string | number;

  telemetry: {
    voltage?: number;
    current?: number;
    temperature?: number;
    humidity?: number;
    voltage_fluctuation?: number;
    power_consumption?: number;
    reactive_power?: number;
    power_factor?: number;
  };

  prediction: {
    fault_detected: 0 | 1;
    probability: number;
    /**
     * Use RFStatus here — must match the simulator's VALID_RF_STATUSES set.
     * Using `string` instead would let mapStatus fall through to "normal".
     */
    status: RFStatus;
    threshold_used: number;
  };

  /**
   * Always present in v3.1+ payloads.
   * probability is null during WAITING_SEQUENCE warmup (first 60 updates).
   */
  future_prediction?: {
    probability: number | null;
    status: LSTMFutureStatus;
  };

  metadata: {
    last_updated?: string;
    updated_at?: string;
    timestamp: number;
    model_version: string;
  };

  alerts?: Array<{
    type: string;
    severity: "HIGH" | "MEDIUM" | "LOW";
    message: string;
  }>;
}

// ============================================
// PROCESSED TYPES
// ============================================

export type AssetStatus = "normal" | "warning" | "critical";

export interface ProcessedAsset extends FirebaseAsset {
  id: string;
  displayStatus: AssetStatus;
  lastSyncTime: string;
}

export interface Stats {
  total: number;
  normal: number;
  warning: number;
  critical: number;
}
