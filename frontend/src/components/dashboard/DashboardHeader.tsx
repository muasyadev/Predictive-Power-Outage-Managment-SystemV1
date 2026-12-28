import { Clock, Signal, Navigation } from 'lucide-react';

interface DashboardHeaderProps {
  currentTime: Date;
}

/**
 * Dashboard Header Component
 * Shows title, status indicators, and current time
 */
export default function DashboardHeader({ currentTime }: DashboardHeaderProps) {
  return (
    <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 px-10 py-6 flex justify-between items-center sticky top-0 z-20 shadow-sm">
      <div>
        <h2 className="text-lg font-black text-slate-900 tracking-tight uppercase">
          National Grid Feeder Status
        </h2>
        <div className="flex gap-4 mt-1">
          <StatusIndicator 
            icon={<Signal className="w-3 h-3" />}
            label="Grid Link: Active"
            color="emerald"
          />
          <StatusIndicator 
            icon={<Navigation className="w-3 h-3" />}
            label="SCADA Sync: 1:1"
            color="blue"
          />
        </div>
      </div>

      <div className="bg-slate-100 px-4 py-2 rounded-xl border border-slate-200 flex items-center gap-3">
        <Clock className="w-4 h-4 text-slate-400" />
        <span className="text-sm font-black tabular-nums text-slate-700">
          {currentTime.toLocaleTimeString()}
        </span>
      </div>
    </header>
  );
}

interface StatusIndicatorProps {
  icon: React.ReactNode;
  label: string;
  color: 'emerald' | 'blue';
}

function StatusIndicator({ icon, label, color }: StatusIndicatorProps) {
  const colors = {
    emerald: 'text-emerald-600',
    blue: 'text-blue-600'
  };

  return (
    <span className={`text-[10px] font-bold ${colors[color]} flex items-center gap-1 uppercase`}>
      {icon} {label}
    </span>
  );
}
