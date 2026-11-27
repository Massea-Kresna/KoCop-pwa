import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ToastProvider from "./components/ToastProvider";
import Layout from "./components/Layout";

const ComponentsPage = lazy(() => import("./pages/ComponentsPage"));
const ComponentDetailPage = lazy(() => import("./pages/ComponentDetailPage"));
const ComponentFormPage = lazy(() => import("./pages/ComponentFormPage"));
const AirframesPage = lazy(() => import("./pages/AirframesPage"));
const AirframeDetailPage = lazy(() => import("./pages/AirframeDetailPage"));
const AirframeFormPage = lazy(() => import("./pages/AirframeFormPage"));
const FlightLogsPage = lazy(() => import("./pages/FlightLogsPage"));
const FlightLogDetailPage = lazy(() => import("./pages/FlightLogDetailPage"));
const FlightLogFormPage = lazy(() => import("./pages/FlightLogFormPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));

function PageLoader() {
  return (
    <div className="state-box">
      <p>Memuat halaman…</p>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Layout>
          <Suspense fallback={<PageLoader />}>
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
          </Suspense>
        </Layout>
      </BrowserRouter>
    </ToastProvider>
  );
}
