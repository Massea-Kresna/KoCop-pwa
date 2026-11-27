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
