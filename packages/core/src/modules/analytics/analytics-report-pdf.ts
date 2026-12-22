import type { GeneratedReportKind } from "../../generated/prisma/enums.ts";
import type {
  AnalyticsDashboardDto,
  AnalyticsSlice,
} from "./analytics.types.ts";

export interface AnalyticsReportPdfInput {
  kind: GeneratedReportKind;
  from: Date;
  to: Date;
  generatedBy: string | null;
  generatedAt: Date;
  dashboard: AnalyticsDashboardDto;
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

function deltaText(label: string, change: number): string {
  if (change === 0) return `${label} was unchanged versus the previous period`;
  return `${label} ${change > 0 ? "increased" : "decreased"} by ${Math.abs(change)} versus the previous period`;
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

  paragraph(text: string, options: { size?: number; bold?: boolean; indent?: number; gapAfter?: number } = {}): void {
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
      return {
        pageId,
        contentId: pageId + 1,
        stream: commands.join("\n"),
      };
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

const KIND_TITLES: Record<GeneratedReportKind, string> = {
  all: "All data - complete analytics summary",
  adoption_trends: "Adoption trends",
  rescue_efficiency: "Rescue efficiency",
  geographic_distribution: "Geographic distribution",
  health_summary: "Health summary",
};

function joinSlices(slices: AnalyticsSlice[]): string {
  const parts = slices
    .filter((slice) => slice.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((slice) => `${slice.label} (${formatNumber(slice.value)})`);
  return parts.length > 0 ? parts.join(", ") : "no recorded cases";
}

function topBarangays(rows: Array<{ barangay: string; reports: number }>, count = 3): string {
  const top = [...rows].sort((a, b) => b.reports - a.reports).slice(0, count);
  if (top.length === 0) return "No barangay recorded activity in this period.";
  return top.map((row) => `${row.barangay} (${formatNumber(row.reports)})`).join(", ");
}

export function renderAnalyticsReportPdf(input: AnalyticsReportPdfInput): Uint8Array {
  const { dashboard, kind } = input;
  const { overview, adoptions, rescues, geography } = dashboard;
  const pdf = new PdfBuilder();
  const fromLabel = formatDate(input.from);
  const toLabel = formatDate(input.to);
  const include = (section: GeneratedReportKind) => kind === "all" || kind === section;

  pdf.paragraph("FurRescue Analytics Report", { size: 20, bold: true, gapAfter: 2 });
  pdf.paragraph(KIND_TITLES[kind], { size: 12, bold: true, gapAfter: 6 });
  pdf.paragraph(
    `Reporting period: ${fromLabel} to ${toLabel}  |  Generated: ${formatDate(input.generatedAt)}${input.generatedBy ? `  |  Prepared by: ${input.generatedBy}` : ""}`,
    { size: 9, gapAfter: 4 },
  );
  pdf.rule();

  pdf.heading("Executive overview");
  pdf.paragraph(
    `Between ${fromLabel} and ${toLabel}, FurRescue recorded ${formatNumber(overview.reportsReceived)} animal reports across ${formatNumber(overview.activeBarangays)} active barangays. A total of ${formatNumber(overview.animalsAdopted)} animals were adopted during the period, with a median time to adoption of ${formatNumber(overview.medianAdoptionDays)} days. Rescue teams completed ${formatNumber(overview.rescueSuccessRate)}% of assigned rescue operations and reached the scene in an average of ${formatNumber(overview.avgResponseHours)} hours after a report was filed.`,
  );
  pdf.paragraph(
    `Compared with the previous period of equal length, ${deltaText("reports received", overview.deltas.reportsReceived.change)}, ${deltaText("the rescue success rate", overview.deltas.rescueSuccessRate.change)}, and ${deltaText("adoptions", overview.deltas.animalsAdopted.change)}. The median adoption time ${overview.deltas.medianAdoptionDays.change === 0 ? "stayed the same" : `${overview.deltas.medianAdoptionDays.change < 0 ? "improved" : "lengthened"} by ${Math.abs(overview.deltas.medianAdoptionDays.change)} days`}, while average response time ${overview.deltas.avgResponseHours.change === 0 ? "stayed flat" : `${overview.deltas.avgResponseHours.change < 0 ? "shortened" : "grew"} by ${Math.abs(overview.deltas.avgResponseHours.change)} hours`}.`,
  );
  pdf.table(
    ["Metric", "Current", "Previous", "Change"],
    [
      ["Reports received", formatNumber(overview.reportsReceived), formatNumber(overview.deltas.reportsReceived.previous), `${overview.deltas.reportsReceived.change >= 0 ? "+" : ""}${formatNumber(overview.deltas.reportsReceived.change)}`],
      ["Rescue success rate (%)", formatNumber(overview.rescueSuccessRate), formatNumber(overview.deltas.rescueSuccessRate.previous), `${overview.deltas.rescueSuccessRate.change >= 0 ? "+" : ""}${formatNumber(overview.deltas.rescueSuccessRate.change)}`],
      ["Animals adopted", formatNumber(overview.animalsAdopted), formatNumber(overview.deltas.animalsAdopted.previous), `${overview.deltas.animalsAdopted.change >= 0 ? "+" : ""}${formatNumber(overview.deltas.animalsAdopted.change)}`],
      ["Median adoption days", formatNumber(overview.medianAdoptionDays), formatNumber(overview.deltas.medianAdoptionDays.previous), `${overview.deltas.medianAdoptionDays.change >= 0 ? "+" : ""}${formatNumber(overview.deltas.medianAdoptionDays.change)}`],
      ["Average response (hours)", formatNumber(overview.avgResponseHours), formatNumber(overview.deltas.avgResponseHours.previous), `${overview.deltas.avgResponseHours.change >= 0 ? "+" : ""}${formatNumber(overview.deltas.avgResponseHours.change)}`],
      ["Active barangays", formatNumber(overview.activeBarangays), formatNumber(overview.deltas.activeBarangays.previous), `${overview.deltas.activeBarangays.change >= 0 ? "+" : ""}${formatNumber(overview.deltas.activeBarangays.change)}`],
    ],
    [0.4, 0.2, 0.2, 0.2],
  );

  if (include("adoption_trends")) {
    const submitted = adoptions.funnel[0]?.value ?? 0;
    const completed = adoptions.funnel[adoptions.funnel.length - 1]?.value ?? 0;
    const approvalRate = submitted > 0 ? Math.round((completed / submitted) * 100) : 0;
    const peakBucket = [...adoptions.timeToAdoption].sort((a, b) => b.value - a.value)[0];
    const dogCount = adoptions.bySpecies.find((slice) => slice.label === "Dogs")?.value ?? 0;
    const catCount = adoptions.bySpecies.find((slice) => slice.label === "Cats")?.value ?? 0;

    pdf.heading("Adoption trends");
    pdf.paragraph(
      `A total of ${formatNumber(submitted)} adoption applications entered the pipeline, and ${formatNumber(completed)} reached completion or approval, giving an overall completion rate of ${approvalRate}%. The stage-by-stage funnel reads: ${joinSlices(adoptions.funnel)}. Most adoptions were completed within ${peakBucket ? peakBucket.label : "the recorded window"} of application.`,
    );
    pdf.paragraph(
      `By species, ${formatNumber(dogCount)} adopted animals were dogs and ${formatNumber(catCount)} were cats. Among released animals, ${formatNumber(adoptions.followups.withFollowup)} of ${formatNumber(adoptions.followups.released)} had recorded follow-ups, averaging ${formatNumber(adoptions.followups.avgFollowups)} follow-up visits per release.`,
    );
    const topAdoptionBarangay = [...adoptions.barangayTable].sort((a, b) => b.approved - a.approved)[0];
    pdf.paragraph(
      topAdoptionBarangay
        ? `The highest adoption volume came from ${topAdoptionBarangay.barangay}, with ${formatNumber(topAdoptionBarangay.approved)} approved out of ${formatNumber(topAdoptionBarangay.applications)} applications (${formatNumber(topAdoptionBarangay.approvalRate)}% approval rate, median ${formatNumber(topAdoptionBarangay.medianDays)} days).`
        : "No adoption applications were recorded by barangay in this period.",
    );
    pdf.table(
      ["Barangay", "Applications", "Approved", "Approval %", "Median days"],
      adoptions.barangayTable.map((row) => [
        row.barangay,
        formatNumber(row.applications),
        formatNumber(row.approved),
        formatNumber(row.approvalRate),
        formatNumber(row.medianDays),
      ]),
      [0.36, 0.16, 0.16, 0.16, 0.16],
    );
  }

  if (include("rescue_efficiency")) {
    const totalResolution = rescues.durations.find((row) => row.label === "Total resolution");
    const topRescuer = rescues.workload[0];

    pdf.heading("Rescue efficiency");
    pdf.paragraph(
      `The rescue pipeline handled ${formatNumber(overview.reportsReceived)} reports in this period. Outcome distribution was: ${joinSlices(rescues.outcomes)}. The flow by stage is: ${joinSlices(rescues.funnel)}.`,
    );
    pdf.paragraph(
      `Rescue teams recorded an average response time of ${formatNumber(overview.avgResponseHours)} hours from report submission to arrival on scene.${totalResolution ? ` End-to-end resolution averaged ${formatNumber(totalResolution.meanHours)} hours (median ${formatNumber(totalResolution.medianHours)} hours).` : ""}${topRescuer ? ` The busiest responder was ${topRescuer.label}, handling ${formatNumber(topRescuer.assignments)} assignments with a ${formatNumber(topRescuer.completionRate)}% completion rate.` : ""}`,
    );
    pdf.table(
      ["Stage", "Mean hours", "Median hours"],
      rescues.durations.map((row) => [
        row.label,
        formatNumber(row.meanHours),
        formatNumber(row.medianHours),
      ]),
      [0.5, 0.25, 0.25],
    );
    pdf.table(
      ["Responder", "Assignments", "Completed", "Completion %"],
      rescues.workload.map((row) => [
        row.label,
        formatNumber(row.assignments),
        formatNumber(row.completed),
        formatNumber(row.completionRate),
      ]),
      [0.4, 0.2, 0.2, 0.2],
    );
  }

  if (include("geographic_distribution")) {
    const top = [...geography.barangays].sort((a, b) => b.reports - a.reports).slice(0, 5);
    const totalOpen = geography.barangays.reduce((sum, row) => sum + row.open, 0);

    pdf.heading("Geographic distribution");
    pdf.paragraph(
      `Reports were concentrated in ${topBarangays(top.map((row) => ({ barangay: row.name, reports: row.reports })), 5)}. Across all barangays, ${formatNumber(totalOpen)} cases remained open at the end of the reporting window, and the urgency mix was: ${joinSlices(geography.urgency)}.`,
    );
    pdf.paragraph(
      `Barangays with the slowest average response times should be prioritized for responder coverage and outreach: ${
        geography.barangays
          .filter((row) => row.reports > 0)
          .sort((a, b) => b.avgResponseHours - a.avgResponseHours)
          .slice(0, 3)
          .map((row) => `${row.name} (${formatNumber(row.avgResponseHours)} hours)`)
          .join(", ") || "not enough response data"
      }.`,
    );
    pdf.table(
      ["Barangay", "Reports", "Open", "Rescued", "Adopted", "Avg resp (h)"],
      geography.barangays.map((row) => [
        row.name,
        formatNumber(row.reports),
        formatNumber(row.open),
        formatNumber(row.rescued),
        formatNumber(row.adopted),
        formatNumber(row.avgResponseHours),
      ]),
      [0.3, 0.14, 0.12, 0.14, 0.14, 0.16],
    );
  }

  if (include("health_summary")) {
    const urgencyTotal = geography.urgency.reduce((sum, slice) => sum + slice.value, 0);
    const urgent = geography.urgency
      .filter((slice) => slice.label === "High" || slice.label === "Critical")
      .reduce((sum, slice) => sum + slice.value, 0);
    const openTotal = geography.barangays.reduce((sum, row) => sum + row.open, 0);
    const urgentShare = urgencyTotal > 0 ? Math.round((urgent / urgencyTotal) * 100) : 0;

    pdf.heading("Health and urgency summary");
    pdf.paragraph(
      `Of ${formatNumber(urgencyTotal)} reported cases, ${formatNumber(urgent)} were classified as high or critical urgency (${urgentShare}% of all reports). The full urgency profile is: ${joinSlices(geography.urgency)}. These high-priority cases represent the greatest immediate animal welfare risk and should be matched to responder capacity first.`,
    );
    pdf.paragraph(
      `At the close of the period, ${formatNumber(openTotal)} reports were still open and ${formatNumber(overview.reportsReceived)} reports had been received overall. Rescue outcomes were: ${joinSlices(rescues.outcomes)}. The ${formatNumber(overview.rescueSuccessRate)}% rescue completion rate and ${formatNumber(overview.avgResponseHours)}-hour average response time indicate the current capacity of the City Vet response network.`,
    );
  }

  pdf.paragraph(
    "This report was generated automatically from FurRescue operations data. Figures reflect records available at the time of generation and may change as open cases are updated.",
    { size: 8, indent: 0, gapAfter: 0 },
  );

  pdf.pageNumber("FurRescue Analytics Report");
  return pdf.build();
}
