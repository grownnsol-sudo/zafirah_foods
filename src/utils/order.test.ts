import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTS,
  STANDARD_DELIVERY_CHARGE_RS,
  WHATSAPP_E164_NUMBER,
  addCartItem,
  calculateCartTotals,
  createOrderSummary,
  removeCartItem,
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
  // 820 * 2 + 480 * 1 = 2120; + 150 delivery = 2270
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

test('createOrderSummary builds WhatsApp URL targeting 923143031844 with full order details', () => {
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

  const decoded = decodeURIComponent(summary.whatsappUrl.split('?text=')[1]);
  assert.match(decoded, /ZAFIRAH FOODS \(ZF-4012\)/);
  assert.match(decoded, /Garlic Paste \(400g\) x 1/);
  assert.match(decoded, /Ginger Paste \(800g\) x 1/);
  assert.match(decoded, /Standard Delivery: Rs\. 150/);
  assert.match(decoded, /Total Payable: Rs\. 1,480/);
  assert.match(decoded, /Bilal Ahmed/);
  assert.match(decoded, /03219876543/);
  assert.match(decoded, /Flat 4B, Clifton Block 5, Karachi/);
});
