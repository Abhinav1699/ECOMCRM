import React, { useState } from "react";
import axios from "axios";

const defaultEvent = {
  description: "",
  date: "",
  price: "",
  discountPercent: "",
};

export default function InvoiceForm() {
  const [clientName, setClientName] = useState("");
  const [events, setEvents] = useState([{ ...defaultEvent }]);
  const [advancePaid, setAdvancePaid] = useState("");
  const [invoiceId, setInvoiceId] = useState(null);
  const [invoiceNumber, setInvoiceNumber] = useState(null);

  const handleEventChange = (idx, field, value) => {
    const updated = [...events];
    updated[idx][field] = value;
    setEvents(updated);
  };

  const addEvent = () => setEvents([...events, { ...defaultEvent }]);
  const removeEvent = (idx) => setEvents(events.filter((_, i) => i !== idx));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      clientName,
      events: events.map((e) => ({
        ...e,
        price: Number(e.price),
        discountPercent: Number(e.discountPercent),
        date: e.date,
      })),
      advancePaid: Number(advancePaid),
    };
    const res = await axios.post("http://localhost:5001/api/invoices", payload);
    setInvoiceId(res.data.invoiceId);
    setInvoiceNumber(res.data.invoiceNumber);
  };

  return (
    <form className="invoice-form" onSubmit={handleSubmit}>
      <label>
        Client Name:
        <input
          value={clientName}
          onChange={(e) => setClientName(e.target.value)}
          required
          type="text"
        />
      </label>
      <h3>Event(s):</h3>
      {events.map((event, idx) => (
        <div className="event-block" key={idx}>
          <div className="event-fields">
            <label>
              Description:
              <input
                value={event.description}
                onChange={(e) => handleEventChange(idx, "description", e.target.value)}
                required
                type="text"
              />
            </label>
            <label>
              Date:
              <input
                type="date"
                value={event.date}
                onChange={(e) => handleEventChange(idx, "date", e.target.value)}
                required
              />
            </label>
            <label>
              Price:
              <input
                type="number"
                value={event.price}
                onChange={(e) => handleEventChange(idx, "price", e.target.value)}
                required
              />
            </label>
            <label>
              % Discount:
              <input
                type="number"
                value={event.discountPercent}
                onChange={(e) => handleEventChange(idx, "discountPercent", e.target.value)}
                required
              />
            </label>
          </div>
          {events.length > 1 && (
            <button
              type="button"
              className="remove-btn"
              onClick={() => removeEvent(idx)}
            >
              Remove
            </button>
          )}
        </div>
      ))}
      <button type="button" className="add-btn" onClick={addEvent}>
        Add Another Event
      </button>
      <label>
        Advance Paid:
        <input
          type="number"
          value={advancePaid}
          onChange={(e) => setAdvancePaid(e.target.value)}
          required
        />
      </label>
      <button type="submit" className="submit-btn">
        Generate Invoice
      </button>
      {invoiceId && (
        <div className="result-block">
          <h3>Invoice Generated!</h3>
          <p>
            Invoice Number: <b>{invoiceNumber}</b>
          </p>
          <a
            href={`http://localhost:5001/api/invoices/${invoiceId}/pdf`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Download PDF
          </a>
        </div>
      )}
    </form>
  );
}
