// import { useState, useEffect } from "react";
// import { useNavigate } from "react-router-dom";
// import AlertsOverview from "../components/dashboard/AlertsOverview";
// import ElectricalAssetIntelligence from "../components/dashboard/ElectricalAssetIntelligence";
// import GridHealthAnalytics from "../components/dashboard/GridHealthAnalytics";
// import DashboardHeader from "../components/dashboard/DashboardHeader";
// import Sidebar from "../components/dashboard/Sidebar";
// import { useFirebaseAssets } from "../hooks/useFirebaseAssets";

// export default function DashboardPage() {
//   const navigate = useNavigate();
//   const { assets, stats, loading } = useFirebaseAssets();
//   const [currentTime, setCurrentTime] = useState(new Date());

//   useEffect(() => {
//     const timer = setInterval(() => setCurrentTime(new Date()), 1000);
//     return () => clearInterval(timer);
//   }, []);

//   if (loading) {
//     return (
//       <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
//         <div className="text-slate-700 text-lg">Loading dashboard...</div>
//       </div>
//     );
//   }

//   const handleAlertClick = (alertType: "critical" | "warning" | "normal") => {
//     navigate(`/alerts/${alertType}`);
//   };

//   return (
//     <div className="min-h-screen bg-[#f8fafc] flex">
//       {/* Sidebar */}
//       <Sidebar />

//       {/* Main Content */}
//       <main className="flex-1 overflow-y-auto">
//         {/* Header */}
//         <DashboardHeader currentTime={currentTime} />

//         <div className="p-10 max-w-[1600px] mx-auto space-y-8">
//           {/* Section 1: Alerts Overview (Clickable Cards) */}
//           {/* <AlertsOverview stats={stats} onAlertClick={handleAlertClick} /> */}
//           <AlertsOverview
//             stats={stats ?? { total: 0, normal: 0, warning: 0, critical: 0 }}
//             onAlertClick={handleAlertClick}
//           />

//           {/* Section 2: Electrical Asset Intelligence (LSTM) */}
//           <ElectricalAssetIntelligence assets={assets} />

//           {/* Section 3: Grid Health & Voltage vs Current Graph */}
//           <GridHealthAnalytics assets={assets} stats={stats} />
//         </div>
//       </main>
//     </div>
//   );
// }

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import AlertsOverview from "../components/dashboard/AlertsOverview";
import ElectricalAssetIntelligence from "../components/dashboard/ElectricalAssetIntelligence";
import GridHealthAnalytics from "../components/dashboard/GridHealthAnalytics";
import DashboardHeader from "../components/dashboard/DashboardHeader";
import Sidebar from "../components/dashboard/Sidebar";
import { useFirebaseAssets } from "../hooks/useFirebaseAssets";

/**
 * Main Dashboard Page
 * Matches KPLC prototype design with 3 main sections
 */
export default function DashboardPage() {
  const navigate = useNavigate();
  const { assets, processedAssets, stats, loading } = useFirebaseAssets();
  const [currentTime, setCurrentTime] = useState(new Date());

  // Live clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Show loading until Firebase data is ready
  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="text-slate-700 text-lg">Loading dashboarding...</div>
      </div>
    );
  }

  // Handle click on alert cards
  const handleAlertClick = (alertType: "critical" | "warning" | "normal") => {
    navigate(`/alerts/${alertType}`);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        {/* Header */}
        <DashboardHeader currentTime={currentTime} />

        <div className="p-10 max-w-[1600px] mx-auto space-y-8">
          {/* Section 1: Alerts Overview */}
          <AlertsOverview
            stats={stats ?? { total: 0, normal: 0, warning: 0, critical: 0 }}
            onAlertClick={handleAlertClick}
          />
          {/* Section 2: Electrical Asset Intelligence */}
          <ElectricalAssetIntelligence assets={processedAssets} />
          {/* Section 3: Grid Health & Voltage vs Current Graph */}
          <GridHealthAnalytics assets={assets} stats={stats} />
        </div>
      </main>
    </div>
  );
}
