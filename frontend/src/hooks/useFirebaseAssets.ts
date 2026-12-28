import { useState, useEffect } from "react";
import { mapProcessedToDashboardAsset } from "../utils/assetMapper";
import type { Asset, Stats } from "../types";
import type { ProcessedAsset } from "../types/firebase";
import { subscribeToAssets } from "../firebase/AssetApi";

export function useFirebaseAssets() {
  const [assets, setAssets] = useState<Record<string, Asset>>({});
  const [processedAssets, setProcessedAssets] = useState<ProcessedAsset[]>([]);
  const [stats, setStats] = useState<Stats>({
    total: 0,
    normal: 0,
    warning: 0,
    critical: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = subscribeToAssets((incoming) => {
      if (!incoming || incoming.length === 0) {
        setLoading(false);
        return;
      }

      setProcessedAssets(incoming);

      const mapped: Record<string, Asset> = {};
      incoming.forEach((asset) => {
        const dashboardAsset = mapProcessedToDashboardAsset(asset);
        mapped[dashboardAsset.id] = dashboardAsset;
      });
      setAssets(mapped);

      setStats({
        total: incoming.length,
        normal: incoming.filter((a) => a.displayStatus === "normal").length,
        warning: incoming.filter((a) => a.displayStatus === "warning").length,
        critical: incoming.filter((a) => a.displayStatus === "critical").length,
      });

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return { assets, processedAssets, stats, loading };
}
