var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');

function discountedHsnOrder() {
  return {
    id: 2001,
    date: '28/11/2026',
    customer: 'Characterization Customer',
    paymentMode: 'cash',
    status: 'completed',
    coupon: 'SAVE10',
    items: [
      { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, qty: 1 },
      { id: 4, sku: 'OIL-001', name: 'Oil', hsn: '1512', price: 190, qty: 2 }
    ]
  };
}

test('CURRENT BEHAVIOUR billed pricing uses HSN GST after the coupon discount', function () {
  var order = discountedHsnOrder();
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(billed, {
    subtotal: 1020,
    discount: 102,
    taxable: 918,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    lines: [
      { id: 1, name: 'Rice', hsn: '1006', gstPercent: 5, gross: 640, discount: 64, taxable: 576, tax: 28.8, net: 604.8 },
      { id: 4, name: 'Oil', hsn: '1512', gstPercent: 5, gross: 380, discount: 38, taxable: 342, tax: 17.1, net: 359.1 }
    ]
  });
});

test('invoice uses the billed HSN GST and coupon figures', function () {
  var order = discountedHsnOrder();
  var figures = invoice.computeInvoiceFigures(order);

  assert.equal(figures.subtotal, 1020);
  assert.equal(figures.tax, 45.9);
  assert.equal(figures.cgst, 22.95);
  assert.equal(figures.sgst, 22.95);
  assert.equal(figures.discount, 102);
  assert.equal(figures.total, 963.9);
  assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }), [5, 5]);
});

test('reconciliation reports billed invoice figures as matched', function () {
  var order = discountedHsnOrder();
  var billed = pricing.computeTotals(order.items, order.coupon);
  order.subtotal = billed.subtotal;
  order.discount = billed.discount;
  order.tax = billed.tax;
  order.total = billed.total;

  var reconciliation = reports.getGstReconciliation({
    products: [],
    customers: [],
    orders: [order]
  });

  assert.equal(reconciliation.totalChecked, 1);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.totalDelta, 0);
  assert.deepEqual(reconciliation.rows[0], {
    orderId: 2001,
    date: '28/11/2026',
    customer: 'Characterization Customer',
    coupon: 'SAVE10',
    ledgerSubtotal: 1020,
    ledgerDiscount: 102,
    ledgerTax: 45.9,
    ledgerTotal: 963.9,
    invoiceDiscount: 102,
    invoiceTax: 45.9,
    invoiceTotal: 963.9,
    delta: 0,
    matched: true
  });
});
