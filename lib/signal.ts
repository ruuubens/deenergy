export const TIMEZONE = "Europe/Berlin";
export const DEFAULT_POSTAL_CODE = "80339";

export interface SignalMapping {
  label: string;
  desc: string;
  css: string;
}

export interface SignalRow {
  time: string;
  share: string;
  label: string;
  desc: string;
  css: string;
}

export interface EnergyChartsPayload {
  timestamps?: Array<number | string>;
  time?: Array<number | string>;
  unix_seconds?: Array<number | string>;
  share_renewables?: Array<number | null>;
  renewable_share?: Array<number | null>;
  share?: Array<number | null>;
  signal?: Array<number | null>;
  signals?: Array<number | null>;
}

export interface CetParts {
  dateStr: string;
  hour: number;
  minute: number;
  timeStr: string;
  processedStr: string;
}

export function mapSignal(value: number): SignalMapping {
  if (value === -1) {
    return { label: "Red", desc: "Grid congestion", css: "red" };
  }
  if (value === 0) {
    return { label: "Red", desc: "Low renewable share", css: "red" };
  }
  if (value === 1) {
    return { label: "Yellow", desc: "Average renewable share", css: "yellow" };
  }
  if (value === 2) {
    return { label: "Green", desc: "High renewable share", css: "green" };
  }
  return { label: "Unknown", desc: "No mapping available", css: "" };
}

export function getCetParts(date: Date): CetParts {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZoneName: "short",
  });

  const parts = fmt.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }

  const year = map.year;
  const month = map.month;
  const day = map.day;
  const hourNum = Number(map.hour) % 24;
  const hour = String(hourNum).padStart(2, "0");
  const minute = map.minute;
  const second = map.second;
  const tzName = map.timeZoneName || "CET";

  return {
    dateStr: `${year}-${month}-${day}`,
    hour: hourNum,
    minute: Number(minute),
    timeStr: `${hour}:${minute}`,
    processedStr: `${year}-${month}-${day} ${hour}:${minute}:${second} ${tzName}`,
  };
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildRows(payload: EnergyChartsPayload, targetDateStr: string): SignalRow[] {
  const times = payload.timestamps ?? payload.time ?? payload.unix_seconds ?? [];
  const shares = payload.share_renewables ?? payload.renewable_share ?? payload.share ?? [];
  const signals = payload.signal ?? payload.signals ?? [];

  if (!times.length || !signals.length || !shares.length) {
    throw new Error("Missing expected fields in API response.");
  }

  const rows: SignalRow[] = [];
  for (let i = 0; i < times.length; i++) {
    let rawTime = Number(times[i]);
    if (!Number.isFinite(rawTime)) {
      continue;
    }
    if (String(Math.trunc(rawTime)).length === 10) {
      rawTime = rawTime * 1000;
    }

    const dt = new Date(rawTime);
    if (Number.isNaN(dt.getTime())) {
      continue;
    }

    const cet = getCetParts(dt);
    if (cet.dateStr !== targetDateStr) {
      continue;
    }
    if (cet.hour < 8 || cet.hour > 23) {
      continue;
    }

    const shareVal = i < shares.length ? shares[i] : null;
    const signalVal = i < signals.length ? signals[i] : null;
    if (shareVal == null || signalVal == null) {
      continue;
    }

    const { label, desc, css } = mapSignal(Number(signalVal));
    rows.push({
      time: cet.timeStr,
      share: Number(shareVal).toFixed(1),
      label,
      desc,
      css,
    });
  }

  return rows;
}

export function renderHtml(
  rows: SignalRow[],
  postalCode: string,
  dateStr: string,
  processedStr: string,
  errorMessage?: string
): string {
  const safePostalCode = escapeHtml(postalCode);
  const title = `Renewable share of electricity (${escapeHtml(dateStr)}) - München (${safePostalCode}) Germany`;
  const status = errorMessage
    ? escapeHtml(errorMessage)
    : rows.length === 0
      ? "No rows for today 08:00-23:00 CET."
      : "Showing today's values between 08:00 and 23:00 CET.";

  const rowsBlock = rows
    .map((row) => {
      const cls = row.css ? ` class="${escapeHtml(row.css)}"` : "";
      return `<tr${cls}><td>${escapeHtml(row.time)}</td><td>${escapeHtml(row.share)}</td><td>${escapeHtml(row.label)}</td><td>${escapeHtml(row.desc)}</td></tr>`;
    })
    .join("\n      ");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 20px; }
    h1 { font-size: 1.4rem; }
    table { border-collapse: collapse; width: 100%; margin-top: 16px; }
    th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: center; }
    th { background: #f2f2f2; }
    .red { background-color: #fdd; }
    .yellow { background-color: #fffae0; }
    .green { background-color: #e4f8e4; }
    #status { margin-top: 10px; font-size: 0.9rem; color: #555; }
    #processed-at { margin-top: 10px; font-size: 0.85rem; color: #888; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <div id="status">${status}</div>
  <table>
    <thead>
      <tr>
        <th>Time (CET)</th>
        <th>Renewable Share (%)</th>
        <th>Signal</th>
        <th>Signal Description</th>
      </tr>
    </thead>
    <tbody>
      ${rowsBlock}
    </tbody>
  </table>
  <div id="processed-at">Processed at: ${escapeHtml(processedStr)}</div>
</body>
</html>
`;
}
