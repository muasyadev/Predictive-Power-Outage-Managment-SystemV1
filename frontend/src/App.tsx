import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import DashboardPage from "./pages/DashboardPage";
import AlertDetailPage from "./pages/AlertDetailPage";
import MapPage from "./pages/MapPage";
import "./firebase/firebaseConfig"; // Initialize Firebase

/**
 * Main App Component
 * Sets up routing for the KPLC dashboard
 */
function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Main Dashboard */}
        <Route path="/dashboard" element={<DashboardPage />} />

        {/* Alert Detail Pages */}
        <Route path="/alerts/:alertType" element={<AlertDetailPage />} />

        {/* Map View (to be implemented) */}
        <Route path="/map" element={<MapPage />} />

        {/* Default redirect */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
