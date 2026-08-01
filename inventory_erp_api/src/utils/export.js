const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');

exports.generatePDF = async (title, headers, rows, res) => {
  const doc = new PDFDocument({ margin: 30, size: 'A4', layout: 'landscape' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${title.replace(/\s+/g, '_')}.pdf"`);
  doc.pipe(res);

  doc.fontSize(18).font('Helvetica-Bold').text(title, { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10).font('Helvetica').text(`Generated: ${new Date().toLocaleDateString()}`, { align: 'center' });
  doc.moveDown(1);

  const tableTop = doc.y;
  const colWidth = (doc.page.width - 60) / headers.length;

  // Header row
  doc.fontSize(8).font('Helvetica-Bold');
  headers.forEach((h, i) => {
    doc.text(h, 30 + i * colWidth, tableTop, { width: colWidth - 5, align: 'left' });
  });

  doc.moveTo(30, tableTop + 15).lineTo(doc.page.width - 30, tableTop + 15).stroke();

  // Data rows
  doc.font('Helvetica').fontSize(8);
  rows.forEach((row, rowIndex) => {
    const y = tableTop + 20 + rowIndex * 18;
    if (y > doc.page.height - 50) {
      doc.addPage();
    }
    row.forEach((cell, colIndex) => {
      doc.text(String(cell || ''), 30 + colIndex * colWidth, y, { width: colWidth - 5, align: 'left' });
    });
  });

  doc.end();
};

exports.generateExcel = async (title, headers, rows, res) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(title.substring(0, 31));

  sheet.columns = headers.map((h, i) => ({ header: h, key: `col${i}`, width: 20 }));

  rows.forEach((row) => {
    const rowData = {};
    row.forEach((cell, i) => {
      rowData[`col${i}`] = cell;
    });
    sheet.addRow(rowData);
  });

  // Style header row
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${title.replace(/\s+/g, '_')}.xlsx"`);
  await workbook.xlsx.write(res);
  res.end();
};
