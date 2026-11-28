import { useEffect, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, Save, AlertCircle, Plus, Trash2, Info } from "lucide-react";
import { api } from "../services/api";
import { queryCache } from "../services/queryCache";
import {
  COMPONENT_CATEGORIES,
  getCategoryLimit,
  getEffectiveConditionStatus,
} from "../constants/categories";
import { useToast } from "../components/ToastContext";

const AIRFRAME_TYPES = ["Quadcopter", "Hexacopter", "VTOL", "Fixed Wing", "FPV", "Other"];
const AIRFRAME_STATUSES = ["Active", "In Build", "Maintenance", "Retired"];

const EMPTY_FORM = {
  name: "",
  airframe_type: AIRFRAME_TYPES[0],
  status: AIRFRAME_STATUSES[0],
  notes: "",
};

export default function AirframeFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const { notify } = useToast();

  const [form, setForm] = useState(EMPTY_FORM);
  const [items, setItems] = useState([
    { role: "Frame", component_id: "", qty: 1 },
  ]);
  const [catalog, setCatalog] = useState([]);
  const [originalQtyByComp, setOriginalQtyByComp] = useState({});
  // loading hanya menunggu data airframe (edit), catalog dimuat paralel dari cache
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Muat katalog komponen — biasanya langsung dari cache (tidak ada spinner)
    api.getComponents()
      .then((comps) => setCatalog(comps))
      .catch(() => {}); // katalog tidak kritis untuk render form

    // Mode edit: muat data airframe (ini yang membuat spinner muncul)
    if (!isEdit) {
      return;
    }
    api.getAirframeById(id)
      .then((af) => {
        if (!af) return;
        setForm({
          name: af.name ?? "",
          airframe_type: af.airframe_type ?? AIRFRAME_TYPES[0],
          status: af.status ?? AIRFRAME_STATUSES[0],
          notes: af.notes ?? "",
        });
        const existingItems = (af.components || []).map((c) => ({
          role: c.role || "Peripheral",
          component_id: c.component_id || "",
          qty: Number(c.qty) || 1,
        }));
        setItems(existingItems);

        const origMap = {};
        for (const c of af.components || []) {
          origMap[c.component_id] =
            (origMap[c.component_id] || 0) + (Number(c.qty) || 0);
        }
        setOriginalQtyByComp(origMap);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleItemChange = (index, field, value) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        if (field === "role") {
          const selectedComp = catalog.find((c) => c.id === row.component_id);
          const keepComp = selectedComp && selectedComp.category === value;
          const roleLimit = getCategoryLimit(form.airframe_type, value);
          const otherUsed = prev.reduce(
            (sum, r, idx) =>
              idx !== index && r.role === value
                ? sum + Math.max(1, Number.parseInt(r.qty, 10) || 1)
                : sum,
            0
          );
          const maxAllowed = Math.max(1, roleLimit.max - otherUsed);
          const clampedQty = Math.min(
            Math.max(1, Number.parseInt(row.qty, 10) || 1),
            maxAllowed
          );
          return {
            ...row,
            role: value,
            component_id: keepComp ? row.component_id : "",
            qty: clampedQty,
          };
        }
        return { ...row, [field]: value };
      })
    );
  };

  // Hitung total unit per kategori (bukan hanya jumlah baris)
  const countByRole = {};
  for (const row of items) {
    const qty = Math.max(1, Number.parseInt(row.qty, 10) || 1);
    countByRole[row.role] = (countByRole[row.role] || 0) + qty;
  }

  /** Cek apakah role masih boleh ditambah berdasarkan tipe airframe */
  const canAddRole = (role) => {
    const limit = getCategoryLimit(form.airframe_type, role);
    return (countByRole[role] || 0) < limit.max;
  };

  /** Ambil kategori yang masih punya sisa slot */
  const availableRoles = COMPONENT_CATEGORIES.filter((cat) => canAddRole(cat));

  const handleAddRow = () => {
    if (availableRoles.length === 0) return;
    // Default ke kategori pertama yang masih ada slot
    setItems((prev) => [
      ...prev,
      { role: availableRoles[0], component_id: "", qty: 1 },
    ]);
  };

  const handleRemoveRow = (index) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    const validComponents = items
      .filter((row) => row.component_id)
      .map((row) => ({
        role: row.role,
        component_id: row.component_id,
        qty: Math.max(1, Number.parseInt(row.qty, 10) || 1),
      }));

    for (const row of validComponents) {
      const comp = catalog.find((c) => c.id === row.component_id);
      if (comp) {
        const effectiveStatus = getEffectiveConditionStatus(
          comp.stock_qty,
          comp.condition_status
        );
        if (effectiveStatus !== "Ready") {
          setError(
            `Komponen "${comp.name}" berstatus ${effectiveStatus} dan tidak dapat dipasang ke airframe.`
          );
          setSaving(false);
          return;
        }
      }
    }

    // Validasi jumlah unit per kategori sesuai tipe airframe
    const qtyByRole = {};
    for (const row of validComponents) {
      qtyByRole[row.role] = (qtyByRole[row.role] || 0) + row.qty;
    }
    for (const cat of COMPONENT_CATEGORIES) {
      const limit = getCategoryLimit(form.airframe_type, cat);
      const count = qtyByRole[cat] || 0;
      if (form.status === "Active" && count < limit.min) {
        setError(
          `${form.airframe_type} berstatus Active membutuhkan minimal ${limit.min} unit ${cat}, baru ada ${count}.`
        );
        setSaving(false);
        return;
      }
      if (count > limit.max) {
        setError(
          `${form.airframe_type} hanya mendukung maksimal ${limit.max} unit ${cat}, terpasang ${count}.`
        );
        setSaving(false);
        return;
      }
    }

    const payload = {
      name: form.name.trim(),
      airframe_type: form.airframe_type,
      status: form.status,
      notes: form.notes.trim() || null,
      components: validComponents,
    };

    // Airframe punya DB transaction (stock adjustment).
    // Optimistic cache update (lengkapi nama/SKU dari catalog) lalu navigasi instan,
    // API jalan di background dan invalidate() akan sinkronkan ulang data dari server.
    if (isEdit) {
      const enrichedComponents = validComponents.map((row, idx) => {
        const comp = catalog.find((c) => String(c.id) === String(row.component_id));
        return {
          id: `opt-${idx}-${row.component_id}`,
          component_id: row.component_id,
          role: row.role,
          qty: row.qty,
          sku: comp?.sku || "",
          name: comp?.name || "",
          category: comp?.category || row.role,
        };
      });
      const cachedAf = queryCache.get(`airframe:${id}`)?.data;
      if (cachedAf) {
        queryCache.set(`airframe:${id}`, {
          ...cachedAf,
          ...payload,
          components: enrichedComponents,
        });
      }
      const cachedList = queryCache.get("airframes")?.data;
      if (Array.isArray(cachedList)) {
        queryCache.set(
          "airframes",
          cachedList.map((af) =>
            String(af.id) === String(id)
              ? { ...af, ...payload, components: enrichedComponents }
              : af
          )
        );
      }
      if (location.state?.fromDetail) {
        navigate(-1);
      } else {
        navigate(`/airframes/${id}`, { replace: true });
      }
      api.updateAirframe(id, payload)
        .then(() =>
          notify(`Perubahan airframe "${payload.name}" berhasil disimpan & stok disinkronkan.`)
        )
        .catch((err) =>
          notify(`Gagal menyimpan airframe: ${err.message}`, "error")
        );
    } else {
      // Create: tetap di list supaya tidak blank (ID belum ada di cache)
      navigate("/airframes", { replace: true });
      api.createAirframe(payload)
        .then(() =>
          notify(`Airframe "${payload.name}" berhasil ditambahkan & stok katalog diperbarui.`)
        )
        .catch((err) =>
          notify(`Gagal menambah airframe: ${err.message}`, "error")
        );
    }
  };

  if (loading) {
    return (
      <div className="detail">
        <div className="state-box">
          <p>Memuat form airframe…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="detail">
      <div className="detail-topbar">
        <button type="button" className="detail-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} /> Kembali
        </button>
      </div>

      <section className="detail-section">
        <h2>{isEdit ? "Edit Airframe" : "Tambah Airframe"}</h2>

        <form className="form" onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field form-span-2">
              <label htmlFor="name">
                Nama Airframe <span className="req">*</span>
              </label>
              <input
                id="name"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="mis. Jentayu VTOL-01"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="airframe_type">Tipe Airframe</label>
              <select
                id="airframe_type"
                name="airframe_type"
                value={form.airframe_type}
                onChange={handleChange}
              >
                {AIRFRAME_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="status">Status</label>
              <select
                id="status"
                name="status"
                value={form.status}
                onChange={handleChange}
              >
                {AIRFRAME_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="notes">Catatan Konfigurasi</label>
            <textarea
              id="notes"
              name="notes"
              rows={3}
              value={form.notes}
              onChange={handleChange}
              placeholder="Catatan rakitan, bobot takeoff, konfigurasi daya, dll…"
            />
          </div>

          {/* Daftar Komponen Terpasang */}
          <div className="af-builder">
            <div className="af-builder-head">
              <div>
                <h3>Komponen yang Dipakai</h3>
                <p className="af-builder-hint">
                  <Info size={14} /> Stok komponen otomatis berkurang. Jumlah slot
                  menyesuaikan tipe airframe ({form.airframe_type}).
                </p>
              </div>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={handleAddRow}
                disabled={availableRoles.length === 0}
              >
                <Plus size={14} />{" "}
                {availableRoles.length === 0
                  ? "Semua slot terisi"
                  : "Tambah Komponen"}
              </button>
            </div>

            {items.length === 0 ? (
              <div className="state-box">
                <p>Belum ada komponen ditambahkan.</p>
              </div>
            ) : (
              <div className="af-builder-rows">
                {items.map((row, idx) => {
                  const filteredCatalog = catalog.filter(
                    (c) => c.category === row.role || c.id === row.component_id
                  );
                  return (
                    <div key={idx} className="af-builder-row">
                      <div className="field">
                        <label htmlFor={`role-${idx}`}>Bagian / Peran</label>
                        <select
                          id={`role-${idx}`}
                          value={row.role}
                          onChange={(e) => handleItemChange(idx, "role", e.target.value)}
                        >
                          {COMPONENT_CATEGORIES.map((cat) => {
                            const limit = getCategoryLimit(form.airframe_type, cat);
                            const used = countByRole[cat] || 0;
                            // Izinkan kategori saat ini (row.role) + yang belum penuh
                            const full = cat !== row.role && used >= limit.max;
                            return (
                              <option key={cat} value={cat} disabled={full}>
                                {cat} ({used}/{limit.max})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="field af-builder-comp">
                        <label htmlFor={`comp-${idx}`}>Komponen Katalog</label>
                        <select
                          id={`comp-${idx}`}
                          value={row.component_id}
                          onChange={(e) =>
                            handleItemChange(idx, "component_id", e.target.value)
                          }
                        >
                          <option value="">
                            {filteredCatalog.length === 0
                              ? `— Tidak ada komponen ${row.role} —`
                              : "— Pilih komponen —"}
                          </option>
                          {filteredCatalog.map((c) => {
                            const available =
                              (Number(c.stock_qty) || 0) +
                              (originalQtyByComp[c.id] || 0);
                            const effectiveStatus = getEffectiveConditionStatus(
                              available,
                              c.condition_status
                            );
                            const notReady = effectiveStatus !== "Ready";
                            return (
                              <option
                                key={c.id}
                                value={c.id}
                                disabled={(available <= 0 || notReady) && row.component_id !== c.id}
                              >
                                {c.sku} · {c.name} ({notReady ? `${effectiveStatus} · ` : ""}Stok: {available})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="field af-builder-qty">
                        <label htmlFor={`qty-${idx}`}>Jumlah</label>
                        <input
                          id={`qty-${idx}`}
                          type="number"
                          min="1"
                          max={Math.max(
                            1,
                            getCategoryLimit(form.airframe_type, row.role).max -
                              ((countByRole[row.role] || 0) -
                                Math.max(1, Number.parseInt(row.qty, 10) || 1))
                          )}
                          step="1"
                          value={row.qty}
                          onChange={(e) => handleItemChange(idx, "qty", e.target.value)}
                        />
                      </div>

                      <button
                        type="button"
                        className="btn btn--danger btn--icon af-builder-del"
                        onClick={() => handleRemoveRow(idx)}
                        title="Hapus baris"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {error && (
            <div className="form-error" role="alert">
              <AlertCircle size={16} /> {error}
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => navigate(-1)}
              disabled={saving}
            >
              Batal
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              <Save size={16} />{" "}
              {saving
                ? "Menyimpan…"
                : isEdit
                ? "Simpan Perubahan"
                : "Simpan Airframe"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
