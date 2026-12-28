import { AlertTriangle, CheckCircle, AlertCircle } from "lucide-react";
// import { useEffect, useState } from "react";

interface AlertsOverviewProps {
  stats: {
    total: number;
    normal: number;
    warning: number;
    critical: number;
  };
  onAlertClick: (type: "critical" | "warning" | "normal") => void;
}

/**
 * Section 1: Alerts Overview
 * Three clickable cards for Critical, Warning, and Normal alerts
 */
export default function AlertsOverview({
  stats,
  onAlertClick,
}: AlertsOverviewProps) {
  // Fallback stats in case undefined
  const safeStats = stats ?? { total: 0, normal: 0, warning: 0, critical: 0 };

  // const [localStats, setLocalStats] = useState(stats);

  // useEffect(() => {
  //   setLocalStats(stats); // update whenever hook updates stats
  // }, [stats]);

  return (
    <div>
      <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-4">
        System Alert Status
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Critical Alerts Card */}
        <AlertCard
          title="CRITICAL"
          count={safeStats.critical}
          subtitle="Immediate Action Required"
          icon={<AlertTriangle className="w-8 h-8" />}
          gradient="from-red-500 to-red-600"
          hoverGradient="from-red-600 to-red-700"
          onClick={() => onAlertClick("critical")}
          pulse={safeStats.critical > 0}
        />

        {/* Warning Alerts Card */}
        <AlertCard
          title="WARNING"
          count={safeStats.warning}
          subtitle="Requires Monitoring"
          icon={<AlertCircle className="w-8 h-8" />}
          gradient="from-amber-500 to-amber-600"
          hoverGradient="from-amber-600 to-amber-700"
          onClick={() => onAlertClick("warning")}
          pulse={safeStats.warning > 0}
        />

        {/* Normal Status Card */}
        <AlertCard
          title="NORMAL"
          count={safeStats.normal}
          subtitle="Operating Optimally"
          icon={<CheckCircle className="w-8 h-8" />}
          gradient="from-emerald-500 to-emerald-600"
          hoverGradient="from-emerald-600 to-emerald-700"
          onClick={() => onAlertClick("normal")}
          pulse={safeStats.normal > 0}
        />
      </div>
    </div>
  );
}

interface AlertCardProps {
  title: string;
  count: number;
  subtitle: string;
  icon: React.ReactNode;
  gradient: string;
  hoverGradient: string;
  onClick: () => void;
  pulse?: boolean;
}

function AlertCard({
  title,
  count,
  subtitle,
  icon,
  gradient,
  hoverGradient,
  onClick,
  pulse,
}: AlertCardProps) {
  return (
    <button
      onClick={onClick}
      className={`
        relative bg-gradient-to-br ${gradient} hover:${hoverGradient}
        text-white rounded-2xl p-8 shadow-lg
        transition-all duration-300 hover:scale-105 hover:shadow-2xl
        cursor-pointer group
      `}
    >
      {/* Pulse glow overlay behind content */}
      {pulse && (
        <div className="absolute inset-0 rounded-2xl bg-red-500 opacity-20 blur-xl animate-pulse z-0"></div>
      )}

      {/* Content above pulse */}
      <div className="relative z-10 flex flex-col items-start">
        {/* Icon */}
        <div className="mb-4 opacity-80 group-hover:opacity-100 transition-opacity">
          {icon}
        </div>

        {/* Count */}
        <div className="text-5xl font-black mb-2">
          {count.toString().padStart(2, "0")}
        </div>

        {/* Title */}
        <div className="text-sm font-black uppercase tracking-wider mb-1">
          {title}
        </div>

        {/* Subtitle */}
        <div className="text-xs opacity-80 font-semibold">{subtitle}</div>

        {/* Click indicator */}
        <div className="mt-4 text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity">
          Click for details →
        </div>
      </div>
    </button>
  );
}
