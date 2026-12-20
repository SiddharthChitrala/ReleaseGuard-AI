import { describe, expect, test } from '@jest/globals';
import { PDFDocument } from 'pdf-lib';
import { generateReleaseReport, pdfSafeText } from '../src/resolvers/services/reportService.js';

const baseData = (overrides = {}) => ({
  projectKey: 'KAN',
  fetchedAt: '2026-12-20T10:00:00.000Z',
  readiness: { score: 62, status: 'At Risk', releaseDecision: 'Release requires risk review', explanation: 'Outstanding work remains.' },
  issues: [{
    key: 'KAN-1', summary: 'Café Zażółć – naïve ✓', status: 'To Do', priority: 'High',
    riskScore: 40, riskLevel: 'High', riskReasons: ['Work remains unresolved'],
  }],
  recommendations: [{ priority: 'High', title: 'Review work', description: 'Do it.', issueKeys: ['KAN-1'] }],
  dependencies: { dependencies: [{ blockerKey: 'KAN-1', blockedKey: 'KAN-2', unresolved: true }] },
  ...overrides,
});

describe('generateReleaseReport', () => {
  test('returns a valid PDF with the right metadata', async () => {
    const report = await generateReleaseReport(baseData());
    expect(report.fileName).toBe('ReleaseGuard-AI-KAN-Report.pdf');
    expect(report.mimeType).toBe('application/pdf');
    const bytes = Buffer.from(report.base64, 'base64');
    expect(bytes.toString('latin1', 0, 5)).toBe('%PDF-');
    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBeGreaterThanOrEqual(1);
  });

  test('keeps non-English characters in the copyable text', async () => {
    const { text } = await generateReleaseReport(baseData());
    expect(text).toContain('Café Zażółć – naïve ✓');
    expect(text).toContain('Readiness: 62/100');
  });

  test('works for an empty project', async () => {
    const report = await generateReleaseReport({
      projectKey: 'SAM1', readiness: { score: null, status: 'Insufficient Data' },
      issues: [], recommendations: [], dependencies: { dependencies: [] },
    });
    expect(report.text).toContain('Readiness: N/A/100');
    expect(Buffer.from(report.base64, 'base64').toString('latin1', 0, 5)).toBe('%PDF-');
  });

  test('long reports flow onto extra pages and survive very long words', async () => {
    const issues = Array.from({ length: 120 }, (_, i) => ({
      key: `KAN-${i}`, summary: 'x'.repeat(300), status: 'To Do',
      riskScore: 5, riskLevel: 'Low', riskReasons: ['Work remains unresolved'],
    }));
    const report = await generateReleaseReport(baseData({ issues }));
    const parsed = await PDFDocument.load(Buffer.from(report.base64, 'base64'));
    expect(parsed.getPageCount()).toBeGreaterThan(2);
  });

  test('unsupported characters (e.g. Chinese) never break PDF creation', async () => {
    const data = baseData();
    data.issues[0].summary = '你好 emoji 😀';
    const report = await generateReleaseReport(data);
    expect(Buffer.from(report.base64, 'base64').toString('latin1', 0, 5)).toBe('%PDF-');
  });
});

describe('pdfSafeText', () => {
  test('keeps supported text and replaces unsupported characters and line breaks', () => {
    expect(pdfSafeText('Café Zażółć Привет Ελλάδα')).toBe('Café Zażółć Привет Ελλάδα');
    expect(pdfSafeText('a\nb\tc')).toBe('a b c');
    expect(pdfSafeText('你')).toBe('?');
    expect(pdfSafeText(null)).toBe('');
  });
});
