const express = require('express');
const router = express.Router();
const Invoice = require('../models/Invoice');
const PDFDocument = require('pdfkit');
const { Readable } = require('stream');
const fs = require('fs');
const path = require('path');

// Helper to generate invoice number
async function generateInvoiceNumber() {
  const today = new Date();
  const dd = String(today.getDate()).padStart(2, '0');
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const yy = String(today.getFullYear()).slice(-2);

  const start = new Date(today.setHours(0,0,0,0));
  const end = new Date(today.setHours(23,59,59,999));
  const count = await Invoice.countDocuments({ createdAt: { $gte: start, $lte: end } });
  const nn = String(count + 1).padStart(2, '0');
  return `${dd}${mm}${yy}${nn}`;
}

// Create invoice and return PDF
router.post('/', async (req, res) => {
  try {
    const invoiceNumber = await generateInvoiceNumber();
    const invoice = new Invoice({ ...req.body, invoiceNumber });
    await invoice.save();
    res.json({ invoiceId: invoice._id, invoiceNumber });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get PDF for invoice
router.get('/:id/pdf', async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).send('Invoice not found');

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    let buffers = [];
    doc.on('data', buffers.push.bind(buffers));
    doc.on('end', () => {
      let pdfData = Buffer.concat(buffers);
      res
        .writeHead(200, {
          'Content-Length': Buffer.byteLength(pdfData),
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment;filename=invoice-${invoice.invoiceNumber}.pdf`,
        })
        .end(pdfData);
    });
    // Register fonts
    doc.registerFont('DancingScript', path.join(__dirname, '../fonts/Dancing_Script/static/DancingScript-Regular.ttf'));
    doc.registerFont('Montserrat', path.join(__dirname, '../fonts/Dancing_Script,Montserrat/Montserrat/static/Montserrat-Regular.ttf'));
    doc.registerFont('Montserrat-Bold', path.join(__dirname, '../fonts/Dancing_Script,Montserrat/Montserrat/static/Montserrat-Bold.ttf'));

    // Set background color to #f2f2f2
    doc.rect(0, 0, doc.page.width, doc.page.height).fill('#f2f2f2');

    // Add watermark FIRST (before any content)
    const watermarkPath = path.join(__dirname, '../assets/logo_watermark.png');
    if(fs.existsSync(watermarkPath)) {
      console.log('✅ File exists: =====> ', watermarkPath);
      try {
        // Try different opacity approaches
        doc.save();
        doc.globalAlpha = 0.12; // Set global opacity
        doc.image(watermarkPath, doc.page.width / 2 - 150, doc.page.height / 2 - 150, {
          width: 300,
          align: 'center',
          valign: 'center',
        });
        doc.restore(); // Restore normal opacity for rest of content
        console.log('✅ Watermark added successfully');
      } catch (e) {
        console.error('❌ Error adding watermark:', e.message);
      }
    }

    // Heading
    doc
      .font('DancingScript')
      .fontSize(38)
      .fillColor('#222')
      .text('Makeup By Smriti', { align: 'center' });

    // Invoice info
    doc.moveDown(1.5);
    doc
      .font('Montserrat')
      .fontSize(11)
      .fillColor('#222')
      .text(`Invoice Number: #${invoice.invoiceNumber}`, 50, 110, { continued: true })
      .text(`DATE: ${invoice.createdAt.toLocaleDateString('en-GB')}`, { align: 'right' });
    doc.text(`Client Name: ${invoice.clientName}`, 50, 130);

    // Table header
    doc.moveDown(2);
    doc
      .font('Montserrat-Bold')
      .fontSize(13)
      .text('Details', { align: 'center', underline: true });
    doc.moveDown(0.5);

    // Table columns
    const tableTop = doc.y + 10;
    const colX = [50, 200, 300, 370, 430, 500];
    doc
      .font('Montserrat-Bold')
      .fontSize(10)
      .text('DESCRIPTION', colX[0], tableTop)
      .text('DATE', colX[1], tableTop)
      .text('PRICE', colX[2], tableTop)
      .text('QTY', colX[3], tableTop)
      .text('DISCOUNT', colX[4], tableTop)
      .text('TOTAL', colX[5], tableTop);

    // Table rows
    let y = tableTop + 18;
    doc.font('Montserrat').fontSize(10);
    invoice.events.forEach(event => {
      const price = event.price || 0;
      const qty = 1;
      const discount = event.discountPercent ? Math.round(price * event.discountPercent / 100) : 0;
      const total = price - discount;
      doc
        .text(event.description, colX[0], y)
        .text(new Date(event.date).toLocaleDateString('en-GB'), colX[1], y)
        .text(`₹ ${price.toLocaleString()}`, colX[2], y)
        .text(qty, colX[3], y)
        .text(`₹ ${discount.toLocaleString()}`, colX[4], y)
        .text(`₹ ${total.toLocaleString()}`, colX[5], y);
      y += 20;
    });

    // Totals
    const subtotal = invoice.events.reduce((sum, e) => sum + (e.price || 0), 0);
    const totalDiscount = invoice.events.reduce(
      (sum, e) => sum + ((e.price || 0) * (e.discountPercent || 0)) / 100,
      0
    );
    const total = subtotal - totalDiscount;
    const netPayable = total - (invoice.advancePaid || 0);

    y += 20;
    doc
      .font('Montserrat-Bold')
      .text('SUBTOTAL', colX[4], y)
      .font('Montserrat')
      .text(`₹ ${subtotal.toLocaleString()}`, colX[5], y, { align: 'right' });
    y += 16;
    doc
      .font('Montserrat-Bold')
      .text('ADVANCE PAID', colX[4], y)
      .font('Montserrat')
      .text(`₹ ${(invoice.advancePaid || 0).toLocaleString()}`, colX[5], y, { align: 'right' });
    y += 16;
    doc
      .font('Montserrat-Bold')
      .text('NET PAYABLE', colX[4], y)
      .font('Montserrat')
      .text(`₹ ${netPayable.toLocaleString()}`, colX[5], y, { align: 'right' });

    // Contact and signature
    doc
      .font('Montserrat-Bold')
      .fontSize(10)
      .fillColor('#222')
      .text('CONTACT US: 6393298845', 50, 730)
      .font('Montserrat')
      .fontSize(10)
      .fillColor('#b8007b')
      .text('MAKEUP_BY__SMRITI', 50, 745);

    doc
      .font('DancingScript')
      .fontSize(18)
      .fillColor('#222')
      .text('Smriti Shukla Dixit', 0, 730, { align: 'right' })
      .font('Montserrat')
      .fontSize(10)
      .text('Thank you', 0, 750, { align: 'right' });

    doc.end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
