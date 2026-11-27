import express from "express";
import {
  DEFAULT_POSTAL_CODE,
  EnergyChartsPayload,
  buildRows,
  getCetParts,
  renderHtml,
} from "./lib/signal.js";

const app = express();
const PORT = 3000;
const HOST = "0.0.0.0";

async function fetchSignalPayload(postalCode: string): Promise<EnergyChartsPayload> {
  const apiUrl = `https://api.energy-charts.info/signal?country=de&postal_code=${encodeURIComponent(postalCode)}`;
  const resp = await fetch(apiUrl, { signal: AbortSignal.timeout(10000) });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  return (await resp.json()) as EnergyChartsPayload;
}

app.get("/api/signal", async (req, res) => {
  const postalCode =
    typeof req.query.postal_code === "string" && /^\d{5}$/.test(req.query.postal_code)
      ? req.query.postal_code
      : DEFAULT_POSTAL_CODE;

  try {
    const payload = await fetchSignalPayload(postalCode);
    res.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(502).json({ error: `Fetch failed: ${message}` });
  }
});

app.get(["/", "/de_renewable_signal.html", "/index.html"], async (req, res) => {
  const postalCode =
    typeof req.query.postal_code === "string" && /^\d{5}$/.test(req.query.postal_code)
      ? req.query.postal_code
      : DEFAULT_POSTAL_CODE;

  const now = new Date();
  const nowCet = getCetParts(now);
  const dateParam = typeof req.query.date === "string" ? req.query.date : "";
  const targetDateStr = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : nowCet.dateStr;

  try {
    const payload = await fetchSignalPayload(postalCode);
    const rows = buildRows(payload, targetDateStr);
    const html = renderHtml(rows, postalCode, targetDateStr, nowCet.processedStr);
    res.type("html").send(html);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const html = renderHtml(
      [],
      postalCode,
      targetDateStr,
      nowCet.processedStr,
      `Data unavailable now, check again later. (${message})`
    );
    res.type("html").send(html);
  }
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
