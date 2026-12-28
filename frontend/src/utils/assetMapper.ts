import type { ProcessedAsset } from "../types/firebase";
import type { Asset } from "../types";

// Helper function to determine displayStatus from alerts
// function getDisplayStatusFromAlerts(
//   alerts?: {
//     type: string;
//     severity: "HIGH" | "MEDIUM" | "LOW";
//     message: string;
//   }[],
// ): "critical" | "warning" | "normal" {
//   if (!alerts || alerts.length === 0) return "normal";

//   if (alerts.some((a) => a.severity === "HIGH")) return "critical";
//   if (alerts.some((a) => a.severity === "MEDIUM")) return "warning";
//   return "normal";
// }

// export function mapProcessedToDashboardAsset(asset: ProcessedAsset): Asset {
//   const { voltage = 0, current = 0, temperature = 0 } = asset.telemetry;

//   // Determine status from alerts array
//   let displayStatus = getDisplayStatusFromAlerts(asset.alerts);

//   // Fallback thresholds if no alerts
//   if (!displayStatus) {
//     const isCritical = voltage > 12 || current > 100 || temperature > 80;
//     const isWarning =
//       !isCritical && (voltage > 11.5 || current > 80 || temperature > 60);

//     if (isCritical) displayStatus = "critical";
//     else if (isWarning) displayStatus = "warning";
//     else displayStatus = "normal";
//   }

//   return {
//     id: asset.id,
//     name: `Transformer ${asset.sensor_id}`,
//     lineId: `LINE-${asset.sensor_id}`,
//     origin: "Unknown",
//     county: "Unknown",
//     branch: "Unknown",

//     voltage,
//     current,
//     temperature,
//     powerFactor: asset.telemetry.power_factor ?? 1,
//     fluctuation: asset.telemetry.voltage_fluctuation ?? 0,

//     length: "N/A",
//     voltageRating: "11kV",
//     powerConsumption: 0,
//     reactivePower: 0,
//     lastSync: new Date().toISOString(),
//     displayStatus,
//   };
// }

function mapPredictionStatus(
  predictionStatus?: string,
): "critical" | "warning" | "normal" {
  switch (predictionStatus) {
    case "CRITICAL_FAULT":
      return "critical";

    case "FAULT":
      return "warning";

    case "WARNING":
      return "warning";

    case "NORMAL":
      return "normal";

    default:
      return "normal";
  }
}

export function mapProcessedToDashboardAsset(asset: ProcessedAsset): Asset {
  // const { voltage = 0, current = 0, temperature = 0 } = asset.telemetry;
  const tel = (asset.telemetry ?? {}) as unknown as Record<string, number>;
  const voltage = tel["Voltage (V)"] ?? 0;
  const current = tel["Current (A)"] ?? 0;
  const temperature = tel["Temperature (°C)"] ?? 0;

  // ✅ USE BACKEND RF STATUS
  const displayStatus = mapPredictionStatus(asset.prediction?.status);

  console.log("Mapped Asset:", {
    id: asset.id,
    prediction: asset.prediction?.status,
    displayStatus,
  });

  return {
    id: asset.id,

    name: `Transformer ${asset.sensor_id}`,

    lineId: `LINE-${asset.sensor_id}`,

    origin: "Unknown",
    county: "Unknown",
    branch: "Unknown",
    length: "N/A",
    voltageRating: "11kV",

    voltage,
    current,
    temperature,
    powerFactor: tel["Power Factor"] ?? 1,
    fluctuation: tel["Voltage Fluctuation (%)"] ?? 0,
    powerConsumption: tel["Power Consumption (kW)"] ?? 0,
    reactivePower: tel["Reactive Power (kVAR)"] ?? 0,

    lastSync: new Date().toISOString(),

    displayStatus,
    probability: asset.prediction?.probability ?? 0,
    future_prediction: asset.future_prediction,
  };
}
