import { buildNextSku } from "../constants/categories";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

// Helper untuk request yang mengirim body JSON (POST / PUT / DELETE)
async function request(path, method, body, fallbackMessage) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.message || fallbackMessage);
    err.status = res.status;
    if (json.airframes) err.airframes = json.airframes;
    throw err;
  }
  return json.data ?? json;
}

async function parseJsonSafe(res) {
  return res.json().catch(() => ({}));
}

export const api = {
  async getComponents(category = "") {
    const query = category && category !== "All" ? `?category=${encodeURIComponent(category)}` : "";
    const res = await fetch(`${BASE_URL}/api/components${query}`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Gagal memuat data komponen (HTTP ${res.status})`);
    return json.data;
  },

  async getComponentById(id) {
    const res = await fetch(`${BASE_URL}/api/components/${id}`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Komponen tidak ditemukan (HTTP ${res.status})`);
    return json.data;
  },

  async getNextSku(category, name = "") {
    try {
      const params = new URLSearchParams({ category: category || "", name: name || "" });
      const res = await fetch(`${BASE_URL}/api/components/next-sku?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        const sku = json?.data?.sku ?? json?.sku;
        if (sku) return sku;
      }
    } catch {
      // Fallback ke perhitungan lokal dari daftar komponen
    }
    const items = await this.getComponents(category);
    return buildNextSku(category, items, name);
  },

  async getFlightLogs() {
    const res = await fetch(`${BASE_URL}/api/flight-logs`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Gagal memuat log uji terbang (HTTP ${res.status})`);
    return json.data;
  },

  async getFlightLogById(id) {
    const res = await fetch(`${BASE_URL}/api/flight-logs/${id}`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Log uji terbang tidak ditemukan (HTTP ${res.status})`);
    return json.data;
  },

  async getNextMissionCode(year) {
    const safeYear = /^\d{4}$/.test(String(year || ""))
      ? String(year)
      : String(new Date().getFullYear());
    const prefix = `TF-${safeYear}-`;

    try {
      const res = await fetch(
        `${BASE_URL}/api/flight-logs/next-mission-code?year=${encodeURIComponent(safeYear)}`
      );
      if (res.ok) {
        const json = await res.json();
        const code = json?.data?.mission_code ?? json?.mission_code;
        if (code) return code;
      }
    } catch {
      // Fallback ke perhitungan lokal dari daftar log
    }

    const logs = await this.getFlightLogs();
    let maxNum = 0;
    let matchCount = 0;
    for (const log of logs) {
      const code = String(log?.mission_code || "").trim().toUpperCase();
      if (!code.startsWith(prefix)) continue;
      matchCount += 1;
      const match = code.match(/(\d+)$/);
      if (match) {
        const num = Number.parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }
    const nextNum = Math.max(maxNum, matchCount) + 1;
    return `${prefix}${String(nextNum).padStart(3, "0")}`;
  },

  // ---------------- CREATE / UPDATE / DELETE : Components ----------------
  createComponent(payload) {
    return request("/api/components", "POST", payload, "Gagal menambah komponen");
  },

  updateComponent(id, payload) {
    return request(`/api/components/${id}`, "PUT", payload, "Gagal memperbarui komponen");
  },

  deleteComponent(id) {
    return request(`/api/components/${id}`, "DELETE", null, "Gagal menghapus komponen");
  },

  // ---------------- CREATE / UPDATE / DELETE : Airframes ----------------
  async getAirframes() {
    const res = await fetch(`${BASE_URL}/api/airframes`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Gagal memuat data airframe (HTTP ${res.status})`);
    return json.data;
  },

  async getAirframeById(id) {
    const res = await fetch(`${BASE_URL}/api/airframes/${id}`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Airframe tidak ditemukan (HTTP ${res.status})`);
    return json.data;
  },

  createAirframe(payload) {
    return request("/api/airframes", "POST", payload, "Gagal menambah airframe");
  },

  updateAirframe(id, payload) {
    return request(`/api/airframes/${id}`, "PUT", payload, "Gagal memperbarui airframe");
  },

  deleteAirframe(id) {
    return request(`/api/airframes/${id}`, "DELETE", null, "Gagal menghapus airframe");
  },

  // ---------------- CREATE / UPDATE / DELETE : Flight Logs ----------------
  createFlightLog(payload) {
    return request("/api/flight-logs", "POST", payload, "Gagal menambah log uji terbang");
  },

  updateFlightLog(id, payload) {
    return request(`/api/flight-logs/${id}`, "PUT", payload, "Gagal memperbarui log uji terbang");
  },

  deleteFlightLog(id) {
    return request(`/api/flight-logs/${id}`, "DELETE", null, "Gagal menghapus log uji terbang");
  },
};