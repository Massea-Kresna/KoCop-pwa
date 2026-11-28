import { useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  AlertCircle,
  Pencil,
  Trash2,
  Package,
  SlidersHorizontal,
  FileText,
  Layers,
  ChevronRight,
} from "lucide-react";
import { api } from "../services/api";
import { queryCache } from "../services/queryCache";
import { useQuery } from "../hooks/useQuery";
import { getEffectiveConditionStatus } from "../constants/categories";
import ConfirmDialog from "../components/ConfirmDialog";
import { useToast } from "../components/ToastContext";

export default function ComponentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [blockingAirframes, setBlockingAirframes] = useState([]);

  const initialComponent = useMemo(
    () => queryCache.findInList("components:All", id),
    [id]
  );

  const {
    data: rawItem,
    loading,
    error,
  } = useQuery(`component:${id}`, () => api.fetchComponentByIdRaw(id), {
    initialData: initialComponent,
  });

  const { data: airframesData } = useQuery("airframes", () =>
    api.fetchAirframesRaw()
  );

  const item = useMemo(() => {
    if (!rawItem) return null;
    const backendAirframes = Array.isArray(rawItem.airframes)
      ? rawItem.airframes
      : [];
    const allAirframes = Array.isArray(airframesData) ? airframesData : [];
    const derivedAirframes =
      backendAirframes.length > 0
        ? backendAirframes
        : allAirframes.flatMap((af) =>
          (af.components || [])
            .filter((c) => c.component_id === id)
            .map((c) => ({
              id: af.id,
              name: af.name,
              airframe_type: af.airframe_type,
              status: af.status,
              role: c.role,
              qty: c.qty,
            }))
        );
    return { ...rawItem, airframes: derivedAirframes };
  }, [rawItem, airframesData, id]);

  const handleDelete = async () => {
    const usedIn = item?.airframes || [];
    if (usedIn.length > 0) {
      const names = usedIn.map((af) => af.name).join(", ");
      setActionError(
        `Komponen tidak dapat dihapus karena masih digunakan pada airframe: ${names}. Lepas komponen dari airframe terlebih dahulu.`
      );
      setBlockingAirframes(usedIn);
      setConfirmOpen(false);
      return;
    }

    setDeleting(true);
    try {
      await api.deleteComponent(id);
      notify(`Komponen "${item.name}" berhasil dihapus.`);
      navigate("/", { replace: true });
    } catch (err) {
      setActionError(err.message);
      setBlockingAirframes(Array.isArray(err.airframes) ? err.airframes : []);
      setConfirmOpen(false);
      setDeleting(false);
    }
  };

  if (loading)
    return (
      <div className="detail">
        <div className="state-box">
          <p>Memuat detail komponen…</p>
        </div>
      </div>
    );

  if (error || !item)
    return (
      <div className="detail">
        <div className="detail-topbar">
          <button className="detail-back" onClick={() => navigate(-1)}>
            <ArrowLeft size={15} /> Kembali
          </button>
        </div>
        <div className="state-box state-box--error">
          <AlertCircle size={26} />
          <p>{error || "Komponen tidak ditemukan."}</p>
        </div>
      </div>
    );

  const effectiveStatus = getEffectiveConditionStatus(
    item.stock_qty,
    item.condition_status
  );
  const isReady = effectiveStatus === "Ready";

  return (
    <div className="detail">
      <div className="detail-topbar">
        <button className="detail-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} /> Kembali ke Katalog
        </button>

        <div className="detail-actions">
          <Link
            to={`/components/${item.id}/edit`}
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

      {actionError && (
        <div className="form-error form-error--col" role="alert">
          <div className="form-error-msg">
            <AlertCircle size={16} />
            <span>{actionError}</span>
          </div>
          {blockingAirframes.length > 0 && (
            <div className="form-error-links">
              {blockingAirframes.map((af, idx) => (
                <Link
                  key={`${af.id}-${idx}`}
                  to={`/airframes/${af.id}`}
                  className="btn btn--outline btn--sm"
                >
                  <Layers size={14} /> Buka Airframe: {af.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="detail-split">
        {/* Kolom kiri: Gambar & ringkasan */}
        <div className="detail-col">
          <div className="detail-hero">
            <div className="detail-img-wrap">
              <img
                className="detail-img"
                src={
                  item.image_url ||
                  "https://images.unsplash.com/photo-1518770660439-4636190af475?w=720&q=80"
                }
                alt={item.name}
              />
            </div>

            <div className="detail-info">
              <span className="mono-badge">SKU: {item.sku}</span>
              <h1 className="display">{item.name}</h1>
              <p className="detail-meta">{item.category}</p>

              <div className="detail-tags">
                <span
                  className={`badge ${isReady ? "badge--ok" : "badge--warn"}`}
                >
                  {effectiveStatus}
                </span>
                <span className="stock-chip">
                  <Package size={13} /> {item.stock_qty} unit
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom kanan: Atribut & Spesifikasi */}
        <div className="detail-col">
          <section className="detail-section">
            <h2>
              <SlidersHorizontal size={15} /> Atribut Hardware
            </h2>
            <ul className="detail-specs">
              <li>
                <span className="detail-specs-label">Kategori</span>
                <span className="detail-specs-val">{item.category}</span>
              </li>
              <li>
                <span className="detail-specs-label">Stok Tersedia</span>
                <span className="detail-specs-val">{item.stock_qty} unit</span>
              </li>
              <li>
                <span className="detail-specs-label">Status Kesiapan</span>
                <span className="detail-specs-val">
                  {effectiveStatus}
                </span>
              </li>
            </ul>
          </section>

          <section className="detail-section">
            <h2>
              <FileText size={15} /> Spesifikasi Teknis
            </h2>
            <p className="detail-text">
              {item.specifications || "Tidak ada catatan spesifikasi teknis."}
            </p>
          </section>

          <section className="detail-section">
            <h2>
              <Layers size={15} /> Digunakan pada Airframe ({(item.airframes || []).length})
            </h2>
            {(item.airframes || []).length === 0 ? (
              <p className="detail-text">
                Komponen ini belum terpasang pada airframe mana pun.
              </p>
            ) : (
              <ul className="af-bom-list">
                {item.airframes.map((af, idx) => (
                  <li key={`${af.id}-${af.role}-${idx}`}>
                    <Link to={`/airframes/${af.id}`} className="af-bom-item">
                      <div className="af-bom-info">
                        <div className="af-bom-top">
                          <span className="af-role-tag">{af.role}</span>
                          <span className="card-sku">{af.airframe_type}</span>
                        </div>
                        <p className="af-bom-name">{af.name}</p>
                        <span className="af-bom-sub">Status: {af.status}</span>
                      </div>
                      <div className="af-bom-right">
                        <span className="stock-chip">{af.qty} unit</span>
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
        title="Hapus komponen?"
        message={`"${item.name}" (${item.sku}) akan dihapus permanen.`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
