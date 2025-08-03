const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bodyParser = require('body-parser');
const invoiceRoutes = require('./routes/invoice');

const app = express();
app.use(cors({
  origin: 'http://localhost:3000',
  methods: ['GET', 'POST'],
  credentials: true
}));
app.use(bodyParser.json());


mongoose.connect('mongodb://localhost:27017/invoicing', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

app.use('/api/invoices', invoiceRoutes);

const PORT = 5001;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));