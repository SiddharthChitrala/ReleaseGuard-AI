import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { REPORT_FONT_BASE64 } from '../assets/reportFont.js';
import { buildReleaseReport } from '../reports/releaseReportBuilder.js';

// pdf-lib is pure JavaScript (no files are read from disk at runtime), which
// is why it is used instead of pdfkit inside a bundled Forge function. The
// font is embedded in the code (assets/reportFont.js) so non-English text
// such as "Café" or "Zażółć" keeps its characters.

const PAGE = { width: 595.28, height: 841.89, margin: 50 }; // A4 in points
const COLOURS = { text: rgb(0.1, 0.1, 0.1), muted: rgb(0.35, 0.35, 0.35) };

// Characters the embedded font can draw. Anything else becomes "?" so an
// unsupported character (for example Chinese) can never break PDF creation.
const UNSUPPORTED_CHARACTERS =
  /[^\u0020-\u007E\u00A0-\u024F\u0370-\u03FF\u0400-\u04FF\u2010-\u2027\u2030-\u203A\u20AC\u2190-\u2193\u2713\u2714]/g;

export function pdfSafeText(value) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(UNSUPPORTED_CHARACTERS, '?');
}

// Small helper that writes wrapped lines and adds pages automatically.
class PdfWriter {
  constructor(pdf, font) {
    this.pdf = pdf;
    this.font = font;
    this.page = null;
    this.y = 0;
    this.widthCache = new Map();
    this.newPage();
  }

  newPage() {
    this.page = this.pdf.addPage([PAGE.width, PAGE.height]);
    this.y = PAGE.height - PAGE.margin;
  }

  // Width of a piece of text. Measuring is the slow part of PDF creation, so
  // results are cached (reports repeat many words such as "Status:").
  width(text, size) {
    const key = `${size}|${text}`;
    let value = this.widthCache.get(key);
    if (value === undefined) {
      value = this.font.widthOfTextAtSize(text, size);
      this.widthCache.set(key, value);
    }
    return value;
  }

  // Splits a word that is wider than a whole line (e.g. a long URL) into
  // pieces that fit, using a binary search instead of testing every length.
  breakLongWord(word, size, maxWidth) {
    const pieces = [];
    let rest = word;
    while (rest.length > 1 && this.width(rest, size) > maxWidth) {
      let low = 1;
      let high = rest.length - 1;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        if (this.width(rest.slice(0, mid), size) <= maxWidth) low = mid;
        else high = mid - 1;
      }
      pieces.push(rest.slice(0, low));
      rest = rest.slice(low);
    }
    return { pieces, rest };
  }

  // Splits text into lines that fit the page width. A line's width is the sum
  // of its word widths plus spaces (kerning between words is ignored, so a
  // small safety margin is kept).
  wrap(text, size) {
    const maxWidth = (PAGE.width - PAGE.margin * 2) * 0.98;
    const spaceWidth = this.width(' ', size);
    const lines = [];
    let line = '';
    let lineWidth = 0;

    for (const word of pdfSafeText(text).split(' ')) {
      let piece = word;
      let pieceWidth = this.width(piece, size);

      if (pieceWidth > maxWidth) {
        if (line) lines.push(line);
        const broken = this.breakLongWord(piece, size, maxWidth);
        lines.push(...broken.pieces);
        piece = broken.rest;
        pieceWidth = this.width(piece, size);
        line = '';
        lineWidth = 0;
      }

      if (!line) {
        line = piece;
        lineWidth = pieceWidth;
      } else if (lineWidth + spaceWidth + pieceWidth <= maxWidth) {
        line = `${line} ${piece}`;
        lineWidth += spaceWidth + pieceWidth;
      } else {
        lines.push(line);
        line = piece;
        lineWidth = pieceWidth;
      }
    }
    lines.push(line);
    return lines;
  }

  write(text, { size = 10, gap = 3, colour = COLOURS.text } = {}) {
    for (const line of this.wrap(text, size)) {
      if (this.y - size < PAGE.margin) this.newPage();
      this.page.drawText(line, {
        x: PAGE.margin,
        y: this.y - size,
        size,
        font: this.font,
        color: colour,
      });
      this.y -= size + gap;
    }
  }

  space(points = 8) {
    this.y -= points;
  }
}

async function buildPdf(report) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(
    Buffer.from(REPORT_FONT_BASE64, 'base64'),
    { subset: true }
  );
  const w = new PdfWriter(pdf, font);
  const s = report.executiveSummary;

  w.write('ReleaseGuard AI Release Report', { size: 20, gap: 8 });
  w.write(`Project: ${report.projectKey}`, { size: 12 });
  w.write(`Analysis: ${report.analysedAt}`, { size: 12 });
  w.write(`Readiness: ${s.readinessScore ?? 'N/A'}/100`, { size: 12 });
  w.write(`Status: ${s.readinessStatus}`, { size: 12 });
  w.write(`Decision: ${s.releaseDecision}`, { size: 12 });
  w.space();

  w.write('Executive Summary', { size: 14, gap: 5 });
  w.write(s.explanation);
  w.space();

  w.write('Project Metrics', { size: 14, gap: 5 });
  w.write(`Total issues: ${s.totalIssues}`);
  w.write(`Unresolved issues: ${s.unresolvedIssues}`);
  w.write(`Critical risks: ${s.criticalIssues}`);
  w.write(`High risks: ${s.highRiskIssues}`);
  w.space();

  w.write('Issue Risk Assessment', { size: 14, gap: 5 });
  for (const issue of report.issues) {
    w.write(`${issue.key} - ${issue.summary}`);
    w.write(
      `Status: ${issue.status} | Risk: ${issue.riskScore}/100 (${issue.riskLevel})`,
      { colour: COLOURS.muted }
    );
    w.write(`Evidence: ${issue.riskReasons.join('; ') || 'None'}`, {
      colour: COLOURS.muted,
    });
    w.space(4);
  }
  w.space();

  w.write('Recommendations', { size: 14, gap: 5 });
  for (const item of report.recommendations) {
    w.write(`${item.priority} - ${item.title}`);
    w.write(item.description, { colour: COLOURS.muted });
    w.write(`Issues: ${item.issueKeys.join(', ') || 'None'}`, {
      colour: COLOURS.muted,
    });
    w.space(4);
  }
  w.space();

  w.write('Dependencies', { size: 14, gap: 5 });
  w.write(`Detected blocking dependencies: ${report.dependencies.total}`);
  w.write(`Unresolved dependencies: ${report.dependencies.unresolved}`);
  for (const dep of report.dependencies.items) {
    w.write(
      `${dep.blockerKey} blocks ${dep.blockedKey} (${dep.unresolved ? 'unresolved' : 'resolved'})`,
      { colour: COLOURS.muted }
    );
  }
  w.space();
  w.write(report.disclaimer, { size: 8, colour: COLOURS.muted });

  return pdf.saveAsBase64();
}

// Plain-text version shown on the dashboard so it can be copied. Unlike the
// PDF it keeps every character exactly as Jira returned it.
function buildText(report) {
  const s = report.executiveSummary;
  return [
    'ReleaseGuard AI Release Report',
    `Project: ${report.projectKey}`,
    `Analysis: ${report.analysedAt}`,
    `Readiness: ${s.readinessScore ?? 'N/A'}/100`,
    `Status: ${s.readinessStatus}`,
    `Decision: ${s.releaseDecision}`,
    '',
    'Executive Summary',
    s.explanation,
    '',
    'Project Metrics',
    `Total issues: ${s.totalIssues}`,
    `Unresolved issues: ${s.unresolvedIssues}`,
    `Critical risks: ${s.criticalIssues}`,
    `High risks: ${s.highRiskIssues}`,
    '',
    'Issue Risk Assessment',
    ...report.issues.map(
      (i) =>
        `${i.key} | ${i.summary} | ${i.status} | Risk ${i.riskScore}/100 (${i.riskLevel}) | ${i.riskReasons.join('; ') || 'No evidence'}`
    ),
    '',
    'Recommendations',
    ...report.recommendations.map(
      (r) =>
        `${r.priority} - ${r.title}: ${r.description} Issues: ${r.issueKeys.join(', ') || 'None'}`
    ),
    '',
    'Dependencies',
    `Detected blocking dependencies: ${report.dependencies.total}`,
    `Unresolved dependencies: ${report.dependencies.unresolved}`,
    '',
    report.disclaimer,
  ].join('\n');
}

export async function generateReleaseReport(data) {
  const report = buildReleaseReport(data);

  return {
    fileName: `ReleaseGuard-AI-${report.projectKey}-Report.pdf`,
    mimeType: 'application/pdf',
    base64: await buildPdf(report),
    text: buildText(report),
  };
}
