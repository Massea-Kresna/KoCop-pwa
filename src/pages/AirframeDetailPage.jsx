import { useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  AlertCircle,
  Pencil,
  Trash2,
  Cpu,
  Layers,
  FileText,
  ChevronRight,
} from "lucide-react";
import { api } from "../services/api";
import { queryCache } from "../services/queryCache";
import { useQuery } from "../hooks/useQuery";
import ConfirmDialog from "../components/ConfirmDialog";
import { useToast } from "../components/ToastContext";

const statusClass = (status = "") => {
  if (status === "Active") return "badge--ok";
  if (status === "Retired") return "badge--bad";
  return "badge--warn";
};

export default function AirframeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");

  const initialAirframe = useMemo(
    () => queryCache.findInList("airframes", id),
    [id]
  );

  const {
    data: airframe,
    loading,
    error,
  } = useQuery(`airframe:${id}`, () => api.fetchAirframeByIdRaw(id), {
    initialData: initialAirframe,
  });

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.deleteAirframe(id);
      notify(`Airframe "${airframe.name}" dihapus & stok komponen dikembalikan ke katalog.`);
      navigate("/airframes", { replace: true });
    } catch (err) {
      setActionError(err.message);
      setConfirmOpen(false);
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="detail">
        <div className="state-box">
          <p>Memuat detail airframe…</p>
        </div>
      </div>
    );
  }

  if (error || !airframe) {
    return (
      <div className="detail">
        <div className="detail-topbar">
          <button className="detail-back" onClick={() => navigate(-1)}>
            <ArrowLeft size={15} /> Kembali
          </button>
        </div>
        <div className="state-box state-box--error">
          <AlertCircle size={26} />
          <p>{error || "Airframe tidak ditemukan."}</p>
        </div>
      </div>
    );
  }

  const comps = airframe.components || [];
  const totalQty = comps.reduce((s, c) => s + (Number(c.qty) || 0), 0);

  return (
    <div className="detail">
      <div className="detail-topbar">
        <button className="detail-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} /> Kembali ke Airframe
        </button>

        <div className="detail-actions">
          <Link
            to={`/airframes/${airframe.id}/edit`}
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
        <div className="detail-col">
          <div className="mission">
            <div className="mission-top">
              <span className="mission-code">{airframe.airframe_type}</span>
              <span className={`badge ${statusClass(airframe.status)}`}>
                {airframe.status}
              </span>
            </div>
            <h1 className="display">{airframe.name}</h1>
            <p className="mission-loc">
              <Layers size={15} /> {totalQty} unit komponen terpasang
            </p>
          </div>

          <section className="detail-section">
            <h2>
              <FileText size={15} /> Catatan Konfigurasi
            </h2>
            <p className="detail-text">
              {airframe.notes || "Tidak ada catatan konfigurasi airframe."}
            </p>
          </section>
        </div>

        <div className="detail-col">
          <section className="detail-section">
            <h2>
              <Cpu size={15} /> Komponen Terpasang ({comps.length})
            </h2>

            {comps.length === 0 ? (
              <p className="detail-text">Belum ada komponen yang dipasang pada airframe ini.</p>
            ) : (
              <ul className="af-bom-list">
                {comps.map((c) => (
                  <li key={c.id}>
                    <Link
                      to={`/components/${c.component_id}`}
                      className="af-bom-item"
                    >
                      <div className="af-bom-info">
                        <div className="af-bom-top">
                          <span className="af-role-tag">{c.role}</span>
                          <span className="card-sku">{c.sku}</span>
                        </div>
                        <p className="af-bom-name">{c.name}</p>
                        <span className="af-bom-sub">{c.category}</span>
                      </div>
                      <div className="af-bom-right">
                        <span className="stock-chip">{c.qty} unit</span>
                        <ChevronRight size={16} className="card-arrow" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Hapus airframe?"
        message={`"${airframe.name}" akan dihapus dan seluruh stok komponen yang terpasang (${totalQty} unit) akan dikembalikan ke katalog.`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
