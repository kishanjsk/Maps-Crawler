import fs from "node:fs/promises";
import path from "node:path";

const dataFile = path.join(process.cwd(), "data", "venues.json");

function normalizeText(value) {
  return (value || "")
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function dedupKey(item) {
  return [
    normalizeText(item.venueName),
    normalizeText(item.areaLocation),
    normalizeText(item.ownerContact)
  ].join("|");
}

async function ensureFile() {
  try {
    await fs.access(dataFile);
  } catch {
    await fs.mkdir(path.dirname(dataFile), { recursive: true });
    await fs.writeFile(dataFile, "[]", "utf-8");
  }
}

export async function readVenues() {
  await ensureFile();
  const raw = await fs.readFile(dataFile, "utf-8");
  return JSON.parse(raw);
}

export async function upsertVenues(items) {
  const existing = await readVenues();
  const index = new Map(existing.map((item) => [dedupKey(item), item]));

  for (const item of items) {
    const key = dedupKey(item);
    if (!index.has(key)) {
      index.set(key, item);
    }
  }

  const merged = Array.from(index.values());
  await fs.writeFile(dataFile, JSON.stringify(merged, null, 2), "utf-8");

  return {
    inserted: merged.length - existing.length,
    total: merged.length
  };
}
