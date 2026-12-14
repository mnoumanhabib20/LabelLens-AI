import { jsPDF } from 'jspdf';
import type { ComparisonSummary, ProductReport } from '../types/labellens';

function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function safeSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'labellens-export'
  );
}

function writeWrappedLines(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight = 5.5
): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  const lines = doc.splitTextToSize(text, maxWidth) as string[];
  let cursorY = y;
  for (const line of lines) {
    if (cursorY > pageHeight - 18) {
      doc.addPage();
      cursorY = 18;
    }
    doc.text(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

export function exportReportAsJson(report: ProductReport): void {
  downloadJsonFile(`${safeSlug(report.product.name)}-report.json`, report);
}

export function exportHistoryListAsJson(history: ProductReport[]): void {
  downloadJsonFile(`labellens-history-${new Date().toISOString().slice(0, 10)}.json`, history);
}

export function exportAccountDataAsJson(payload: unknown): void {
  downloadJsonFile(`labellens-account-export-${new Date().toISOString().slice(0, 10)}.json`, payload);
}

export function exportComparisonAsJson(payload: {
  title: string;
  productAName: string;
  productBName: string;
  summary: ComparisonSummary;
}): void {
  downloadJsonFile(`${safeSlug(payload.title)}-comparison.json`, payload);
}

export function exportReportAsPdf(report: ProductReport): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 14;
  const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
  let y = 18;

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  y = writeWrappedLines(doc, `LabelLens AI Report: ${report.product.name}`, margin, y, maxWidth, 7);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  y = writeWrappedLines(
    doc,
    `Brand: ${report.product.brand} | Category: ${report.product.category} | Analyzed: ${new Date(report.createdAt).toLocaleString()}`,
    margin,
    y + 1,
    maxWidth
  );

  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  y = writeWrappedLines(doc, 'Overall Summary', margin, y, maxWidth, 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y = writeWrappedLines(doc, report.overall_summary, margin, y, maxWidth);

  if (report.allergens.explicitly_declared.length > 0) {
    y += 3;
    doc.setFont('helvetica', 'bold');
    y = writeWrappedLines(
      doc,
      `Declared Allergens: ${report.allergens.explicitly_declared.join(', ')}`,
      margin,
      y,
      maxWidth
    );
  }

  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  y = writeWrappedLines(
    doc,
    `Analyzed Ingredients (${report.ingredients.length})`,
    margin,
    y,
    maxWidth,
    6
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  for (const ing of report.ingredients) {
    y = writeWrappedLines(
      doc,
      `• ${ing.name} (${ing.purpose}) — ${ing.simple_explanation} [${ing.concern_level}]`,
      margin,
      y + 1,
      maxWidth,
      5
    );
  }

  doc.save(`${safeSlug(report.product.name)}-report.pdf`);
}

export function exportComparisonAsPdf(payload: {
  title: string;
  productAName: string;
  productBName: string;
  summary: ComparisonSummary;
}): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 14;
  const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
  let y = 18;

  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  y = writeWrappedLines(doc, `LabelLens Comparison: ${payload.title}`, margin, y, maxWidth, 7);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  y = writeWrappedLines(doc, payload.summary.verdict.headline, margin, y + 2, maxWidth);

  y += 4;
  doc.setFont('helvetica', 'bold');
  y = writeWrappedLines(doc, 'Key Differences', margin, y, maxWidth);
  doc.setFont('helvetica', 'normal');
  for (const diff of payload.summary.importantDifferences) {
    y = writeWrappedLines(doc, `• ${diff}`, margin, y + 1, maxWidth);
  }

  y += 4;
  doc.setFont('helvetica', 'bold');
  y = writeWrappedLines(
    doc,
    `Shared Ingredients (${payload.summary.sharedIngredients.length})`,
    margin,
    y,
    maxWidth
  );
  doc.setFont('helvetica', 'normal');
  y = writeWrappedLines(
    doc,
    payload.summary.sharedIngredients.join(', ') || 'None identified',
    margin,
    y + 1,
    maxWidth
  );

  y += 4;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  writeWrappedLines(doc, payload.summary.verdict.caveat, margin, y, maxWidth);

  doc.save(`${safeSlug(payload.title)}-comparison.pdf`);
}
