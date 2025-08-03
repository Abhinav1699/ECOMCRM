const mongoose = require('mongoose');

const EventSchema = new mongoose.Schema({
  description: String,
  date: Date,
  price: Number,
  discountPercent: Number
});

const InvoiceSchema = new mongoose.Schema({
  clientName: String,
  events: [EventSchema],
  advancePaid: Number,
  invoiceNumber: String,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Invoice', InvoiceSchema);