// import { Zap, BarChart3, Globe, Database, RefreshCcw } from "lucide-react";
// import { useState, useEffect } from "react";

// /**
//  * Sidebar Navigation Component
//  * Matches KPLC prototype design
//  */
// export default function Sidebar() {
//   const [nextBatch, setNextBatch] = useState(900); // 15 minutes

//   useEffect(() => {
//     const timer = setInterval(() => {
//       setNextBatch((prev) => (prev > 0 ? prev - 1 : 900));
//     }, 1000);
//     return () => clearInterval(timer);
//   }, []);

//   const formatCountdown = (seconds: number) => {
//     const m = Math.floor(seconds / 60);
//     const s = seconds % 60;
//     return `${m}:${s < 10 ? "0" : ""}${s}`;
//   };

//   return (
//     <aside className="w-45 bg-[#0f172a] text-white flex flex-col border-r border-slate-200">
//       {/* Logo Section */}
//       <div className="p-8">
//         <div className="flex items-center gap-3 mb-2">
//           <div className="bg-yellow-500 p-2 rounded-lg shadow-lg shadow-yellow-500/20">
//             <Zap className="w-5 h-5 text-slate-900" />
//           </div>
//           <h1 className="font-black text-xl tracking-tighter uppercase italic">
//             KPLC-POMS
//           </h1>
//         </div>
//         <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em]">
//           Electrical Oversight v3.0
//         </p>
//       </div>

//       {/* Navigation */}
//       <nav className="flex-1 px-4 space-y-1">
//         <NavItem
//           icon={<BarChart3 className="w-5 h-5" />}
//           label="Feeder Metrics"
//           active
//         />
//         <NavItem
//           icon={<Globe className="w-5 h-5" />}
//           label="GIS Localization"
//         />
//         <NavItem icon={<Database className="w-5 h-5" />} label="Power Stream" />
//       </nav>

//       {/* Telemetry Pulse Counter */}
//       <div className="p-6 m-4 bg-slate-800/40 rounded-2xl border border-slate-700/50">
//         <div className="flex items-center justify-between mb-4">
//           <span className="text-[10px] font-black text-slate-500 uppercase">
//             15m Telemetry Pulse
//           </span>
//           <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
//         </div>
//         <div className="flex items-end justify-between">
//           <p className="text-3xl font-mono font-bold text-white tracking-tighter">
//             {formatCountdown(nextBatch)}
//           </p>
//           <RefreshCcw className="w-4 h-4 text-slate-600" />
//         </div>
//       </div>
//     </aside>
//   );
// }

// interface NavItemProps {
//   icon: React.ReactNode;
//   label: string;
//   active?: boolean;
// }

// function NavItem({ icon, label, active }: NavItemProps) {
//   return (
//     <button
//       className={`
//         w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all
//         ${
//           active
//             ? "bg-blue-600 shadow-lg shadow-blue-600/20 text-white"
//             : "text-slate-400 hover:bg-slate-800"
//         }
//       `}
//     >
//       {icon}
//       <span className="font-bold text-sm">{label}</span>
//     </button>
//   );
// }

import { Zap, BarChart3, Globe, Database, RefreshCcw } from "lucide-react";
import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

export default function Sidebar() {
  const [nextBatch, setNextBatch] = useState(900);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const timer = setInterval(() => {
      setNextBatch((prev) => (prev > 0 ? prev - 1 : 900));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatCountdown = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <aside className="w-45 bg-[#0f172a] text-white flex flex-col border-r border-slate-200">
      {/* Logo */}
      <div className="p-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="bg-yellow-500 p-2 rounded-lg shadow-lg shadow-yellow-500/20">
            <Zap className="w-5 h-5 text-slate-900" />
          </div>
          <h1 className="font-black text-xl tracking-tighter uppercase italic">
            KPLC-POMS
          </h1>
        </div>
        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em]">
          Electrical Oversight v3.0
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 space-y-1">
        <NavItem
          icon={<BarChart3 className="w-5 h-5" />}
          label="Feeder Metrics"
          active={location.pathname === "/dashboard"}
          onClick={() => navigate("/dashboard")}
        />
        <NavItem
          icon={<Globe className="w-5 h-5" />}
          label="GIS Localization"
          active={location.pathname === "/map"}
          onClick={() => navigate("/map")}
        />
        <NavItem
          icon={<Database className="w-5 h-5" />}
          label="Power Stream"
          active={location.pathname === "/stream"}
          onClick={() => navigate("/stream")}
        />
      </nav>

      {/* Telemetry Pulse Counter */}
      <div className="p-6 m-4 bg-slate-800/40 rounded-2xl border border-slate-700/50">
        <div className="flex items-center justify-between mb-4">
          <span className="text-[10px] font-black text-slate-500 uppercase">
            15m Telemetry Pulse
          </span>
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
        </div>
        <div className="flex items-end justify-between">
          <p className="text-3xl font-mono font-bold text-white tracking-tighter">
            {formatCountdown(nextBatch)}
          </p>
          <RefreshCcw className="w-4 h-4 text-slate-600" />
        </div>
      </div>
    </aside>
  );
}

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
}

function NavItem({ icon, label, active, onClick }: NavItemProps) {
  return (
    <button
      onClick={onClick}
      className={`
        w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all
        ${
          active
            ? "bg-blue-600 shadow-lg shadow-blue-600/20 text-white"
            : "text-slate-400 hover:bg-slate-800"
        }
      `}
    >
      {icon}
      <span className="font-bold text-sm">{label}</span>
    </button>
  );
}
