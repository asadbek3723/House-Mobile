import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// ─── Types ─────────────────────────────────────────────────────────────────────
export type ExportFormat = "excel" | "pdf" | "doc";

export interface ExportColumn {
    key: string;
    label: string;
    width?: number;
}

export interface ExportOptions {
    title: string;
    subtitle?: string;
    filename: string;
    columns: ExportColumn[];
    rows: Record<string, any>[];
    format: ExportFormat;
}

// ─── Helpers ────────────────────────────────────────────────────────────────────
export function getExportFilename(prefix: string): string {
    const date = new Date();
    const dateStr = date.toISOString().split("T")[0];
    return `${prefix}_${dateStr}`;
}

function todayLabel() {
    return new Date().toLocaleDateString("uz-UZ", {
        year: "numeric", month: "long", day: "numeric",
    });
}

// ─── Excel ──────────────────────────────────────────────────────────────────────
function exportExcel(opts: ExportOptions) {
    const header = opts.columns.map(c => c.label);
    const data = opts.rows.map(row => opts.columns.map(c => row[c.key] ?? "—"));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([header, ...data]);

    ws["!cols"] = opts.columns.map(c => ({ wch: c.width ?? 22 }));

    XLSX.utils.book_append_sheet(wb, ws, opts.title.slice(0, 31));
    XLSX.writeFile(wb, `${opts.filename}.xlsx`);
}

// ─── PDF ────────────────────────────────────────────────────────────────────────
function exportPDF(opts: ExportOptions) {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const today = todayLabel();
    const pageW = 297;

    // Header bar
    doc.setFillColor(14, 24, 41);
    doc.rect(0, 0, pageW, 30, "F");

    // Brand
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(60, 80, 224);
    doc.text("HOUSE", pageW - 14, 12, { align: "right" });

    // Title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(255, 255, 255);
    doc.text(opts.title, 14, 13);

    // Subtitle + date
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    if (opts.subtitle) doc.text(opts.subtitle, 14, 21);
    doc.text(`Sana: ${today}`, pageW - 14, 21, { align: "right" });

    // Separator
    doc.setDrawColor(60, 80, 224);
    doc.setLineWidth(0.5);
    doc.line(14, 30, pageW - 14, 30);

    autoTable(doc, {
        head: [opts.columns.map(c => c.label)],
        body: opts.rows.map(row => opts.columns.map(c => String(row[c.key] ?? "—"))),
        startY: 35,
        styles: {
            fontSize: 8.5,
            cellPadding: { top: 4, right: 5, bottom: 4, left: 5 },
            textColor: [30, 41, 59],
            font: "helvetica",
            lineColor: [226, 232, 240],
            lineWidth: 0.2,
        },
        headStyles: {
            fillColor: [60, 80, 224],
            textColor: [255, 255, 255],
            fontStyle: "bold",
            fontSize: 8.5,
            halign: "left",
        },
        alternateRowStyles: {
            fillColor: [248, 250, 252],
        },
        bodyStyles: {
            fillColor: [255, 255, 255],
        },
        margin: { left: 14, right: 14 },
        didDrawPage: () => {
            const pageCount = (doc as any).internal.getNumberOfPages();
            const pageNum = (doc as any).internal.getCurrentPageInfo().pageNumber;
            const pageH = doc.internal.pageSize.height;

            doc.setDrawColor(226, 232, 240);
            doc.setLineWidth(0.3);
            doc.line(14, pageH - 11, pageW - 14, pageH - 11);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(7);
            doc.setTextColor(148, 163, 184);
            doc.text(
                `House Admin Panel  •  ${today}  •  Sahifa ${pageNum} / ${pageCount}`,
                pageW / 2,
                pageH - 5,
                { align: "center" }
            );
        },
    });

    doc.save(`${opts.filename}.pdf`);
}

// ─── DOC (Word HTML) ────────────────────────────────────────────────────────────
function exportDOC(opts: ExportOptions) {
    const today = todayLabel();

    const tableRows = opts.rows.map(row =>
        `<tr>${opts.columns.map(c =>
            `<td>${row[c.key] ?? "—"}</td>`
        ).join("")}</tr>`
    ).join("");

    const html = `<!DOCTYPE html>
<html lang="uz">
<head>
<meta charset="UTF-8">
<style>
  @page { size: A4 landscape; margin: 2cm; }
  body { font-family: Calibri, "Segoe UI", Arial, sans-serif; color: #1e293b; margin: 0; }
  .header { background: #0e1829; padding: 18px 24px 16px; margin-bottom: 20px; }
  .header-top { display: flex; justify-content: space-between; align-items: flex-start; }
  .brand { font-size: 13pt; font-weight: 700; color: #3C50E0; }
  h1 { margin: 0 0 4px; font-size: 18pt; font-weight: 700; color: #fff; }
  .subtitle { font-size: 9pt; color: #94a3b8; }
  .meta { font-size: 9pt; color: #64748b; margin-bottom: 14px; }
  .badge { display: inline-block; background: #3C50E0; color: #fff; font-size: 8pt;
           font-weight: 700; padding: 2px 10px; border-radius: 20px; margin-left: 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 10pt; }
  thead tr { background: #3C50E0; }
  thead th { color: #fff; padding: 9px 12px; text-align: left; font-weight: 700;
             font-size: 9.5pt; border: 1px solid #2d3fb3; }
  tbody td { padding: 8px 12px; border: 1px solid #e2e8f0; vertical-align: top; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  .footer { margin-top: 20px; font-size: 8pt; color: #94a3b8; text-align: center;
            border-top: 1px solid #e2e8f0; padding-top: 10px; }
</style>
</head>
<body>
<div class="header">
  <div class="header-top">
    <div>
      <h1>${opts.title}</h1>
      <p class="subtitle">${opts.subtitle ?? ""}</p>
    </div>
    <div class="brand">HOUSE</div>
  </div>
</div>
<p class="meta">
  Hisobot sanasi: <strong>${today}</strong>
  <span class="badge">${opts.rows.length} ta yozuv</span>
</p>
<table>
  <thead>
    <tr>${opts.columns.map(c => `<th>${c.label}</th>`).join("")}</tr>
  </thead>
  <tbody>${tableRows}</tbody>
</table>
<div class="footer">House Admin Panel &mdash; ${today} &mdash; Avtomatik tarzda yaratilgan hisobot.</div>
</body>
</html>`;

    const blob = new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${opts.filename}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ─── Main entry ─────────────────────────────────────────────────────────────────
export function exportData(opts: ExportOptions) {
    switch (opts.format) {
        case "excel": return exportExcel(opts);
        case "pdf":   return exportPDF(opts);
        case "doc":   return exportDOC(opts);
    }
}

// ─── Legacy CSV helpers (kept for backward compatibility) ────────────────────────
export function exportToCSV<T extends Record<string, unknown>>(
    data: T[],
    filename: string,
    columns?: { key: keyof T; label: string }[]
): void {
    if (data.length === 0) return;
    const cols = columns || Object.keys(data[0]).map(key => ({ key: key as keyof T, label: key }));
    const header = cols.map(col => `"${col.label}"`).join(",");
    const rows = data.map(item =>
        cols.map(col => {
            const value = item[col.key];
            if (value === null || value === undefined) return '""';
            if (typeof value === "string") return `"${value.replace(/"/g, '""')}"`;
            if (typeof value === "number") return value.toString();
            if (value instanceof Date) return `"${value.toISOString()}"`;
            return `"${String(value).replace(/"/g, '""')}"`;
        }).join(",")
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filename}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

export function exportToJSON<T>(data: T[], filename: string): void {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filename}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
