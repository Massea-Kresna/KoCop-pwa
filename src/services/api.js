import { buildNextSku } from "../constants/categories";
import { queryCache } from "./queryCache";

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

function resolveImageUrl(url) {
  if (!url || typeof url !== "string") return url;
  if (url.startsWith("/api/")) return `${BASE_URL}${url}`;
  return url;
}

function normalizeComponent(item) {
  if (!item) return item;
  return { ...item, image_url: resolveImageUrl(item.image_url) };
}

export const api = {
  fetchComponentsRaw: async (category = "") => {
    const query = category && category !== "All" ? `?category=${encodeURIComponent(category)}` : "";
    const res = await fetch(`${BASE_URL}/api/components${query}`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Gagal memuat data komponen (HTTP ${res.status})`);
    return Array.isArray(json.data) ? json.data.map(normalizeComponent) : json.data;
  },

  getComponents(category = "", opts = {}) {
    const cat = category || "All";
    return queryCache.fetch(`components:${cat}`, () => this.fetchComponentsRaw(cat), opts);
  },

  fetchComponentByIdRaw: async (id) => {
    const res = await fetch(`${BASE_URL}/api/components/${id}`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Komponen tidak ditemukan (HTTP ${res.status})`);
    return normalizeComponent(json.data);
  },

  getComponentById(id, opts = {}) {
    return queryCache.fetch(`component:${id}`, () => this.fetchComponentByIdRaw(id), opts);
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

  fetchFlightLogsRaw: async () => {
    const res = await fetch(`${BASE_URL}/api/flight-logs`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Gagal memuat log uji terbang (HTTP ${res.status})`);
    return json.data;
  },

  getFlightLogs(opts = {}) {
    return queryCache.fetch("flight-logs", () => this.fetchFlightLogsRaw(), opts);
  },

  fetchFlightLogByIdRaw: async (id) => {
    const res = await fetch(`${BASE_URL}/api/flight-logs/${id}`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Log uji terbang tidak ditemukan (HTTP ${res.status})`);
    return json.data;
  },

  getFlightLogById(id, opts = {}) {
    return queryCache.fetch(`flight-log:${id}`, () => this.fetchFlightLogByIdRaw(id), opts);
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
  async createComponent(payload) {
    const data = await request("/api/components", "POST", payload, "Gagal menambah komponen");
    queryCache.invalidate(["components", "component:", "airframes", "airframe:"]);
    return data;
  },

  async updateComponent(id, payload) {
    const data = await request(`/api/components/${id}`, "PUT", payload, "Gagal memperbarui komponen");
    queryCache.invalidate(["components", "component", "airframes", "airframe"]);
    return data;
  },

  async deleteComponent(id) {
    const data = await request(`/api/components/${id}`, "DELETE", null, "Gagal menghapus komponen");
    queryCache.invalidate(["components", "component", "airframes", "airframe"]);
    return data;
  },

  // ---------------- CREATE / UPDATE / DELETE : Airframes ----------------
  fetchAirframesRaw: async () => {
    const res = await fetch(`${BASE_URL}/api/airframes`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Gagal memuat data airframe (HTTP ${res.status})`);
    return json.data;
  },

  getAirframes(opts = {}) {
    return queryCache.fetch("airframes", () => this.fetchAirframesRaw(), opts);
  },

  fetchAirframeByIdRaw: async (id) => {
    const res = await fetch(`${BASE_URL}/api/airframes/${id}`);
    const json = await parseJsonSafe(res);
    if (!res.ok) throw new Error(json.message || `Airframe tidak ditemukan (HTTP ${res.status})`);
    return json.data;
  },

  getAirframeById(id, opts = {}) {
    return queryCache.fetch(`airframe:${id}`, () => this.fetchAirframeByIdRaw(id), opts);
  },

  async createAirframe(payload) {
    const data = await request("/api/airframes", "POST", payload, "Gagal menambah airframe");
    queryCache.invalidate(["airframes", "airframe", "components", "component", "flight-logs", "flight-log",]);
    return data;
  },

  async updateAirframe(id, payload) {
    const data = await request(`/api/airframes/${id}`, "PUT", payload, "Gagal memperbarui airframe");
    queryCache.invalidate(["airframes", "airframe", "components", "component", "flight-logs", "flight-log",]);
    return data;
  },

  async deleteAirframe(id) {
    const data = await request(`/api/airframes/${id}`, "DELETE", null, "Gagal menghapus airframe");
    queryCache.invalidate(["airframes", "airframe", "components", "component", "flight-logs", "flight-log",]);
    return data;
  },

  // ---------------- CREATE / UPDATE / DELETE : Flight Logs ----------------
  async createFlightLog(payload) {
    const data = await request("/api/flight-logs", "POST", payload, "Gagal menambah log uji terbang");
    queryCache.invalidate(["flight-logs", "flight-log:", "airframes", "airframe:"]);
    return data;
  },

  async updateFlightLog(id, payload) {
    const data = await request(`/api/flight-logs/${id}`, "PUT", payload, "Gagal memperbarui log uji terbang");
    queryCache.invalidate(["flight-logs", "flight-log:", "airframes", "airframe:"]);
    return data;
  },

  async deleteFlightLog(id) {
    const data = await request(`/api/flight-logs/${id}`, "DELETE", null, "Gagal menghapus log uji terbang");
    queryCache.invalidate(["flight-logs", "flight-log:", "airframes", "airframe:"]);
    return data;
  },
};
