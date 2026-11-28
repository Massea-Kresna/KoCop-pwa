export const COMPONENT_CATEGORIES = [
  "Flight Controller",
  "Companion Computer",
  "Telemetry",
  "Battery",
  "Frame",
  "Motor & Propulsion",
  "ESC",
  "Propeller",
  "GPS & Navigation",
  "Sensor & Payload",
  "Radio & RC",
  "Power Distribution",
  "Peripheral",
];

// ───── Batas realistis komponen per tipe airframe ─────
// Setiap kategori punya { min, max } per tipe airframe.
// min  = jumlah minimum slot yang harus terisi (0 = opsional)
// max  = jumlah maksimum baris dengan kategori tersebut
// Kalau kategori tidak disebutkan, default max = 2.

const DEFAULT_LIMITS = {
  "Flight Controller":   { min: 1, max: 1 },
  "Companion Computer":  { min: 0, max: 1 },
  Telemetry:             { min: 0, max: 1 },
  Battery:               { min: 1, max: 2 },
  Frame:                 { min: 1, max: 1 },
  "Motor & Propulsion":  { min: 4, max: 4 },
  ESC:                   { min: 1, max: 4 },   // 1 = 4-in-1 ESC, 4 = individual
  Propeller:             { min: 4, max: 4 },
  "GPS & Navigation":    { min: 0, max: 2 },
  "Sensor & Payload":    { min: 0, max: 4 },
  "Radio & RC":          { min: 1, max: 1 },
  "Power Distribution":  { min: 0, max: 1 },
  Peripheral:            { min: 0, max: 4 },
};

export const AIRFRAME_LIMITS = {
  Quadcopter: {
    ...DEFAULT_LIMITS,
    "Motor & Propulsion":  { min: 4, max: 4 },
    ESC:                   { min: 1, max: 4 },
    Propeller:             { min: 4, max: 4 },
  },
  Hexacopter: {
    ...DEFAULT_LIMITS,
    "Motor & Propulsion":  { min: 6, max: 6 },
    ESC:                   { min: 1, max: 6 },
    Propeller:             { min: 6, max: 6 },
  },
  VTOL: {
    ...DEFAULT_LIMITS,
    "Motor & Propulsion":  { min: 4, max: 8 },
    ESC:                   { min: 1, max: 8 },
    Propeller:             { min: 4, max: 8 },
  },
  "Fixed Wing": {
    ...DEFAULT_LIMITS,
    "Motor & Propulsion":  { min: 1, max: 2 },
    ESC:                   { min: 1, max: 2 },
    Propeller:             { min: 1, max: 2 },
  },
  FPV: {
    ...DEFAULT_LIMITS,
    "Motor & Propulsion":  { min: 4, max: 4 },
    ESC:                   { min: 1, max: 4 },
    Propeller:             { min: 4, max: 4 },
    "Sensor & Payload":    { min: 0, max: 2 }, // FPV camera built-in
  },
  Other: {
    ...DEFAULT_LIMITS,
    "Motor & Propulsion":  { min: 1, max: 8 },
    ESC:                   { min: 1, max: 8 },
    Propeller:             { min: 1, max: 8 },
    "Sensor & Payload":    { min: 0, max: 6 },
    Peripheral:            { min: 0, max: 6 },
  },
};

/** Ambil limit { min, max } untuk kategori pada tipe airframe tertentu */
export function getCategoryLimit(airframeType, category) {
  const typeLimits = AIRFRAME_LIMITS[airframeType] || AIRFRAME_LIMITS.Other;
  return typeLimits[category] || { min: 0, max: 2 };
}

/** Sinkronkan status kesiapan berdasarkan jumlah stok */
export function getEffectiveConditionStatus(stockQty, conditionStatus) {
  const qty = Number(stockQty) || 0;
  if (qty <= 0) return "Stok Kosong";
  if (
    !conditionStatus ||
    conditionStatus === "Stok Kosong" ||
    conditionStatus === "Stok Habis"
  ) {
    return "Ready";
  }
  return conditionStatus;
}

export const CATEGORY_SKU_PREFIX = {
  "Flight Controller": "FC",
  "Companion Computer": "CC",
  Telemetry: "TEL",
  Battery: "BAT",
  Frame: "FRM",
  "Motor & Propulsion": "MTR",
  ESC: "ESC",
  Propeller: "PRP",
  "GPS & Navigation": "GPS",
  "Sensor & Payload": "SNS",
  "Radio & RC": "RC",
  "Power Distribution": "PDB",
  Peripheral: "PER",
};

export function getCategoryPrefix(category) {
  if (CATEGORY_SKU_PREFIX[category]) return CATEGORY_SKU_PREFIX[category];
  const cleaned = (category || "CMP").replace(/[^A-Za-z]/g, "").toUpperCase();
  return cleaned.slice(0, 3) || "CMP";
}

export function getNameCode(name) {
  const cleaned = String(name || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return cleaned.slice(0, 3);
}

export function buildNextSku(category, existingItems = [], name = "") {
  const prefix = getCategoryPrefix(category);
  const nameCode = getNameCode(name);
  const base = nameCode ? `${prefix}-${nameCode}` : prefix;
  const baseUpper = `${base}-`.toUpperCase();

  let maxNum = 0;
  let matchCount = 0;

  for (const item of existingItems) {
    const sku = String(item?.sku || "").trim().toUpperCase();
    if (!sku.startsWith(baseUpper)) continue;
    matchCount += 1;
    const match = sku.match(/(\d+)$/);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }

  const nextNum = Math.max(maxNum, matchCount) + 1;
  return `${base}-${String(nextNum).padStart(3, "0")}`;
}
