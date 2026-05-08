import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import {
  startCrawl,
  getRunState,
  startContinuousCrawl,
  stopContinuousCrawl
} from "./crawler.js";
import { readVenues } from "./storage.js";
import { buildExcelBuffer } from "./exporter.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/runs/status", (_req, res) => {
  res.json(getRunState());
});

app.post("/api/runs/start", async (req, res) => {
  const { query, location, depth, radiusMeters, provider } = req.body || {};
  if (!location) {
    return res.status(400).json({ error: "location is required" });
  }

  startCrawl({ query, location, depth, radiusMeters, provider }).catch(() => {
    // The crawl function stores failure state; this keeps route non-blocking.
  });

  return res.json({ accepted: true });
});

app.post("/api/runs/continuous/start", (req, res) => {
  const { query, location, depth, radiusMeters, provider, intervalMinutes } = req.body || {};
  if (!location) {
    return res.status(400).json({ error: "location is required" });
  }

  const payload = { query, location, depth, radiusMeters, provider };
  startContinuousCrawl(payload, intervalMinutes);

  startCrawl(payload).catch(() => {
    // Errors are reflected in run status.
  });

  return res.json({ accepted: true, mode: "continuous" });
});

app.post("/api/runs/continuous/stop", (_req, res) => {
  stopContinuousCrawl();
  return res.json({ stopped: true });
});

app.get("/api/providers", (_req, res) => {
  res.json({
    defaultProvider: config.defaultProvider,
    providers: ["osm", "google"],
    googleConfigured: Boolean(config.googleMapsApiKey)
  });
});

app.get("/api/venues", async (_req, res) => {
  const venues = await readVenues();
  res.json({ count: venues.length, venues });
});

app.get("/api/export.xlsx", async (_req, res) => {
  const venues = await readVenues();
  const buffer = await buildExcelBuffer(venues);
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="venues-${Date.now()}.xlsx"`
  );
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.send(Buffer.from(buffer));
});

app.listen(config.port, () => {
  console.log(`Venue crawler running on http://localhost:${config.port}`);
});
