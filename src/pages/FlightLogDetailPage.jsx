import { useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  AlertCircle,
  Calendar,
  Clock,
  CloudSun,
  MapPin,
  Cpu,
  ClipboardCheck,
  Pencil,
  Trash2,
} from "lucide-react";
import { api } from "../services/api";
import { queryCache } from "../services/queryCache";
import { useQuery } from "../hooks/useQuery";
import ConfirmDialog from "../components/ConfirmDialog";
import { useToast } from "../components/ToastContext";

const statusClass = (status = "") => {
  if (status === "Success") return "badge--ok";
  if (/fail|gagal/i.test(status)) return "badge--bad";
  return "badge--warn";
};

export default function FlightLogDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");

  const initialLog = useMemo(
    () => queryCache.findInList("flight-logs", id),
    [id]
  );

  const {
    data: log,
    loading,
    error,
  } = useQuery(`flight-log:${id}`, () => api.fetchFlightLogByIdRaw(id), {
    initialData: initialLog,
  });

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.deleteFlightLog(id);
      notify(`Log uji terbang ${log.mission_code} berhasil dihapus.`);
      navigate("/flight-logs", { replace: true });
    } catch (err) {
      setActionError(err.message);
      setConfirmOpen(false);
      setDeleting(false);
    }
  };

  if (loading)
    return (
      <div className="detail">
        <div className="state-box">
          <p>Memuat detail misi…</p>
        </div>
      </div>
    );

  if (error || !log)
    return (
      <div className="detail">
        <div className="detail-topbar">
          <button className="detail-back" onClick={() => navigate(-1)}>
            <ArrowLeft size={15} /> Kembali
          </button>
        </div>
        <div className="state-box state-box--error">
          <AlertCircle size={26} />
          <p>{error || "Log tidak ditemukan."}</p>
        </div>
      </div>
    );

  return (
    <div className="detail">
      <div className="detail-topbar">
        <button className="detail-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} /> Kembali ke Log Terbang
        </button>

        <div className="detail-actions">
          <Link
            to={`/flight-logs/${log.id}/edit`}
            state={{ fromDetail: true }}
            className="btn btn--outline btn--sm"
          >
            <Pencil size={14} /> Edit
          </Link>
          <button
            type="button"
            className="btn btn--danger btn--sm"
            onClick={() => setConfirmOpen(true)}
          >
            <Trash2 size={14} /> Hapus
          </button>
        </div>
      </div>

      {actionError && <div className="form-error">{actionError}</div>}

      <div className="detail-split">
        {/* Kolom kiri: Kartu misi & komponen teruji */}
        <div className="detail-col">
          <div className="mission">
            <div className="mission-top">
              <span className="mission-code">{log.mission_code}</span>
              <span className={`badge ${statusClass(log.flight_status)}`}>
                {log.flight_status}
              </span>
            </div>
            <h1 className="display">{log.airframe_name}</h1>
            <p className="mission-loc">
              <MapPin size={15} /> {log.location}
            </p>
          </div>

          {log.components && (
            <Link
              to={`/components/${log.components.id}`}
              className="link-card"
            >
              <div className="link-card-label">
                <Cpu size={14} /> Komponen Teruji
              </div>
              <p className="link-card-name">{log.components.name}</p>
              <p className="link-card-sub">
                SKU: {log.components.sku} · {log.components.category}
              </p>
            </Link>
          )}
        </div>

        {/* Kolom kanan: Parameter terbang & evaluasi */}
        <div className="detail-col">
          <div className="info-grid">
            <div className="info-tile">
              <span className="info-icon">
                <Calendar size={17} />
              </span>
              <span className="info-label">Tanggal Uji</span>
              <span className="info-val">
                {new Date(log.flight_date).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </span>
            </div>

            <div className="info-tile">
              <span className="info-icon">
                <Clock size={17} />
              </span>
              <span className="info-label">Durasi</span>
              <span className="info-val">{log.duration_minutes} menit</span>
            </div>

            <div className="info-tile info-tile--wide">
              <span className="info-icon">
                <CloudSun size={17} />
              </span>
              <div>
                <span className="info-label">Cuaca &amp; Angin</span>
                <span className="info-val">{log.weather_condition}</span>
              </div>
            </div>
          </div>

          <section className="detail-section">
            <h2>
              <ClipboardCheck size={15} /> Catatan Evaluasi
            </h2>
            <p className="detail-text">
              {log.evaluation_notes || "Tidak ada catatan evaluasi."}
            </p>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Hapus log uji terbang?"
        message={`Log ${log.mission_code} (${log.airframe_name}) akan dihapus permanen.`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
