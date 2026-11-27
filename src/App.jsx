import { BrowserRouter, Routes, Route } from "react-router-dom";
import ToastProvider from "./components/ToastProvider";
import Layout from "./components/Layout";
import ComponentsPage from "./pages/ComponentsPage";
import ComponentDetailPage from "./pages/ComponentDetailPage";
import FlightLogsPage from "./pages/FlightLogsPage";
import FlightLogDetailPage from "./pages/FlightLogDetailPage";
import ProfilePage from "./pages/ProfilePage";
import ComponentFormPage from "./pages/ComponentFormPage";
import FlightLogFormPage from "./pages/FlightLogFormPage";
import AirframesPage from "./pages/AirframesPage";
import AirframeDetailPage from "./pages/AirframeDetailPage";
import AirframeFormPage from "./pages/AirframeFormPage";

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<ComponentsPage />} />
            <Route path="/components/new" element={<ComponentFormPage />} />
            <Route path="/components/:id" element={<ComponentDetailPage />} />
            <Route path="/components/:id/edit" element={<ComponentFormPage />} />
            <Route path="/airframes" element={<AirframesPage />} />
            <Route path="/airframes/new" element={<AirframeFormPage />} />
            <Route path="/airframes/:id" element={<AirframeDetailPage />} />
            <Route path="/airframes/:id/edit" element={<AirframeFormPage />} />
            <Route path="/flight-logs" element={<FlightLogsPage />} />
            <Route path="/flight-logs/new" element={<FlightLogFormPage />} />
            <Route path="/flight-logs/:id" element={<FlightLogDetailPage />} />
            <Route path="/flight-logs/:id/edit" element={<FlightLogFormPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </ToastProvider>
  );
}