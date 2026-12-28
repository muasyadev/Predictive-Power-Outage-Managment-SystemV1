/**
 * TypeScript Type Definitions
 * Centralized type definitions for the KPLC Dashboard
 */

import type { ProcessedAsset } from "./firebase";

// ============================================
// ASSET TYPES
// ============================================

export interface Asset {
  id: string;
  name: string;
  lineId: string;
  origin: string;
  county: string;
  branch: string;
  voltageRating: string;
  length: string;
  voltage: number;
  current: number;
  temperature: number;
  powerFactor: number;
  fluctuation: number;
  powerConsumption: number;
  reactivePower: number;
  lastSync: string;
  displayStatus: "normal" | "warning" | "critical";
  probability?: number;
  future_prediction?: {
    probability: number | null;
    status: string;
  };
}

export type AssetStatus = "normal" | "warning" | "danger";

export interface AssetWithStatus extends Asset {
  status: AssetStatus;
  probability: number;
}

// ============================================
// STATISTICS TYPES
// ============================================

export interface Stats {
  total: number;
  normal: number;
  warning: number;
  critical: number;
}

export interface GridMetrics {
  systemLoad: number;
  avgVoltage: number;
  avgPowerFactor: number;
  avgTemperature: number;
  voltageViolations: number;
  overloadEvents: number;
  poorPF: number;
  voltageStability: number;
}

// ============================================
// LSTM PREDICTION TYPES
// ============================================

export type LSTMFutureStatus =
  | "HIGH_RISK"
  | "MEDIUM_RISK"
  | "LOW_RISK"
  | "WAITING_SEQUENCE"
  | "UNAVAILABLE"
  | "ERROR"
  | "PENDING";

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
  trend: "improving" | "stable" | "degrading";
  futureStatus: LSTMFutureStatus;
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
  trend: "improving" | "stable" | "degrading";
}

// ============================================
// ALERT TYPES
// ============================================

export type AlertType = "critical" | "warning" | "normal";

export interface Alert {
  id: string;
  assetId: string;
  type: AlertType;
  severity: "HIGH" | "MEDIUM" | "LOW";
  message: string;
  timestamp: string;
  acknowledged: boolean;
}

export interface AssetIssue {
  type: "VOLTAGE" | "CURRENT" | "TEMPERATURE" | "POWER_FACTOR" | "FLUCTUATION";
  message: string;
  severity: "critical" | "warning";
  value: number;
  threshold: number;
}

// ============================================
// TELEMETRY TYPES
// ============================================

export interface TelemetryReading {
  timestamp: string;
  voltage: number;
  current: number;
  temperature: number;
  powerFactor: number;
  fluctuation: number;
  powerConsumption: number;
  reactivePower: number;
}

export interface TelemetryHistory {
  assetId: string;
  readings: TelemetryReading[];
}

// ============================================
// FIREBASE TYPES
// ============================================

export interface FirebaseAssetData {
  sensor_id: string;
  telemetry: {
    voltage: number;
    current: number;
    temperature: number;
    humidity: number;
    voltage_fluctuation: number;
    power_consumption: number;
    reactive_power: number;
    power_factor: number;
  };
  prediction: {
    fault_detected: number;
    probability: number;
    status: string;
    confidence: string;
    threshold_used: number;
  };
  metadata: {
    last_updated: string;
    timestamp: number;
    model_version: string;
  };
  alerts?: Array<{
    type: string;
    severity: string;
    message: string;
  }>;
}

// ============================================
// CHART/GRAPH TYPES
// ============================================

export interface ScatterDataPoint {
  current: number;
  voltage: number;
  name: string;
  status: AssetStatus;
  id: string;
}

export interface TimeSeriesDataPoint {
  timestamp: string;
  value: number;
  assetId: string;
}

// ============================================
// API RESPONSE TYPES
// ============================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}

export interface LSTMPredictionResponse {
  predictions: LSTMPredictions;
  assetPredictions: AssetPrediction[];
  trends: TrendAnalysis;
  confidence: number;
  modelVersion: string;
}

// ============================================
// COMPONENT PROP TYPES
// ============================================

export interface AlertsOverviewProps {
  stats: Stats;
  onAlertClick: (type: AlertType) => void;
}

export interface ElectricalAssetIntelligenceProps {
  assets: ProcessedAsset[] | Record<string, ProcessedAsset>; // ← match component
}

export interface GridHealthAnalyticsProps {
  assets: Record<string, Asset>;
  stats: Stats;
}

export interface DashboardHeaderProps {
  currentTime: Date;
}

// ============================================
// UTILITY TYPES
// ============================================

export type LoadingState = "idle" | "loading" | "success" | "error";

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

// ============================================
// GIS/MAP TYPES
// ============================================

export interface GeoLocation {
  latitude: number;
  longitude: number;
}

export interface MapMarker extends GeoLocation {
  assetId: string;
  name: string;
  status: AssetStatus;
  popup?: string;
}

export interface GISFeature {
  type: "Feature";
  properties: {
    FID: number;
    name: string;
    assetId: string;
  };
  geometry: {
    type: "LineString" | "Point";
    coordinates: number[][];
  };
}

// ============================================
// MAINTENANCE TYPES
// ============================================

export interface MaintenanceSchedule {
  assetId: string;
  scheduledDate: string;
  priority: "urgent" | "high" | "medium" | "low";
  type: "preventive" | "corrective" | "predictive";
  status: "scheduled" | "in-progress" | "completed" | "cancelled";
  assignedTeam?: string;
  notes?: string;
}

export interface MaintenanceHistory {
  assetId: string;
  date: string;
  type: string;
  description: string;
  technician: string;
  outcome: "resolved" | "partial" | "failed";
}
