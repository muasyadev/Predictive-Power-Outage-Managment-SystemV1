import { useEffect, useRef, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Layers,
  Wifi,
  RefreshCw,
  X,
  AlertTriangle,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useFirebaseAssets } from "../hooks/useFirebaseAssets";
import type { Asset } from "../types";

// ── Leaflet icon fix ──────────────────────────────────────────────────────────
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)
  ._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

// ── Coverage bounds: Nairobi North + Kiambu ──────────────────────────────────
const SW: L.LatLngTuple = [-1.272093, 36.740505];
const NE: L.LatLngTuple = [-1.0, 37.254143];
const BOUNDS = L.latLngBounds(SW, NE);
const CENTER: L.LatLngTuple = [-1.225, 36.997324];
const COVERED_COUNTIES = ["Nairobi North", "Kiambu"];

// ── Colors ────────────────────────────────────────────────────────────────────
const STATUS_COLOR: Record<string, string> = {
  critical: "#ef4444",
  warning: "#f59e0b",
  normal: "#10b981",
};
const LINE_COLOR: Record<string, string> = {
  critical: "#ef4444",
  warning: "#f59e0b",
  normal: "#34d399",
  unknown: "#475569",
};
const LINE_WEIGHT: Record<string, number> = {
  critical: 4,
  warning: 3.5,
  normal: 2.5,
  unknown: 1.2,
};

// ── Marker icon ───────────────────────────────────────────────────────────────
function makeCircleIcon(color: string, pulse = false, highlight = false) {
  const size = highlight ? 20 : pulse ? 16 : 12;
  const ring = highlight
    ? `box-shadow:0 0 0 3px white,0 0 0 6px ${color};`
    : "";
  const anim = pulse ? "animation:poms-pulse 1.3s infinite;" : "";
  const html = `
    <div style="width:${size}px;height:${size}px;border-radius:50%;
      background:${color};border:2.5px solid white;
      box-shadow:0 0 8px ${color}cc;${ring}${anim}
    "></div>
    <style>
      @keyframes poms-pulse{
        0%,100%{transform:scale(1);opacity:1}
        50%{transform:scale(1.7);opacity:.45}
      }
    </style>`;
  return L.divIcon({
    html,
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface Centroid {
  [fid: string]: [number, number];
}
interface GeoLine {
  type: "Feature";
  properties: {
    FID: number;
    county: string;
    branch: string;
    origin: string;
    feeder: string;
    voltage: string;
    length_m: number;
  };
  geometry: { type: "LineString"; coordinates: [number, number][] };
}
type FilterType = "all" | "critical" | "warning" | "normal";

// ── Component ─────────────────────────────────────────────────────────────────
export default function MapPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const focusAssetId = searchParams.get("asset");

  const mapRef = useRef<L.Map | null>(null);
  const mapDivRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const linesRef = useRef<L.GeoJSON | null>(null);

  const { assets, loading } = useFirebaseAssets();
  const [centroids, setCentroids] = useState<Centroid>({});
  const [geoLines, setGeoLines] = useState<GeoLine[]>([]);
  const [dataReady, setDataReady] = useState(false);
  const [showLines, setShowLines] = useState(true);
  const [filter, setFilter] = useState<FilterType>("all");
  const [panelOpen, setPanelOpen] = useState(false);

  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(
    focusAssetId ?? null,
  );
  const selectedAsset = selectedAssetId
    ? ((assets as Record<string, Asset>)[selectedAssetId] ?? null)
    : null;

  // ── 1. Load static files ───────────────────────────────────────────────────
  useEffect(() => {
    Promise.all([
      fetch("/asset-centroids.json").then((r) => r.json()),
      fetch("/transmission-lines.geojson").then((r) => r.json()),
    ]).then(([cents, geojson]) => {
      const filtered = (geojson.features as GeoLine[]).filter((f) =>
        COVERED_COUNTIES.includes(f.properties.county),
      );
      setCentroids(cents);
      setGeoLines(filtered);
      setDataReady(true);
    });
  }, []);

  // ── 2. Init map (runs once) ────────────────────────────────────────────────
  useEffect(() => {
    if (!mapDivRef.current || mapRef.current) return;

    const map = L.map(mapDivRef.current, {
      center: CENTER,
      zoom: 11,
      zoomControl: true,
      // Lock pan to coverage area only
      maxBounds: BOUNDS.pad(0.02),
      maxBoundsViscosity: 1.0,
      minZoom: 10,
      maxZoom: 18,
      // Allow mouse drag navigation
      dragging: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true,
    });

    mapRef.current = map;

    // ── Tile layers ───────────────────────────────────────────────────────────
    // Layer 1: base map (roads, terrain) - no labels
    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png",
      {
        attribution: "© OpenStreetMap © CARTO",
        subdomains: "abcd",
        maxZoom: 19,
      },
    ).addTo(map);

    // Layer 2: labels only (town names, road names) - on top
    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png",
      { attribution: "", subdomains: "abcd", maxZoom: 19 },
    ).addTo(map);

    // ── Mask: dark overlay outside coverage, rendered BELOW lines/markers ────
    // We use a custom pane with low z-index so lines/markers always sit on top
    map.createPane("maskPane");
    map.getPane("maskPane")!.style.zIndex = "300"; // below overlayPane (400)
    map.getPane("maskPane")!.style.pointerEvents = "none";

    // Outer world box with coverage square punched out as a hole
    const maskCoords: [number, number][][] = [
      // Outer ring: world bbox
      [
        [-180, -90],
        [180, -90],
        [180, 90],
        [-180, 90],
        [-180, -90],
      ],
      // Inner ring (hole): our coverage square — winding reversed
      [
        [SW[1], SW[0]], // [lng, lat] — bottom-left
        [NE[1], SW[0]], // bottom-right
        [NE[1], NE[0]], // top-right
        [SW[1], NE[0]], // top-left
        [SW[1], SW[0]], // close
      ],
    ];

    L.geoJSON(
      {
        type: "Feature",
        properties: {},
        geometry: { type: "Polygon", coordinates: maskCoords },
      } as unknown as GeoJSON.GeoJsonObject,
      {
        pane: "maskPane",
        style: {
          fillColor: "#0f172a",
          fillOpacity: 0.88,
          color: "transparent",
          weight: 0,
        },
      },
    ).addTo(map);

    // Fit to coverage bounds
    map.fitBounds(BOUNDS);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // ── 3. Render transmission lines ───────────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !dataReady || geoLines.length === 0) return;
    linesRef.current?.remove();
    linesRef.current = null;
    if (!showLines) return;

    const assetMap = assets as Record<string, Asset>;

    linesRef.current = L.geoJSON(
      {
        type: "FeatureCollection",
        features: geoLines,
      } as unknown as GeoJSON.FeatureCollection,
      {
        style: (feature) => {
          if (!feature)
            return { color: LINE_COLOR.unknown, weight: 1, opacity: 0.3 };
          const fid = String(feature.properties.FID);
          const asset = assetMap[fid];
          const status = asset?.displayStatus ?? "unknown";
          const dimmed = filter !== "all" && status !== filter;
          return {
            color: LINE_COLOR[status],
            weight: dimmed ? 0.8 : LINE_WEIGHT[status],
            opacity: dimmed ? 0.1 : asset ? 0.95 : 0.35,
          };
        },
        onEachFeature: (feature, layer) => {
          const fid = String(feature.properties.FID);
          const asset = assetMap[fid];
          const p = feature.properties;
          const coords = (feature.geometry as GeoJSON.LineString).coordinates;
          const mid = coords[Math.floor(coords.length / 2)];

          layer.bindTooltip(
            `<div style="font-size:11px;line-height:1.7;min-width:210px;font-family:sans-serif">
              <b style="font-size:12px">${p.feeder}</b><br/>
              <span style="color:#64748b">${p.county} · ${p.branch}</span><br/>
              <span style="color:#475569;font-family:monospace">
                FID ${p.FID} · ${p.voltage}
              </span><br/>
              <span style="color:#0ea5e9;font-family:monospace">
                📍 ${mid[1].toFixed(6)}°N, ${mid[0].toFixed(6)}°E
              </span>
              ${
                asset
                  ? `<br/><b style="color:${STATUS_COLOR[asset.displayStatus]}">
                    ⬤ ${asset.displayStatus.toUpperCase()}
                    · ${((asset.probability ?? 0) * 100).toFixed(1)}% risk
                   </b>`
                  : `<br/><span style="color:#64748b">No asset data</span>`
              }
            </div>`,
            { sticky: true },
          );

          if (asset) {
            layer.on("click", () => {
              setSelectedAssetId(fid);
              setPanelOpen(false);
            });
          }
        },
      },
    ).addTo(mapRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geoLines, assets, showLines, dataReady, filter]);

  // ── 4. Render asset markers ────────────────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !dataReady) return;
    Object.values(markersRef.current).forEach((m) => m.remove());
    markersRef.current = {};

    const assetMap = assets as Record<string, Asset>;

    Object.entries(assetMap).forEach(([id, asset]) => {
      const pos = centroids[id];
      if (!pos) return;
      if (filter !== "all" && asset.displayStatus !== filter) return;

      const color = STATUS_COLOR[asset.displayStatus] ?? "#94a3b8";
      const pulse = asset.displayStatus === "critical";
      const highlight = id === selectedAssetId;

      const marker = L.marker([pos[0], pos[1]], {
        icon: makeCircleIcon(color, pulse, highlight),
        zIndexOffset: pulse ? 2000 : highlight ? 1000 : 0,
      })
        .addTo(mapRef.current!)
        .bindTooltip(
          `<div style="font-size:11px;line-height:1.7;min-width:190px;font-family:sans-serif">
            <b>${asset.name}</b><br/>
            <span style="color:#475569;font-family:monospace">ID: ${id}</span><br/>
            <span style="color:#0ea5e9;font-family:monospace">
              📍 ${pos[0].toFixed(6)}°N, ${pos[1].toFixed(6)}°E
            </span><br/>
            <b style="color:${color}">⬤ ${asset.displayStatus.toUpperCase()}</b>
            · ${((asset.probability ?? 0) * 100).toFixed(1)}% risk
          </div>`,
          { direction: "top", offset: [0, -10] },
        )
        .on("click", () => {
          setSelectedAssetId(id);
          setPanelOpen(false);
        });

      markersRef.current[id] = marker;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assets, centroids, dataReady, filter, selectedAssetId]);

  // ── 5. Fly to focused asset ────────────────────────────────────────────────
  useEffect(() => {
    if (!focusAssetId || !mapRef.current || !dataReady) return;
    const pos = centroids[focusAssetId];
    if (!pos) return;
    mapRef.current.flyTo([pos[0], pos[1]], 15, { duration: 1.5 });
  }, [focusAssetId, centroids, dataReady]);

  // ── Derived counts ─────────────────────────────────────────────────────────
  const assetArray = Object.values(assets as Record<string, Asset>);
  const counts = {
    critical: assetArray.filter((a) => a.displayStatus === "critical").length,
    warning: assetArray.filter((a) => a.displayStatus === "warning").length,
    normal: assetArray.filter((a) => a.displayStatus === "normal").length,
  };
  const filteredList =
    filter === "all"
      ? assetArray
      : assetArray.filter((a) => a.displayStatus === filter);

  const handlePillClick = (type: FilterType) => {
    const toggling = filter === type;
    setFilter(toggling ? "all" : type);
    setPanelOpen(!toggling || !panelOpen);
    setSelectedAssetId(null);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      {/* Top Bar */}
      <div className="h-14 bg-slate-800 border-b border-slate-700 flex items-center px-4 gap-4 shrink-0 z-[2000]">
        <button
          onClick={() => navigate("/dashboard")}
          className="flex items-center gap-2 text-slate-300 hover:text-white font-semibold text-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Dashboard
        </button>

        <div className="w-px h-6 bg-slate-600" />

        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-emerald-600 rounded">
            <Layers className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="text-white font-black text-sm uppercase tracking-wide">
            P-OMS GIS — Nairobi North &amp; Kiambu
          </span>
        </div>

        <div className="ml-auto flex items-center gap-3">
          {/* Clickable status pills */}
          {(["critical", "warning", "normal"] as const).map((type) => {
            const Icon = {
              critical: AlertTriangle,
              warning: AlertCircle,
              normal: CheckCircle,
            }[type];
            const baseClass = {
              critical: "bg-red-600 text-white hover:bg-red-500",
              warning: "bg-amber-500 text-white hover:bg-amber-400",
              normal: "bg-emerald-600 text-white hover:bg-emerald-500",
            }[type];
            const activeClass = {
              critical: "bg-red-400 text-white ring-2 ring-red-200",
              warning: "bg-amber-300 text-slate-900 ring-2 ring-amber-100",
              normal: "bg-emerald-400 text-slate-900 ring-2 ring-emerald-200",
            }[type];
            return (
              <button
                key={type}
                onClick={() => handlePillClick(type)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all hover:scale-105
                  ${filter === type ? activeClass : baseClass}`}
              >
                <Icon className="w-3 h-3" />
                {counts[type]} {type.charAt(0).toUpperCase() + type.slice(1)}
              </button>
            );
          })}

          <div className="w-px h-5 bg-slate-600" />

          <button
            onClick={() => setShowLines((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold transition-colors
              ${showLines ? "bg-blue-600 text-white" : "bg-slate-700 text-slate-300"}`}
          >
            <Layers className="w-3.5 h-3.5" /> Lines
          </button>

          {loading ? (
            <div className="flex items-center gap-1.5 text-slate-400 text-xs font-bold">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Syncing
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold">
              <Wifi className="w-3.5 h-3.5" /> Live
            </div>
          )}
        </div>
      </div>

      {/* Map + Side Panels */}
      <div className="flex-1 relative flex overflow-hidden">
        {/* Leaflet map container */}
        <div
          ref={mapDivRef}
          className="flex-1 z-0"
          style={{ cursor: "grab" }}
        />

        {/* Legend */}
        <div className="absolute bottom-5 left-4 z-[1000] bg-slate-800/90 backdrop-blur rounded-xl p-3 border border-slate-600 text-xs pointer-events-none">
          <div className="text-slate-400 font-black uppercase text-[10px] mb-2">
            Legend
          </div>
          <div className="space-y-1.5">
            {[
              { color: "#ef4444", label: "Critical" },
              { color: "#f59e0b", label: "Warning" },
              { color: "#34d399", label: "Normal" },
              { color: "#475569", label: "No data" },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-2">
                <div
                  style={{
                    background: color,
                    width: 18,
                    height: 3,
                    borderRadius: 2,
                  }}
                />
                <span className="text-slate-300 font-semibold">{label}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-700 text-[10px] text-slate-500">
            Hover line/marker for coords
          </div>
        </div>

        {/* Asset List Panel */}
        {panelOpen && (
          <div className="w-72 bg-slate-800 border-l border-slate-700 flex flex-col z-[1000]">
            <div className="p-4 border-b border-slate-700 flex items-center justify-between">
              <div>
                <div className="text-white font-black text-sm capitalize">
                  {filter === "all" ? "All" : filter} Assets
                </div>
                <div className="text-slate-400 text-xs">
                  {filteredList.length} found
                </div>
              </div>
              <button
                onClick={() => setPanelOpen(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              {filteredList.length === 0 ? (
                <div className="p-6 text-slate-500 text-sm text-center">
                  No assets
                </div>
              ) : (
                [...filteredList]
                  .sort((a, b) => (b.probability ?? 0) - (a.probability ?? 0))
                  .map((asset) => {
                    const pos = centroids[asset.id];
                    return (
                      <button
                        key={asset.id}
                        onClick={() => {
                          setSelectedAssetId(asset.id);
                          setPanelOpen(false);
                          if (pos && mapRef.current)
                            mapRef.current.flyTo([pos[0], pos[1]], 15, {
                              duration: 1,
                            });
                        }}
                        className="w-full text-left px-4 py-3 border-b border-slate-700/60 hover:bg-slate-700 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-white font-bold text-xs">
                            {asset.name}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400">
                            {((asset.probability ?? 0) * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div className="text-slate-500 text-[10px] font-mono mt-0.5">
                          ID: {asset.id}
                        </div>
                        {pos && (
                          <div className="text-slate-600 text-[10px] font-mono">
                            {pos[0].toFixed(5)}°N, {pos[1].toFixed(5)}°E
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <div
                            className="w-2 h-2 rounded-full"
                            style={{
                              background:
                                STATUS_COLOR[asset.displayStatus] ?? "#94a3b8",
                            }}
                          />
                          <span
                            className="text-[10px] font-black uppercase"
                            style={{ color: STATUS_COLOR[asset.displayStatus] }}
                          >
                            {asset.displayStatus}
                          </span>
                        </div>
                      </button>
                    );
                  })
              )}
            </div>
          </div>
        )}

        {/* Asset Detail Panel */}
        {selectedAsset && !panelOpen && (
          <div className="w-80 bg-slate-800 border-l border-slate-700 overflow-y-auto z-[1000] flex flex-col">
            <div className="p-4 border-b border-slate-700 flex items-start justify-between">
              <div>
                <div className="text-white font-black text-sm">
                  {selectedAsset.name}
                </div>
                <div className="text-slate-400 text-xs font-mono mt-0.5">
                  ID: {selectedAsset.id}
                </div>
                {centroids[selectedAsset.id] && (
                  <div className="text-slate-500 text-[10px] font-mono mt-0.5">
                    📍 {centroids[selectedAsset.id][0].toFixed(6)}°N,{" "}
                    {centroids[selectedAsset.id][1].toFixed(6)}°E
                  </div>
                )}
              </div>
              <button
                onClick={() => setSelectedAssetId(null)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-3 border-b border-slate-700">
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-black uppercase ${
                  selectedAsset.displayStatus === "critical"
                    ? "bg-red-600 text-white"
                    : selectedAsset.displayStatus === "warning"
                      ? "bg-amber-500 text-white"
                      : "bg-emerald-600 text-white"
                }`}
              >
                {selectedAsset.displayStatus}
              </span>
            </div>

            <div className="p-4 grid grid-cols-2 gap-3">
              {[
                {
                  label: "Voltage",
                  value: `${selectedAsset.voltage?.toFixed(1) ?? "—"}V`,
                },
                {
                  label: "Current",
                  value: `${selectedAsset.current?.toFixed(1) ?? "—"}A`,
                },
                {
                  label: "Temperature",
                  value: `${selectedAsset.temperature?.toFixed(1) ?? "—"}°C`,
                },
                {
                  label: "Power Factor",
                  value: selectedAsset.powerFactor?.toFixed(3) ?? "—",
                },
                {
                  label: "Power",
                  value: `${selectedAsset.powerConsumption?.toFixed(2) ?? "—"} kW`,
                },
                {
                  label: "Reactive",
                  value: `${selectedAsset.reactivePower?.toFixed(2) ?? "—"} kVAR`,
                },
              ].map(({ label, value }) => (
                <div key={label} className="bg-slate-700 rounded-lg p-3">
                  <div className="text-slate-400 text-[10px] font-bold uppercase">
                    {label}
                  </div>
                  <div className="text-white font-black text-sm mt-0.5">
                    {value}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-4 pb-3 border-t border-slate-700 pt-3">
              <div className="text-slate-400 text-[10px] font-black uppercase mb-2">
                RF Fault Probability
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 bg-slate-600 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      (selectedAsset.probability ?? 0) > 0.7
                        ? "bg-red-500"
                        : (selectedAsset.probability ?? 0) > 0.4
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                    }`}
                    style={{
                      width: `${((selectedAsset.probability ?? 0) * 100).toFixed(1)}%`,
                    }}
                  />
                </div>
                <span className="text-white font-black text-xs w-12 text-right">
                  {((selectedAsset.probability ?? 0) * 100).toFixed(1)}%
                </span>
              </div>
            </div>

            {selectedAsset.future_prediction && (
              <div className="px-4 pb-4">
                <div className="bg-slate-700 rounded-lg p-3">
                  <div className="text-slate-400 text-[10px] font-black uppercase mb-1">
                    LSTM Future Status
                  </div>
                  <div className="text-white font-black text-sm">
                    {selectedAsset.future_prediction.status}
                  </div>
                  {selectedAsset.future_prediction.probability !== null && (
                    <div className="text-slate-300 text-xs mt-0.5">
                      Prob:{" "}
                      {(
                        (selectedAsset.future_prediction.probability ?? 0) * 100
                      ).toFixed(1)}
                      %
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="px-4 pb-4 mt-auto space-y-2">
              <button
                onClick={() =>
                  navigate(`/alerts/${selectedAsset.displayStatus}`)
                }
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-bold transition-colors"
              >
                View Alert Details
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
