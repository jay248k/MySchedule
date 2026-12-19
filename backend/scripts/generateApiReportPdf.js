/**
 * Single-command API Execution & PDF Report Generator
 * Runs live backend API performance benchmarks and generates:
 *   backend/reports/api-execution-report.pdf
 *
 * Usage:
 *   npm run report:pdf
 *   node scripts/generateApiReportPdf.js
 *   node scripts/generateApiReportPdf.js --skip-run   (use existing tests/perf-results.json)
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BACKEND_DIR = path.resolve(__dirname, '..');
const PERF_JSON_PATH = path.join(BACKEND_DIR, 'tests', 'perf-results.json');
const OUT_PDF_PATH = path.join(BACKEND_DIR, 'reports', 'api-execution-report.pdf');

function escapePdfText(str) {
  return String(str)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function padRight(str, len) {
  const s = String(str);
  return s.length >= len ? s.slice(0, len - 1) + ' ' : s + ' '.repeat(len - s.length);
}

function padLeft(str, len) {
  const s = String(str);
  return s.length >= len ? s.slice(0, len) : ' '.repeat(len - s.length) + s;
}

/**
 * Pure-Node PDF 1.4 writer (multi-page, Courier + Helvetica, zero external deps)
 */
function buildPdfBuffer(pagesLines) {
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length; // 1-based object ID
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj(''); // placeholder 2
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds = [];
  for (const lines of pagesLines) {
    const streamCmds = ['BT'];
    let y = 760;
    for (const item of lines) {
      const fontRef = item.bold ? `/F2 ${item.size || 12}` : `/F1 ${item.size || 8.5}`;
      streamCmds.push(`${fontRef} Tf`);
      streamCmds.push(`1 0 0 1 36 ${y} Tm`);
      streamCmds.push(`(${escapePdfText(item.text)}) Tj`);
      y -= item.lineHeight || 13;
    }
    streamCmds.push('ET');
    const streamStr = streamCmds.join('\n');
    const contentId = addObj(`<< /Length ${Buffer.byteLength(streamStr, 'utf8')} >>\nstream\n${streamStr}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

function generatePdfFromResults(data) {
  const rows = data.perfResults || [];
  const generatedAt = data.generatedAt || new Date().toISOString();

  const total = rows.length;
  const passed = rows.filter((r) => r.status >= 200 && r.status < 400).length;
  const maxCold = rows.reduce((m, r) => Math.max(m, r.coldMs || 0), 0).toFixed(2);
  const avgWarm = total > 0 ? (rows.reduce((s, r) => s + (r.avgMs || 0), 0) / total).toFixed(2) : '0.00';

  const headerRow =
    padRight('METHOD', 7) +
    padRight('API ENDPOINT', 44) +
    padLeft('CODE', 5) +
    padLeft('COLD(ms)', 10) +
    padLeft('AVG(ms)', 10) +
    padLeft('P95(ms)', 10) +
    '  ' +
    'STATUS';
  const divider = '-'.repeat(headerRow.length);

  const allBodyLines = rows.map((r) => {
    const ep = r.endpoint.length > 42 ? r.endpoint.slice(0, 39) + '...' : r.endpoint;
    return {
      text:
        padRight(r.method, 7) +
        padRight(ep, 44) +
        padLeft(r.status, 5) +
        padLeft(r.coldMs.toFixed(1), 10) +
        padLeft(r.avgMs.toFixed(1), 10) +
        padLeft(r.p95Ms.toFixed(1), 10) +
        '  ' +
        r.perfBucket,
      size: 8.2,
      lineHeight: 13,
    };
  });

  const ROWS_PER_PAGE = 46;
  const pages = [];
  for (let i = 0; i < allBodyLines.length; i += ROWS_PER_PAGE) {
    const chunk = allBodyLines.slice(i, i + ROWS_PER_PAGE);
    const pageNum = Math.floor(i / ROWS_PER_PAGE) + 1;
    const totalPages = Math.max(1, Math.ceil(allBodyLines.length / ROWS_PER_PAGE));

    const pageLines = [
      { text: `MySchedule Backend - API Execution & Performance Report (Page ${pageNum}/${totalPages})`, bold: true, size: 13, lineHeight: 18 },
      { text: `Generated: ${generatedAt}  |  APIs: ${total}  |  200 OK: ${passed}/${total}  |  Max Cold: ${maxCold} ms  |  Avg Warm: ${avgWarm} ms`, size: 8, lineHeight: 18 },
      { text: headerRow, size: 8.2, lineHeight: 12 },
      { text: divider, size: 8.2, lineHeight: 14 },
      ...chunk,
    ];
    pages.push(pageLines);
  }

  fs.mkdirSync(path.dirname(OUT_PDF_PATH), { recursive: true });
  const pdfBuf = buildPdfBuffer(pages);
  fs.writeFileSync(OUT_PDF_PATH, pdfBuf);
  console.log(`\n✅ PDF Report generated: ${OUT_PDF_PATH} (${pdfBuf.length} bytes, ${pages.length} page(s))\n`);
}

(async () => {
  const skipRun = process.argv.includes('--skip-run');
  if (!skipRun) {
    console.log('🚀 Running live API performance benchmark before generating PDF...');
    execSync('node tests/performance.test.js', { cwd: BACKEND_DIR, stdio: 'inherit' });
  }
  if (!fs.existsSync(PERF_JSON_PATH)) {
    throw new Error(`Missing ${PERF_JSON_PATH}. Run without --skip-run first.`);
  }
  const data = JSON.parse(fs.readFileSync(PERF_JSON_PATH, 'utf8'));
  generatePdfFromResults(data);
})();
