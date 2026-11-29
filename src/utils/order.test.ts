import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ORDER_EMAIL_ADDRESS,
  PRODUCTS,
  STANDARD_DELIVERY_CHARGE_RS,
  WHATSAPP_E164_NUMBER,
  addCartItem,
  buildFormSubmitPayload,
  buildOrderEmailPayload,
  calculateCartTotals,
  createOrderSummary,
  escapeHtml,
  parseOrderApiResponse,
  removeCartItem,
  sanitizeHeaderText,
  updateCartItemQuantity,
  validateCustomerDetails,
} from './order';

test('catalog contains exactly garlic paste and ginger paste with 400g and 800g options', () => {
  assert.equal(PRODUCTS.length, 2);
  assert.deepEqual(
    PRODUCTS.map((p) => p.id),
    ['garlic-paste', 'ginger-paste']
  );

  for (const product of PRODUCTS) {
    assert.ok(product.variants['400g'].priceRs > 0);
    assert.ok(product.variants['800g'].priceRs > product.variants['400g'].priceRs);
  }
});

test('addCartItem merges matching product and pack weight and respects separate weights', () => {
  let cart = addCartItem([], 'garlic-paste', '400g', 1);
  cart = addCartItem(cart, 'garlic-paste', '400g', 2);
  cart = addCartItem(cart, 'garlic-paste', '800g', 1);
  cart = addCartItem(cart, 'ginger-paste', '800g', 1);

  assert.equal(cart.length, 3);
  assert.equal(cart[0].quantity, 3);
  assert.equal(cart[1].weight, '800g');
  assert.equal(cart[2].productId, 'ginger-paste');
});

test('calculateCartTotals adds flat Rs. 150 standard delivery charge when cart is non-empty', () => {
  assert.equal(STANDARD_DELIVERY_CHARGE_RS, 150);

  const emptyTotals = calculateCartTotals([]);
  assert.equal(emptyTotals.subtotalRs, 0);
  assert.equal(emptyTotals.deliveryChargeRs, 0);
  assert.equal(emptyTotals.totalRs, 0);

  const cart = addCartItem(
    addCartItem([], 'garlic-paste', '800g', 2),
    'ginger-paste',
    '400g',
    1
  );
  const totals = calculateCartTotals(cart);
  assert.equal(totals.subtotalRs, 2120);
  assert.equal(totals.deliveryChargeRs, 150);
  assert.equal(totals.totalRs, 2270);
  assert.equal(totals.totalQuantity, 3);
});

test('updateCartItemQuantity and removeCartItem mutate state cleanly', () => {
  let cart = addCartItem([], 'ginger-paste', '400g', 2);
  cart = updateCartItemQuantity(cart, 'ginger-paste', '400g', 4);
  assert.equal(cart[0].quantity, 4);

  cart = updateCartItemQuantity(cart, 'ginger-paste', '400g', 0);
  assert.equal(cart.length, 0);

  cart = addCartItem([], 'garlic-paste', '400g', 1);
  cart = removeCartItem(cart, 'garlic-paste', '400g');
  assert.equal(cart.length, 0);
});

test('validateCustomerDetails enforces name, valid phone, and delivery address', () => {
  const invalid = validateCustomerDetails({
    name: 'A',
    phone: '123',
    address: 'Home',
  });
  assert.ok(invalid.name);
  assert.ok(invalid.phone);
  assert.ok(invalid.address);

  const valid = validateCustomerDetails({
    name: 'Ayesha Khan',
    phone: '0300-1234567',
    address: 'House 14, Street 6, Gulberg III, Lahore',
  });
  assert.deepEqual(valid, {});
});

test('createOrderSummary builds WhatsApp and mailto URLs targeting owner contacts', () => {
  const cart = addCartItem(
    addCartItem([], 'garlic-paste', '400g', 1),
    'ginger-paste',
    '800g',
    1
  );
  const summary = createOrderSummary(
    cart,
    {
      name: 'Bilal Ahmed',
      phone: '03219876543',
      address: 'Flat 4B, Clifton Block 5, Karachi',
    },
    'ZF-4012'
  );

  assert.equal(summary.orderNumber, 'ZF-4012');
  assert.equal(summary.subtotalRs, 450 + 880);
  assert.equal(summary.deliveryChargeRs, 150);
  assert.equal(summary.totalRs, 1480);
  assert.ok(summary.whatsappUrl.startsWith(`https://wa.me/${WHATSAPP_E164_NUMBER}?text=`));
  assert.ok(summary.mailtoUrl.startsWith(`mailto:${ORDER_EMAIL_ADDRESS}?subject=`));

  const decoded = decodeURIComponent(summary.whatsappUrl.split('?text=')[1]);
  assert.match(decoded, /ZAFIRAH FOODS \(ZF-4012\)/);
  assert.match(decoded, /Garlic Paste \(400g\) x 1/);
  assert.match(decoded, /Ginger Paste \(800g\) x 1/);
  assert.match(decoded, /Standard Delivery: Rs\. 150/);
  assert.match(decoded, /Total Payable: Rs\. 1,480/);
  assert.match(decoded, /Bilal Ahmed/);
});

test('buildOrderEmailPayload escapes HTML in customer fields and strips CRLF in headers', () => {
  assert.equal(sanitizeHeaderText('Ali\r\nBcc: evil@example.com'), 'Ali Bcc: evil@example.com');
  assert.equal(escapeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');

  const cart = addCartItem([], 'garlic-paste', '400g', 1);
  const summary = createOrderSummary(
    cart,
    {
      name: '<img src=x onerror=alert(1)>',
      phone: '03001234567',
      address: 'House 1 & Street 2, Lahore',
    },
    'ZF-9999'
  );

  const email = buildOrderEmailPayload(summary);
  assert.match(email.subject, /ZF-9999/);
  assert.ok(!email.html.includes('<img src=x'));
  assert.ok(email.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(email.html.includes('House 1 &amp; Street 2, Lahore'));
});

test('parseOrderApiResponse safely distinguishes success, validation errors, and HTML fallback cases', () => {
  const cart = addCartItem([], 'garlic-paste', '400g', 1);
  const summary = createOrderSummary(
    cart,
    {
      name: 'Sana Tariq',
      phone: '03001234567',
      address: 'House 22, Model Town, Lahore',
    },
    'ZF-5511'
  );

  const ok = parseOrderApiResponse(201, JSON.stringify({ order: summary }));
  assert.equal(ok.kind, 'success');

  const badInput = parseOrderApiResponse(
    400,
    JSON.stringify({
      error: 'Please check your name, phone number, and delivery address.',
      fieldErrors: { phone: 'Enter a valid mobile number' },
    })
  );
  assert.equal(badInput.kind, 'validation_error');

  const html404 = parseOrderApiResponse(404, '<!doctype html><html><body>Not Found</body></html>');
  assert.equal(html404.kind, 'fallback_needed');

  const gateway502 = parseOrderApiResponse(502, 'Bad Gateway');
  assert.equal(gateway502.kind, 'fallback_needed');

  const payload = buildFormSubmitPayload(summary);
  assert.equal(payload.OrderNumber, 'ZF-5511');
  assert.equal(payload.TotalPayable, 'Rs. 600');
  assert.match(payload.Items, /Garlic Paste \(400g\) x 1/);
});
