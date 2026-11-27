import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Clock,
  Calendar,
  AlertCircle,
  PackageOpen,
  Plus,
  ChevronRight,
  PlaneTakeoff,
  CheckCircle2,
  Timer,
} from "lucide-react";
import { api } from "../services/api";

const statusClass = (status = "") => {
  if (status === "Success") return "badge--ok";
  if (/fail|gagal/i.test(status)) return "badge--bad";
  return "badge--warn";
};

export default function FlightLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getFlightLogs()
      .then((data) => setLogs(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    const successCount = logs.filter((l) => l.flight_status === "Success").length;
    const totalMinutes = logs.reduce(
      (sum, l) => sum + (Number(l.duration_minutes) || 0),
      0
    );
    return {
      total: logs.length,
      success: successCount,
      minutes: totalMinutes,
    };
  }, [logs]);

  return (
    <>
      <div className="page-banner">
        <div className="masthead">
          <span className="masthead-eyebrow">Rekam Jejak Misi</span>
          <h1>Log Uji Terbang</h1>
          <p className="lede">
            Dokumentasi riwayat uji terbang: lokasi pengujian, durasi, dan status misi.
          </p>
        </div>

        <div className="page-banner-actions">
          <Link to="/flight-logs/new" className="btn btn--primary">
            <Plus size={16} /> Catat Uji Terbang
          </Link>
        </div>
      </div>

      <div className="stats-strip stats-strip--3">
        <div className="stat-card">
          <span className="stat-icon">
            <PlaneTakeoff size={18} />
          </span>
          <div className="stat-body">
            <span className="stat-label">Total Misi</span>
            <span className="stat-value">{stats.total}</span>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon stat-icon--ok">
            <CheckCircle2 size={18} />
          </span>
          <div className="stat-body">
            <span className="stat-label">Misi Sukses</span>
            <span className="stat-value">{stats.success}</span>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon stat-icon--accent">
            <Timer size={18} />
          </span>
          <div className="stat-body">
            <span className="stat-label">Total Durasi</span>
            <span className="stat-value">{stats.minutes} mnt</span>
          </div>
        </div>
      </div>

      <div className="list-head">
        <h2>Catatan Misi</h2>
        <div className="list-head-actions">
          <span className="count">
            {logs.length} flight{logs.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {loading && (
        <div className="state-box">
          <p>Memuat log uji terbang…</p>
        </div>
      )}

      {!loading && error && (
        <div className="state-box state-box--error">
          <AlertCircle size={26} />
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && logs.length === 0 && (
        <div className="state-box">
          <PackageOpen size={28} />
          <p>Belum ada catatan uji terbang.</p>
        </div>
      )}

      {!loading && !error && logs.length > 0 && (
        <ul className="catalog-grid catalog-grid--logs">
          {logs.map((log) => (
            <li key={log.id}>
              <Link to={`/flight-logs/${log.id}`} className="catalog-card">
                <div className="catalog-card-body">
                  <div className="catalog-card-top">
                    <span className="card-sku">{log.mission_code}</span>
                    <span className={`badge ${statusClass(log.flight_status)}`}>
                      {log.flight_status}
                    </span>
                  </div>

                  <h3 className="name">{log.airframe_name}</h3>

                  <div className="meta-list">
                    <span>
                      <MapPin size={14} /> {log.location}
                    </span>
                    <span>
                      <Calendar size={14} />
                      {new Date(log.flight_date).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    <span>
                      <Clock size={14} /> {log.duration_minutes} menit
                    </span>
                  </div>

                  <div className="catalog-card-footer">
                    <span className="type">Lihat detail evaluasi</span>
                    <ChevronRight size={16} className="card-arrow" />
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
