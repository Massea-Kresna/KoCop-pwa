import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, Save, AlertCircle, Upload, X, Image as ImageIcon, RefreshCw } from "lucide-react";
import { api } from "../services/api";
import { queryCache } from "../services/queryCache";
import {
  COMPONENT_CATEGORIES,
  buildNextSku,
  getEffectiveConditionStatus,
} from "../constants/categories";
import { useToast } from "../components/ToastContext";

// Sesuaikan daftar ini dengan nilai yang diizinkan di tabel `components` (kalau ada CHECK constraint)
const CATEGORIES = COMPONENT_CATEGORIES;
const CONDITIONS = ["Ready", "In Maintenance"];

const EMPTY_FORM = {
  sku: "",
  name: "",
  category: CATEGORIES[0],
  stock_qty: 0,
  condition_status: CONDITIONS[0],
  specifications: "",
  image_url: "",
};

// Kompresi gambar di sisi klien agar ringan disimpan & cepat dimuat di mobile
function compressImageFile(file, maxDim = 720, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("File bukan gambar yang valid."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        const webp = canvas.toDataURL("image/webp", quality);
        if (webp.startsWith("data:image/webp")) {
          resolve(webp);
          return;
        }
        const mime = file.type === "image/png" ? "image/png" : "image/jpeg";
        resolve(canvas.toDataURL(mime, quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Dipakai untuk 2 mode: /components/new (Create) dan /components/:id/edit (Update)
export default function ComponentFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const fileInputRef = useRef(null);
  const { notify } = useToast();

  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    sku: isEdit ? "" : buildNextSku(EMPTY_FORM.category, []),
  }));
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [processingImg, setProcessingImg] = useState(false);
  const [skuLoading, setSkuLoading] = useState(!isEdit);
  const [skuManual, setSkuManual] = useState(false);
  const [error, setError] = useState("");

  // Mode edit: isi form dengan data yang sudah ada
  useEffect(() => {
    if (!isEdit) return;
    api
      .getComponentById(id)
      .then((data) =>
        setForm({
          sku: data.sku ?? "",
          name: data.name ?? "",
          category: data.category ?? CATEGORIES[0],
          stock_qty: data.stock_qty ?? 0,
          condition_status: getEffectiveConditionStatus(
            data.stock_qty,
            data.condition_status
          ),
          specifications: data.specifications ?? "",
          image_url: data.image_url ?? "",
        })
      )
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  // Mode tambah: isi SKU otomatis sesuai kategori + nama komponen & urutan database
  useEffect(() => {
    if (isEdit || skuManual) return;
    let active = true;
    const timer = setTimeout(() => {
      api
        .getNextSku(form.category, form.name)
        .then((nextSku) => {
          if (active && nextSku) {
            setForm((prev) => ({ ...prev, sku: nextSku }));
          }
        })
        .catch(() => {
          // Biarkan nilai fallback jika offline
        })
        .finally(() => {
          if (active) setSkuLoading(false);
        });
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [form.category, form.name, isEdit, skuManual]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "sku") {
      setSkuManual(true);
    }
    if ((name === "category" || name === "name") && !isEdit && !skuManual) {
      setSkuLoading(true);
    }
    if (name === "category" && !isEdit) {
      setSkuManual(false);
      setSkuLoading(true);
    }
    if (name === "stock_qty") {
      const qty = Math.max(0, Number(value) || 0);
      setForm((prev) => ({
        ...prev,
        stock_qty: value,
        condition_status:
          qty <= 0
            ? "Stok Kosong"
            : prev.condition_status === "Stok Kosong" ||
                prev.condition_status === "Stok Habis" ||
                Number(prev.stock_qty) <= 0
              ? "Ready"
              : prev.condition_status,
      }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleRegenerateSku = () => {
    setSkuManual(false);
    setSkuLoading(true);
    api
      .getNextSku(form.category, form.name)
      .then((nextSku) => {
        if (nextSku) setForm((prev) => ({ ...prev, sku: nextSku }));
      })
      .catch(() => { })
      .finally(() => setSkuLoading(false));
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Pilih file gambar (JPG, PNG, WebP).");
      return;
    }
    setError("");
    setProcessingImg(true);
    try {
      const dataUrl = await compressImageFile(file);
      setForm((prev) => ({ ...prev, image_url: dataUrl }));
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleClearImage = () => {
    setForm((prev) => ({ ...prev, image_url: "" }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    // Field opsional: saat edit kirim "" supaya bisa dikosongkan, saat tambah kirim null
    const optional = (v) => v.trim() || (isEdit ? "" : null);

    const normalizedQty = Math.max(0, Number(form.stock_qty) || 0);
    const normalizedStatus = getEffectiveConditionStatus(
      normalizedQty,
      form.condition_status
    );

    const payload = {
      sku: form.sku.trim(),
      name: form.name.trim(),
      category: form.category,
      stock_qty: normalizedQty,
      condition_status: normalizedStatus,
      specifications: optional(form.specifications),
      image_url: optional(form.image_url),
    };

    // Optimistic cache update & navigate: UI langsung akurat, lalu auto-refresh setelah API selesai
    if (isEdit) {
      const cachedItem = queryCache.get(`component:${id}`)?.data;
      if (cachedItem) {
        queryCache.set(`component:${id}`, { ...cachedItem, ...payload });
      }
      const listKeys = ["components:All", `components:${payload.category}`];
      for (const lk of listKeys) {
        const listEntry = queryCache.get(lk)?.data;
        if (Array.isArray(listEntry)) {
          queryCache.set(
            lk,
            listEntry.map((c) =>
              String(c.id) === String(id) ? { ...c, ...payload } : c
            )
          );
        }
      }
      if (location.state?.fromDetail) {
        navigate(-1);
      } else {
        navigate(`/components/${id}`, { replace: true });
      }
      api.updateComponent(id, payload)
        .then(() =>
          notify(`Perubahan komponen "${payload.name}" berhasil disimpan.`)
        )
        .catch((err) =>
          notify(`Gagal menyimpan: ${err.message}`, "error")
        );
    } else {
      // Create: navigate ke list, toast setelah selesai. Tidak redirect ke detail
      // supaya tidak blank saat data belum ada di cache.
      navigate("/components", { replace: true });
      api.createComponent(payload)
        .then(() =>
          notify(`Komponen "${payload.name}" berhasil ditambahkan.`)
        )
        .catch((err) =>
          notify(`Gagal menambah komponen: ${err.message}`, "error")
        );
    }
  };

  // Jika nilai lama tidak ada di daftar pilihan, tetap tampilkan agar tidak hilang
  const withCurrent = (list, current) =>
    current && !list.includes(current) ? [current, ...list] : list;

  if (loading) {
    return (
      <div className="detail">
        <div className="state-box">
          <p>Memuat data komponen…</p>
        </div>
      </div>
    );
  }

  const isDataUrl = form.image_url.startsWith("data:image/");

  return (
    <div className="detail">
      <div className="detail-topbar">
        <button type="button" className="detail-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} /> Kembali
        </button>
      </div>

      <section className="detail-section">
        <h2>{isEdit ? "Edit Komponen" : "Tambah Komponen"}</h2>

        <form className="form" onSubmit={handleSubmit}>
          <div className="form-split">
            <div className="form-main">
              <div className="form-grid form-grid--2">
                <div className="field form-span-2">
                  <label htmlFor="name">Nama Komponen <span className="req">*</span></label>
                  <input
                    id="name"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="mis. Pixhawk 6C"
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="category">Kategori <span className="req">*</span></label>
                  <select id="category" name="category" value={form.category} onChange={handleChange} required>
                    {withCurrent(CATEGORIES, form.category).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="sku">
                    SKU <span className="req">*</span>
                    {!isEdit && (
                      <span className="field-hint">
                        {skuLoading ? " (menghitung…)" : " (otomatis)"}
                      </span>
                    )}
                  </label>
                  <div className="input-with-btn">
                    <input
                      id="sku"
                      name="sku"
                      value={form.sku}
                      onChange={handleChange}
                      placeholder="mis. FC-001"
                      required
                    />
                    {!isEdit && (
                      <button
                        type="button"
                        className="btn btn--outline btn--icon"
                        onClick={handleRegenerateSku}
                        disabled={skuLoading}
                        title="Buat ulang SKU otomatis"
                      >
                        <RefreshCw size={15} className={skuLoading ? "spin" : ""} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="condition_status">Status Kesiapan</label>
                  <select
                    id="condition_status"
                    name="condition_status"
                    value={
                      Number(form.stock_qty) <= 0
                        ? "Stok Kosong"
                        : getEffectiveConditionStatus(form.stock_qty, form.condition_status)
                    }
                    disabled={Number(form.stock_qty) <= 0}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, condition_status: e.target.value }))
                    }
                  >
                    {withCurrent(CONDITIONS, Number(form.stock_qty) <= 0 ? "Stok Kosong" : form.condition_status)
                      .filter((c) => c !== "Stok Habis")
                      .map((c) => (
                        <option
                          key={c}
                          value={c}
                          disabled={Number(form.stock_qty) > 0 && c === "Stok Kosong"}
                        >
                          {c}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="stock_qty">Stok (unit)</label>
                  <input
                    id="stock_qty"
                    name="stock_qty"
                    type="number"
                    min="0"
                    step="1"
                    value={form.stock_qty}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="specifications">Spesifikasi Teknis</label>
                <textarea
                  id="specifications"
                  name="specifications"
                  rows={5}
                  value={form.specifications}
                  onChange={handleChange}
                  placeholder="mis. STM32H743, 480 MHz, 2 MB flash…"
                />
              </div>
            </div>

            {/* Kolom kanan: Gambar Komponen */}
            <div className="field form-side">
              <label htmlFor="image_url">Gambar Komponen</label>
              <div className="image-picker">
                {form.image_url ? (
                  <div className="image-preview">
                    <img src={form.image_url} alt="Pratinjau komponen" />
                  </div>
                ) : (
                  <div className="image-placeholder">
                    <ImageIcon size={28} />
                    <span>Belum ada gambar dipilih</span>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  id="image_file"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                />

                <div className="image-picker-controls">
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={processingImg}
                  >
                    <Upload size={16} />
                    {processingImg ? "Memproses…" : "Pilih / Ambil Foto"}
                  </button>

                  {form.image_url && (
                    <button
                      type="button"
                      className="btn btn--danger btn--sm"
                      onClick={handleClearImage}
                      title="Hapus gambar"
                    >
                      <X size={15} /> Hapus
                    </button>
                  )}
                </div>

                <input
                  id="image_url"
                  name="image_url"
                  type="text"
                  value={isDataUrl ? "" : form.image_url}
                  onChange={handleChange}
                  placeholder={isDataUrl ? "Gambar dari perangkat dipilih" : "Atau tempel URL gambar (https://…)"}
                  disabled={isDataUrl}
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="form-error" role="alert">
              <AlertCircle size={16} /> {error}
            </div>
          )}

          <div className="form-actions">
            <button type="button" className="btn btn--outline" onClick={() => navigate(-1)} disabled={saving}>
              Batal
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving || processingImg}>
              <Save size={16} /> {saving ? "Menyimpan…" : isEdit ? "Simpan Perubahan" : "Simpan Komponen"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
