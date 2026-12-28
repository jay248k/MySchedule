import ExcelJS from 'exceljs';

/**
 * Clean helper to download a Blob as a file
 */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Shared ExcelJS builder: bold colorful header row + frozen top row + auto-fitted columns
 */
export async function exportTableToExcel({
  headers = [],
  rows = [],
  filename = 'Report.xlsx',
  sheetName = 'Report',
}) {
  if (!headers || headers.length === 0) {
    console.warn('Export canceled: No headers available to export.');
    return;
  }

  const workbook = new ExcelJS.Workbook();
  const safeSheetName = String(sheetName || 'Report')
    .replace(/[\\/*?:[\]]/g, '')
    .slice(0, 31) || 'Report';

  const worksheet = workbook.addWorksheet(safeSheetName, {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }],
  });

  // Add styled header row
  const headerRow = worksheet.addRow(headers);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1D4ED8' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'left',
      wrapText: false,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF1E40AF' } },
      bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
      left: { style: 'thin', color: { argb: 'FF3B82F6' } },
      right: { style: 'thin', color: { argb: 'FF3B82F6' } },
    };
  });

  // Add data rows with subtle zebra striping & borders
  rows.forEach((rowArr, idx) => {
    const dataRow = worksheet.addRow(rowArr);
    dataRow.height = 20;
    const isEven = idx % 2 === 1;
    dataRow.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      if (isEven) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF1F5F9' },
        };
      }
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    });
  });

  // Auto-fit column widths
  worksheet.columns = headers.map((h, colIdx) => {
    let maxLen = String(h || '').length;
    rows.forEach((r) => {
      const val = r[colIdx] !== undefined && r[colIdx] !== null ? String(r[colIdx]) : '';
      if (val.length > maxLen) maxLen = val.length;
    });
    return { width: Math.min(Math.max(maxLen + 5, 14), 45) };
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const cleanFilename = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  downloadBlob(blob, cleanFilename);
}

/**
 * 1. Export Data to Real Excel (.xlsx) file with bold, colorful, frozen header row
 * @param {Array<Object>} rows - Array of objects containing row data
 * @param {string} filename - Output filename (e.g. 'Pending_Tasks_Report.xlsx')
 * @param {string} sheetName - Excel sheet name
 */
export async function exportToExcel(rows, filename = 'Report.xlsx', sheetName = 'Report') {
  if (!rows || rows.length === 0) {
    console.warn('Export canceled: No data available to export.');
    return;
  }

  const headers = Object.keys(rows[0] || {});
  const rowArrays = rows.map((row) => headers.map((k) => (row[k] !== undefined && row[k] !== null ? row[k] : '')));
  await exportTableToExcel({ headers, rows: rowArrays, filename, sheetName });
}

/**
 * 2. Export Report to Formatted Microsoft Word (.doc / .docx compatible)
 * @param {Object} options - Configuration options
 * @param {string} options.title - Report title
 * @param {Array<Object>} options.summaryStats - Key stats to display at top
 * @param {Array<string>} options.columns - Column headers
 * @param {Array<Array<string>>} options.rows - Row values matching columns
 * @param {string} options.filename - File name to save
 */
export function exportToWord({
  title = 'MySchedule Report',
  summaryStats = [],
  columns = [],
  rows = [],
  filename = 'Report.doc',
}) {
  const statsHtml = summaryStats.length > 0
    ? `
      <table style="width: 100%; margin-bottom: 24px; border-collapse: collapse; font-family: Arial, sans-serif;">
        <tr>
          ${summaryStats
            .map(
              (s) => `
            <td style="padding: 12px; background: #F1F5F9; border: 1px solid #CBD5E1; text-align: center; border-radius: 6px;">
              <div style="font-size: 11px; color: #64748B; font-weight: bold; text-transform: uppercase;">${s.label}</div>
              <div style="font-size: 20px; color: #0F172A; font-weight: bold; margin-top: 4px;">${s.value}</div>
            </td>
          `
            )
            .join('')}
        </tr>
      </table>
    `
    : '';

  const tableHeaderHtml = `
    <tr style="background-color: #0F172A; color: #FFFFFF;">
      ${columns
        .map(
          (col) =>
            `<th style="padding: 10px 12px; text-align: left; font-size: 12px; font-weight: bold; border: 1px solid #334155;">${col}</th>`
        )
        .join('')}
    </tr>
  `;

  const tableRowsHtml = rows
    .map(
      (row, idx) => `
    <tr style="background-color: ${idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'};">
      ${row
        .map(
          (cell) =>
            `<td style="padding: 9px 12px; font-size: 11px; border: 1px solid #E2E8F0; color: #334155;">${cell !== undefined && cell !== null ? String(cell) : '-'}</td>`
        )
        .join('')}
    </tr>
  `
    )
    .join('');

  const wordHtml = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset='utf-8'>
        <title>${title}</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 30px; color: #0F172A; }
          h1 { color: #0F172A; font-size: 24px; margin-bottom: 4px; }
          p.meta { color: #64748B; font-size: 12px; margin-top: 0; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; }
        </style>
      </head>
      <body>
        <h1>${title}</h1>
        <p class="meta">Generated by MySchedule Platform on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}</p>
        ${statsHtml}
        <table>
          <thead>${tableHeaderHtml}</thead>
          <tbody>${tableRowsHtml}</tbody>
        </table>
        <p style="margin-top: 30px; font-size: 10px; color: #94A3B8; text-align: center;">MySchedule · Performance Analytics & Work Execution Hub</p>
      </body>
    </html>
  `;

  const blob = new Blob([wordHtml], { type: 'application/msword;charset=utf-8' });
  const cleanFilename = filename.endsWith('.doc') ? filename : `${filename}.doc`;
  downloadBlob(blob, cleanFilename);
}

/**
 * 3. Export Report to Printable PDF Document
 * Opens a dedicated printable clean report window that user can print or Save as PDF.
 */
export function exportToPdf({
  title = 'MySchedule Report',
  summaryStats = [],
  columns = [],
  rows = [],
}) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    console.warn('Popup blocked: Please allow popups to download the PDF report.');
    return;
  }

  const statsHtml = summaryStats.length > 0
    ? `
      <div style="display: grid; grid-template-columns: repeat(${summaryStats.length}, 1fr); gap: 14px; margin-bottom: 22px;">
        ${summaryStats
          .map(
            (s) => `
          <div style="padding: 14px; background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 8px; text-align: center;">
            <div style="font-size: 10px; font-weight: 700; color: #64748B; text-transform: uppercase; letter-spacing: 0.05em;">${s.label}</div>
            <div style="font-size: 22px; font-weight: 800; color: #0F172A; margin-top: 4px;">${s.value}</div>
          </div>
        `
          )
          .join('')}
      </div>
    `
    : '';

  const tableHeaderHtml = `
    <tr style="background-color: #0F172A; color: #FFFFFF;">
      ${columns
        .map(
          (col) =>
            `<th style="padding: 10px 12px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;">${col}</th>`
        )
        .join('')}
    </tr>
  `;

  const tableRowsHtml = rows
    .map(
      (row, idx) => `
    <tr style="background-color: ${idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'};">
      ${row
        .map(
          (cell) =>
            `<td style="padding: 9px 12px; font-size: 11px; border-bottom: 1px solid #E2E8F0; color: #334155;">${cell !== undefined && cell !== null ? String(cell) : '-'}</td>`
        )
        .join('')}
    </tr>
  `
    )
    .join('');

  const printableHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>${title} - PDF Print</title>
        <style>
          @page { size: A4 landscape; margin: 15mm; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            margin: 0;
            padding: 24px;
            color: #0F172A;
            background: #FFFFFF;
          }
          .header-bar {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            border-bottom: 2px solid #0F172A;
            padding-bottom: 14px;
            margin-bottom: 20px;
          }
          h1 { margin: 0; font-size: 22px; font-weight: 800; color: #0F172A; }
          .meta { font-size: 11px; color: #64748B; margin-top: 4px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          @media print {
            .no-print { display: none !important; }
          }
          .action-ribbon {
            margin-bottom: 16px;
            display: flex;
            gap: 10px;
          }
          .btn-print {
            background: #2563EB;
            color: white;
            border: none;
            padding: 8px 16px;
            border-radius: 6px;
            font-weight: bold;
            cursor: pointer;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="action-ribbon no-print">
          <button class="btn-print" onclick="window.print()">🖨️ Print / Save as PDF</button>
          <span style="font-size: 12px; color: #64748B; align-self: center;">Select 'Save as PDF' as destination in the print dialog.</span>
        </div>
        <div class="header-bar">
          <div>
            <h1>${title}</h1>
            <div class="meta">Generated: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()} · MySchedule</div>
          </div>
          <div style="text-align: right; font-size: 11px; color: #64748B;">
            <strong>Confidential & Proprietary</strong>
          </div>
        </div>
        ${statsHtml}
        <table>
          <thead>${tableHeaderHtml}</thead>
          <tbody>${tableRowsHtml}</tbody>
        </table>
        <div style="margin-top: 30px; text-align: center; font-size: 10px; color: #94A3B8; border-top: 1px solid #E2E8F0; padding-top: 10px;">
          Generated automatically by MySchedule Platform
        </div>
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(printableHtml);
  printWindow.document.close();
}
