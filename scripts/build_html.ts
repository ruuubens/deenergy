import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  DEFAULT_POSTAL_CODE,
  EnergyChartsPayload,
  buildRows,
  getCetParts,
  renderHtml,
} from "../lib/signal.js";

function main(): void {
  const { values } = parseArgs({
    options: {
      input: { type: "string" },
      output: { type: "string" },
      "postal-code": { type: "string", default: DEFAULT_POSTAL_CODE },
      date: { type: "string", default: "" },
    },
  });

  if (!values.input || !values.output) {
    throw new Error("Both --input and --output arguments are required.");
  }

  const postalCode = values["postal-code"] || DEFAULT_POSTAL_CODE;
  const nowCet = getCetParts(new Date());
  const dateStr = values.date && /^\d{4}-\d{2}-\d{2}$/.test(values.date)
    ? values.date
    : nowCet.dateStr;

  const raw = fs.readFileSync(values.input, "utf-8");
  const payload = JSON.parse(raw) as EnergyChartsPayload;
  const rows = buildRows(payload, dateStr);
  const html = renderHtml(rows, postalCode, dateStr, nowCet.processedStr);

  fs.mkdirSync(path.dirname(values.output), { recursive: true });
  fs.writeFileSync(values.output, html, "utf-8");
}

main();
