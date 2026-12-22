import type {
  RescuerAnalyticsDto,
  RescuerAnalyticsRange,
} from "./rescues.types.ts";

export interface RescuerAnalyticsReportPdfInput {
  from: Date;
  to: Date;
  generatedBy: string | null;
  generatedAt: Date;
  data: RescuerAnalyticsDto;
}

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const AVERAGE_CHAR_WIDTH = 0.52;

function ascii(value: string): string {
  return value
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u2192/g, "->")
    .replace(/\u00B7/g, "-")
    .replace(/[^\x20-\x7E]/g, " ");
}

function escapePdf(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? value.toLocaleString("en-US") : value.toFixed(1);
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatHours(value: number): string {
  if (value <= 0) return "no recorded time";
  if (value < 1) return `${Math.round(value * 60)} minutes`;
  if (value < 24) return `${value.toFixed(1)} hours`;
  return `${(value / 24).toFixed(1)} days`;
}

class PdfBuilder {
  private pages: string[][] = [[]];
  private y = PAGE_HEIGHT - MARGIN;

  private commands(): string[] {
    return this.pages[this.pages.length - 1]!;
  }

  private newPage(): void {
    this.pages.push([]);
    this.y = PAGE_HEIGHT - MARGIN;
  }

  private ensure(height: number): void {
    if (this.y - height < MARGIN) this.newPage();
  }

  private wrap(text: string, size: number, bold: boolean, width = CONTENT_WIDTH): string[] {
    const factor = AVERAGE_CHAR_WIDTH * (bold ? 1.06 : 1);
    const maxChars = Math.max(8, Math.floor(width / (size * factor)));
    const lines: string[] = [];
    for (const paragraph of ascii(text).split("\n")) {
      const words = paragraph.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        lines.push("");
        continue;
      }
      let current = "";
      for (const word of words) {
        if (!current) {
          current = word;
        } else if (`${current} ${word}`.length <= maxChars) {
          current = `${current} ${word}`;
        } else {
          lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
    }
    return lines;
  }

  textLine(
    text: string,
    options: { size?: number; bold?: boolean; indent?: number; color?: string } = {},
  ): void {
    const size = options.size ?? 10;
    const bold = options.bold ?? false;
    const indent = options.indent ?? 0;
    const leading = size * 1.45;
    this.ensure(leading);
    this.y -= leading;
    const color = options.color ?? "0.12 0.16 0.14";
    this.commands().push(
      `BT ${color} rg /${bold ? "F2" : "F1"} ${size} Tf 1 0 0 1 ${(MARGIN + indent).toFixed(2)} ${this.y.toFixed(2)} Tm (${escapePdf(ascii(text))}) Tj ET`,
    );
  }

  paragraph(
    text: string,
    options: { size?: number; bold?: boolean; indent?: number; gapAfter?: number } = {},
  ): void {
    const size = options.size ?? 10;
    const bold = options.bold ?? false;
    const indent = options.indent ?? 0;
    const lines = this.wrap(text, size, bold);
    for (const line of lines) {
      this.textLine(line, { size, bold, indent });
    }
    this.y -= options.gapAfter ?? size * 0.6;
  }

  heading(text: string): void {
    this.ensure(34);
    this.y -= 10;
    this.paragraph(text, { size: 13, bold: true, gapAfter: 4 });
  }

  rule(): void {
    this.ensure(8);
    this.y -= 6;
    this.commands().push(
      `0.85 0.87 0.86 RG 0.6 w ${MARGIN.toFixed(2)} ${this.y.toFixed(2)} m ${(PAGE_WIDTH - MARGIN).toFixed(2)} ${this.y.toFixed(2)} l S`,
    );
    this.y -= 4;
  }

  table(headers: string[], rows: string[][], fractions: number[]): void {
    if (rows.length === 0) return;
    const size = 8;
    const rowHeight = 13;
    const columns = fractions.map((fraction) => fraction * CONTENT_WIDTH);
    const cells = (row: string[], bold: boolean) =>
      row.map((cell, index) => {
        const maxChars = Math.max(
          4,
          Math.floor(columns[index]! / (size * AVERAGE_CHAR_WIDTH * (bold ? 1.06 : 1))),
        );
        let value = ascii(cell);
        if (value.length > maxChars) value = `${value.slice(0, maxChars - 1)}.`;
        return escapePdf(value);
      });

    const paint = (row: string[], bold: boolean) => {
      this.ensure(rowHeight);
      this.y -= rowHeight;
      const values = cells(row, bold);
      const commands = values.map((value, index) => {
        const x = MARGIN + columns.slice(0, index).reduce((total, width) => total + width, 0);
        const color = bold ? "0.25 0.28 0.26" : "0.35 0.39 0.37";
        return `BT ${color} rg /${bold ? "F2" : "F1"} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${this.y.toFixed(2)} Tm (${value}) Tj ET`;
      });
      this.commands().push(...commands);
    };

    paint(headers, true);
    this.rule();
    for (const row of rows) paint(row, false);
    this.y -= 8;
  }

  pageNumber(label: string): void {
    const total = this.pages.length;
    for (let index = 0; index < total; index += 1) {
      const y = 24;
      const content = `BT 0.5 0.53 0.51 rg /F1 8 Tf 1 0 0 1 ${MARGIN.toFixed(2)} ${y} Tm (${escapePdf(ascii(`${label}  |  Page ${index + 1} of ${total}`))}) Tj ET`;
      this.pages[index]!.push(content);
    }
  }

  build(): Uint8Array {
    const objects: string[] = [];
    const pageObjectIds: number[] = [];
    const firstPageId = 5;

    const pageContents = this.pages.map((commands, index) => {
      const pageId = firstPageId + index * 2;
      pageObjectIds.push(pageId);
      return { pageId, contentId: pageId + 1, stream: commands.join("\n") };
    });

    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objects[2] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjectIds.length} >>`;
    objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";

    for (const page of pageContents) {
      objects[page.pageId] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${page.contentId} 0 R >>`;
      objects[page.contentId] =
        `<< /Length ${page.stream.length} >>\nstream\n${page.stream}\nendstream`;
    }

    let pdf = "%PDF-1.4\n";
    const offsets: number[] = [];
    for (let id = 1; id < objects.length; id += 1) {
      offsets[id] = pdf.length;
      pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
    }
    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objects.length; id += 1) {
      pdf += `${String(offsets[id]!).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

    const bytes = new Uint8Array(pdf.length);
    for (let index = 0; index < pdf.length; index += 1) {
      bytes[index] = pdf.charCodeAt(index) & 0xff;
    }
    return bytes;
  }
}

const RANGE_LABELS: Record<RescuerAnalyticsRange, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "12m": "Last 12 months",
  all: "All time",
};

function joinSlices(slices: Array<{ label: string; value: number }>): string {
  const parts = slices
    .filter((slice) => slice.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((slice) => `${slice.label} (${formatNumber(slice.value)})`);
  return parts.length > 0 ? parts.join(", ") : "no recorded cases";
}

function deltaText(label: string, change: number, unit = ""): string {
  if (change === 0) return `${label} stayed unchanged versus the previous period`;
  return `${label} ${change > 0 ? "rose" : "fell"} by ${Math.abs(change)}${unit} versus the previous period`;
}

export function renderRescuerAnalyticsReportPdf(
  input: RescuerAnalyticsReportPdfInput,
): Uint8Array {
  const { data } = input;
  const { kpis, deltas } = data;
  const pdf = new PdfBuilder();
  const fromLabel = formatDate(input.from);
  const toLabel = formatDate(input.to);

  pdf.paragraph("FurRescue Rescuer Performance Report", { size: 19, bold: true, gapAfter: 2 });
  pdf.paragraph("All data - personal rescue analytics article", { size: 12, bold: true, gapAfter: 6 });
  pdf.paragraph(
    `Reporting period: ${fromLabel} to ${toLabel}  |  Range: ${RANGE_LABELS[data.filters.range]}  |  Generated: ${formatDate(input.generatedAt)}${input.generatedBy ? `  |  Prepared for: ${input.generatedBy}` : ""}`,
    { size: 9, gapAfter: 4 },
  );
  pdf.rule();

  pdf.heading("Executive overview");
  pdf.paragraph(
    `During this reporting period, ${formatNumber(kpis.assigned)} rescue assignments were dispatched to you and ${formatNumber(kpis.completed)} were completed, producing a completion rate of ${formatNumber(kpis.completionRate)}%. At the close of the period, ${formatNumber(kpis.active)} assignments were still active. ${formatNumber(kpis.failed)} cases failed and ${formatNumber(kpis.declined)} were declined. You recorded ${formatNumber(kpis.animalsRescued)} animals rescued across ${formatNumber(kpis.activeBarangays)} barangays.`,
  );
  pdf.paragraph(
    `Your average response time from report submission to arrival was ${formatHours(kpis.avgResponseHours)}, and the average time from assignment to completion was ${formatHours(kpis.avgCompletionHours)}. Compared with the previous period of equal length, ${deltaText("assignments", deltas.assigned)}, ${deltaText("completed rescues", deltas.completed)}, ${deltaText("completion rate", deltas.completionRate, " percentage points")}, and ${deltaText("average response time", deltas.avgResponseHours, " hours")}.`,
  );

  pdf.heading("Case outcomes and workload");
  pdf.paragraph(
    `Assignment outcomes breakdown: ${joinSlices([
      { label: "Completed", value: kpis.completed },
      { label: "Active", value: kpis.active },
      { label: "Failed", value: kpis.failed },
      { label: "Declined", value: kpis.declined },
    ])}. The status mix shows ${joinSlices(data.statusMix)}.`,
  );
  const busiest = [...data.activity].sort((a, b) => b.assigned - a.assigned)[0];
  const totalAssignedInSeries = data.activity.reduce((sum, row) => sum + row.assigned, 0);
  const totalCompletedInSeries = data.activity.reduce((sum, row) => sum + row.completed, 0);
  pdf.paragraph(
    busiest && busiest.assigned > 0
      ? `Across the activity timeline, ${formatNumber(totalAssignedInSeries)} assignments were dispatched and ${formatNumber(totalCompletedInSeries)} completions were logged. The busiest period was ${busiest.fullLabel}, with ${formatNumber(busiest.assigned)} assignments and ${formatNumber(busiest.completed)} completions.`
      : "No assignment activity was recorded in the selected period.",
  );

  pdf.heading("Urgency and species handled");
  pdf.paragraph(
    `Reports handled by urgency level: ${joinSlices(data.urgencyMix)}. High and critical cases demand the fastest response and should be prioritized when dispatch volume rises.`,
  );
  pdf.paragraph(
    `By species, your cases were: ${joinSlices(data.speciesMix)}.`,
  );

  pdf.heading("Coverage by barangay");
  if (data.barangayTable.length === 0) {
    pdf.paragraph("No barangay activity was recorded for this period.");
  } else {
    const top = data.barangayTable[0]!;
    const slowest = [...data.barangayTable].sort(
      (a, b) => b.avgResponseHours - a.avgResponseHours,
    )[0]!;
    pdf.paragraph(
      `Your assignments came from ${formatNumber(data.barangayTable.length)} barangays. ${top.barangay} accounted for the highest volume with ${formatNumber(top.assigned)} assignments and a ${formatNumber(top.completionRate)}% completion rate. ${slowest.avgResponseHours > 0 ? `${slowest.barangay} had the longest average response time at ${formatHours(slowest.avgResponseHours)}.` : "Response times were not recorded for these areas."}`,
    );
    pdf.table(
      ["Barangay", "Assigned", "Completed", "Completion %", "Avg response (h)"],
      data.barangayTable.map((row) => [
        row.barangay,
        formatNumber(row.assigned),
        formatNumber(row.completed),
        formatNumber(row.completionRate),
        formatNumber(row.avgResponseHours),
      ]),
      [0.32, 0.15, 0.17, 0.18, 0.18],
    );
  }

  pdf.heading("Recent assignments");
  if (data.recent.length === 0) {
    pdf.paragraph("No assignments were recorded in this period.");
  } else {
    pdf.paragraph(
      "The table below lists the most recent assignments included in this report for audit and follow-up.",
    );
    pdf.table(
      ["Report", "Status", "Urgency", "Species", "Barangay", "Assigned"],
      data.recent.map((row) => [
        row.reportCode,
        row.status.replace(/_/g, " "),
        row.urgency,
        row.species,
        row.barangay ?? "Location shared",
        row.assignedAt.slice(0, 10),
      ]),
      [0.2, 0.17, 0.14, 0.13, 0.22, 0.14],
    );
  }

  pdf.paragraph(
    "This report was generated automatically from FurRescue operations data and reflects only assignments dispatched to the signed-in rescuer. Figures may change as open cases are updated.",
    { size: 8, gapAfter: 0 },
  );

  pdf.pageNumber("FurRescue Rescuer Performance Report");
  return pdf.build();
}
