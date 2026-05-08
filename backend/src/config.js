import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: Number(process.env.PORT || 4000),
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || "",
  defaultCountry: process.env.DEFAULT_COUNTRY || "IN",
  requestDelayMs: Number(process.env.REQUEST_DELAY_MS || 2000),
  gridScanDelayMs: Number(process.env.GRID_SCAN_DELAY_MS || 3000),
  defaultProvider: process.env.DEFAULT_PROVIDER || "osm",
  schedulerIntervalMinutes: Number(process.env.SCHEDULER_INTERVAL_MINUTES || 30)
};
