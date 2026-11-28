import { useEffect, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, Save, AlertCircle } from "lucide-react";
import { api } from "../services/api";
import { useToast } from "../components/ToastContext";

// Sesuaikan dengan nilai yang diizinkan di tabel `flight_logs` (kalau ada CHECK constraint)
const STATUSES = ["Success", "Partial", "Failed"];

const getYearFromDate = (dateStr) => {
  const match = String(dateStr || "").match(/^(\d{4})/);
  return match ? match[1] : String(new Date().getFullYear());
};

const todayStr = new Date().toISOString().slice(0, 10);

const EMPTY_FORM = {
  mission_code: `TF-${getYearFromDate(todayStr)}-001`,
  airframe_name: "",
  component_id: "",
  flight_date: todayStr,
  location: "",
  duration_minutes: "",
  weather_condition: "",
  flight_status: STATUSES[0],
  evaluation_notes: "",
};

// Dipakai untuk 2 mode: /flight-logs/new (Create) dan /flight-logs/:id/edit (Update)
export default function FlightLogFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const { notify } = useToast();

  const [form, setForm] = useState(EMPTY_FORM);
  const [components, setComponents] = useState([]);
  const [airframes, setAirframes] = useState([]);
  // loading hanya untuk data log (edit) & kode misi — dropdown dimuat paralel dari cache
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const missionYear = getYearFromDate(form.flight_date);

  useEffect(() => {
    // Muat dropdown dari cache (tidak bloking, tidak ada spinner khusus)
    api.getComponents().then((comps) => setComponents(comps)).catch(() => {});
    api.getAirframes().then((afs) => setAirframes(afs)).catch(() => {});

    // Muat data log (edit) atau kode misi berikutnya (tambah)
    const third = isEdit
      ? api.getFlightLogById(id)
      : api.getNextMissionCode(getYearFromDate(todayStr));

    third
      .then((second) => {
        if (isEdit && second) {
          setForm({
            mission_code: second.mission_code ?? "",
            airframe_name: second.airframe_name ?? "",
            component_id: second.component_id ?? second.components?.id ?? "",
            flight_date: second.flight_date ? String(second.flight_date).slice(0, 10) : "",
            location: second.location ?? "",
            duration_minutes: second.duration_minutes ?? "",
            weather_condition: second.weather_condition ?? "",
            flight_status: second.flight_status ?? STATUSES[0],
            evaluation_notes: second.evaluation_notes ?? "",
          });
        } else if (!isEdit && second) {
          setForm((prev) => ({ ...prev, mission_code: second }));
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  // Perbarui urutan TF-TAHUN-XXX otomatis jika tahun pada tanggal uji berubah
  useEffect(() => {
    if (isEdit || loading) return;
    let active = true;
    api
      .getNextMissionCode(missionYear)
      .then((code) => {
        if (active && code) {
          setForm((prev) => ({ ...prev, mission_code: code }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [missionYear, isEdit, loading]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    if (!isEdit) {
      const selectedAf = airframes.find((af) => af.name === form.airframe_name);
      if (selectedAf && selectedAf.status !== "Active") {
        setError(
          `Airframe "${selectedAf.name}" berstatus ${selectedAf.status} dan tidak dapat digunakan untuk log terbang baru.`
        );
        setSaving(false);
        return;
      }
    }

    const payload = {
      mission_code: form.mission_code.trim(),
      airframe_name: form.airframe_name.trim(),
      component_id: form.component_id || null,
      flight_date: form.flight_date,
      location: form.location.trim(),
      duration_minutes: Number(form.duration_minutes),
      weather_condition: form.weather_condition.trim(),
      flight_status: form.flight_status,
      evaluation_notes: form.evaluation_notes.trim() || (isEdit ? "" : null),
    };

    // Optimistic navigate: langsung pindah halaman, API jalan di background
    if (isEdit) {
      if (location.state?.fromDetail) {
        navigate(-1);
      } else {
        navigate(`/flight-logs/${id}`, { replace: true });
      }
      api.updateFlightLog(id, payload)
        .then(() =>
          notify(`Perubahan log uji terbang ${payload.mission_code} berhasil disimpan.`)
        )
        .catch((err) =>
          notify(`Gagal menyimpan: ${err.message}`, "error")
        );
    } else {
      // Create: tetap di list supaya tidak blank (ID belum ada di cache)
      navigate("/flight-logs", { replace: true });
      api.createFlightLog(payload)
        .then(() =>
          notify(`Log uji terbang ${payload.mission_code} berhasil dicatat.`)
        )
        .catch((err) =>
          notify(`Gagal mencatat log: ${err.message}`, "error")
        );
    }
  };

  const statusOptions =
    form.flight_status && !STATUSES.includes(form.flight_status)
      ? [form.flight_status, ...STATUSES]
      : STATUSES;

  const hasCurrentAirframe =
    !form.airframe_name || airframes.some((af) => af.name === form.airframe_name);
  const activeAirframeCount = airframes.filter((af) => af.status === "Active").length;

  if (loading) {
    return (
      <div className="detail">
        <div className="state-box">
          <p>Memuat form…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="detail">
      <button type="button" className="detail-back" onClick={() => navigate(-1)}>
        <ArrowLeft size={18} /> Kembali
      </button>

      <section className="detail-section">
        <h2>{isEdit ? "Edit Log Uji Terbang" : "Tambah Log Uji Terbang"}</h2>

        <form className="form" onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="mission_code">
                Kode Misi <span className="req">*</span>
                <span className="field-hint"> (otomatis: TF-Tahun-Urutan)</span>
              </label>
              <input
                id="mission_code"
                name="mission_code"
                value={form.mission_code}
                readOnly
                required
              />
            </div>

            <div className="field">
              <label htmlFor="airframe_name">Nama Airframe <span className="req">*</span></label>
              <select
                id="airframe_name"
                name="airframe_name"
                value={form.airframe_name}
                onChange={handleChange}
                required
              >
                <option value="">
                  {airframes.length === 0
                    ? "— Belum ada airframe —"
                    : !isEdit && activeAirframeCount === 0
                    ? "— Tidak ada airframe Active —"
                    : "— Pilih airframe —"}
                </option>
                {!hasCurrentAirframe && (
                  <option value={form.airframe_name}>{form.airframe_name}</option>
                )}
                {airframes.map((af) => {
                  const isInactive = af.status !== "Active";
                  return (
                    <option
                      key={af.id}
                      value={af.name}
                      disabled={!isEdit && isInactive}
                    >
                      {af.name} ({af.airframe_type}
                      {isInactive ? ` · ${af.status}` : ""})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="field">
              <label htmlFor="flight_date">Tanggal Uji <span className="req">*</span></label>
              <input
                id="flight_date"
                name="flight_date"
                type="date"
                value={form.flight_date}
                onChange={handleChange}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="duration_minutes">Durasi (menit) <span className="req">*</span></label>
              <input
                id="duration_minutes"
                name="duration_minutes"
                type="number"
                min="0"
                step="1"
                value={form.duration_minutes}
                onChange={handleChange}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="location">Lokasi <span className="req">*</span></label>
              <input
                id="location"
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="mis. Lapangan Undip Tembalang"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="weather_condition">Cuaca &amp; Angin <span className="req">*</span></label>
              <input
                id="weather_condition"
                name="weather_condition"
                value={form.weather_condition}
                onChange={handleChange}
                placeholder="mis. Cerah, angin 8 km/jam"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="flight_status">Status Penerbangan</label>
              <select id="flight_status" name="flight_status" value={form.flight_status} onChange={handleChange}>
                {statusOptions.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="component_id">Komponen Utama Teruji</label>
              <select id="component_id" name="component_id" value={form.component_id} onChange={handleChange}>
                <option value="">— Tanpa komponen —</option>
                {components.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.sku} · {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="evaluation_notes">Catatan Evaluasi Pasca-Terbang</label>
            <textarea
              id="evaluation_notes"
              name="evaluation_notes"
              rows={4}
              value={form.evaluation_notes}
              onChange={handleChange}
              placeholder="Hasil uji, masalah yang ditemukan, rencana perbaikan…"
            />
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
            <button type="submit" className="btn btn--primary" disabled={saving}>
              <Save size={16} /> {saving ? "Menyimpan…" : isEdit ? "Simpan Perubahan" : "Simpan Log"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
