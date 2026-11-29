export type PackWeight = '400g' | '800g';

export type ProductId = 'garlic-paste' | 'ginger-paste';

export interface ProductVariant {
  weight: PackWeight;
  priceRs: number;
  servingsLabel: string;
}

export interface Product {
  id: ProductId;
  name: string;
  subtitle: string;
  originNote: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  ingredients: string;
  shelfLife: string;
  variants: Record<PackWeight, ProductVariant>;
}

export interface CartItem {
  productId: ProductId;
  weight: PackWeight;
  quantity: number;
}

export interface CustomerDetails {
  name: string;
  phone: string;
  address: string;
}

export interface CustomerValidationErrors {
  name?: string;
  phone?: string;
  address?: string;
}

export interface OrderSummary {
  orderNumber: string;
  items: Array<{
    productId: ProductId;
    name: string;
    weight: PackWeight;
    quantity: number;
    unitPriceRs: number;
    lineTotalRs: number;
  }>;
  subtotalRs: number;
  deliveryChargeRs: number;
  totalRs: number;
  totalQuantity: number;
  customer: CustomerDetails;
  whatsappMessage: string;
  whatsappUrl: string;
}

export const STANDARD_DELIVERY_CHARGE_RS = 150;
export const WHATSAPP_DISPLAY_NUMBER = '0314-3031844';
export const WHATSAPP_E164_NUMBER = '923143031844';

export const PRODUCTS: Product[] = [
  {
    id: 'garlic-paste',
    name: 'Garlic Paste',
    subtitle: '100% Pure · Stone-Ground',
    originNote: 'Peeled & milled daily',
    description:
      'Velvety, aromatic paste made strictly from plump whole white garlic cloves with zero added water, starch, or chemical preservatives.',
    imageUrl: '/src/assets/images/product_garlic_paste_1795929939287.jpg',
    imageAlt: 'Clear glass jar of creamy stone-ground garlic paste with whole garlic cloves',
    ingredients: 'Fresh whole garlic cloves, pinch of sea salt, cold-pressed oil seal',
    shelfLife: 'Keep refrigerated · Best within 21 days',
    variants: {
      '400g': {
        weight: '400g',
        priceRs: 450,
        servingsLabel: 'Standard family jar',
      },
      '800g': {
        weight: '800g',
        priceRs: 820,
        servingsLabel: 'Value kitchen jar',
      },
    },
  },
  {
    id: 'ginger-paste',
    name: 'Ginger Paste',
    subtitle: '100% Pure · Stone-Ground',
    originNote: 'Fiber-free smooth grind',
    description:
      'Bright, fragrant golden ginger paste crafted from young peeled rhizomes for instant curries, stir-fries, and marinades.',
    imageUrl: '/src/assets/images/product_ginger_paste_1795929940229.jpg',
    imageAlt: 'Clear glass jar of golden ginger paste beside sliced raw ginger root',
    ingredients: 'Fresh young ginger root, pinch of sea salt, cold-pressed oil seal',
    shelfLife: 'Keep refrigerated · Best within 21 days',
    variants: {
      '400g': {
        weight: '400g',
        priceRs: 480,
        servingsLabel: 'Standard family jar',
      },
      '800g': {
        weight: '800g',
        priceRs: 880,
        servingsLabel: 'Value kitchen jar',
      },
    },
  },
];

export function getProductById(productId: ProductId): Product {
  const found = PRODUCTS.find((item) => item.id === productId);
  if (!found) {
    throw new Error(`Unknown product: ${productId}`);
  }
  return found;
}

export function formatRs(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-PK')}`;
}

export function addCartItem(
  cart: CartItem[],
  productId: ProductId,
  weight: PackWeight,
  quantity: number
): CartItem[] {
  const safeQty = Math.max(1, Math.min(20, Math.floor(quantity)));
  const existingIndex = cart.findIndex(
    (entry) => entry.productId === productId && entry.weight === weight
  );

  if (existingIndex === -1) {
    return [...cart, { productId, weight, quantity: safeQty }];
  }

  return cart.map((entry, idx) =>
    idx === existingIndex
      ? { ...entry, quantity: Math.min(20, entry.quantity + safeQty) }
      : entry
  );
}

export function updateCartItemQuantity(
  cart: CartItem[],
  productId: ProductId,
  weight: PackWeight,
  nextQuantity: number
): CartItem[] {
  if (nextQuantity <= 0) {
    return removeCartItem(cart, productId, weight);
  }
  const safeQty = Math.min(20, Math.floor(nextQuantity));
  return cart.map((entry) =>
    entry.productId === productId && entry.weight === weight
      ? { ...entry, quantity: safeQty }
      : entry
  );
}

export function removeCartItem(
  cart: CartItem[],
  productId: ProductId,
  weight: PackWeight
): CartItem[] {
  return cart.filter(
    (entry) => !(entry.productId === productId && entry.weight === weight)
  );
}

export function calculateCartTotals(cart: CartItem[]): {
  subtotalRs: number;
  deliveryChargeRs: number;
  totalRs: number;
  totalQuantity: number;
} {
  let subtotalRs = 0;
  let totalQuantity = 0;

  for (const item of cart) {
    const product = getProductById(item.productId);
    const variant = product.variants[item.weight];
    subtotalRs += variant.priceRs * item.quantity;
    totalQuantity += item.quantity;
  }

  const deliveryChargeRs = cart.length > 0 ? STANDARD_DELIVERY_CHARGE_RS : 0;
  return {
    subtotalRs,
    deliveryChargeRs,
    totalRs: subtotalRs + deliveryChargeRs,
    totalQuantity,
  };
}

export function validateCustomerDetails(
  details: CustomerDetails
): CustomerValidationErrors {
  const errors: CustomerValidationErrors = {};
  const trimmedName = details.name.trim();
  const trimmedPhone = details.phone.trim();
  const trimmedAddress = details.address.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Please enter your full name.';
  }

  const phoneDigits = trimmedPhone.replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.phone = 'Enter a valid mobile number (e.g. 03XX-XXXXXXX).';
  }

  if (trimmedAddress.length < 8) {
    errors.address = 'Please enter your complete house/street delivery address.';
  }

  return errors;
}

export function generateOrderNumber(seed?: number): string {
  const numeric = typeof seed === 'number' ? seed : Math.floor(1000 + Math.random() * 9000);
  return `ZF-${numeric}`;
}

export function buildWhatsAppOrderMessage(
  cart: CartItem[],
  customer: CustomerDetails,
  orderNumber: string
): string {
  const totals = calculateCartTotals(cart);
  const itemLines = cart.map((entry, index) => {
    const product = getProductById(entry.productId);
    const variant = product.variants[entry.weight];
    const lineTotal = variant.priceRs * entry.quantity;
    return `${index + 1}. ${product.name} (${entry.weight}) x ${entry.quantity} — ${formatRs(lineTotal)}`;
  });

  return [
    `*New Order — ZAFIRAH FOODS (${orderNumber})*`,
    '',
    '*Items Ordered:*',
    ...itemLines,
    '',
    `Subtotal: ${formatRs(totals.subtotalRs)}`,
    `Standard Delivery: ${formatRs(totals.deliveryChargeRs)}`,
    `*Total Payable: ${formatRs(totals.totalRs)}*`,
    '',
    '*Customer Details:*',
    `Name: ${customer.name.trim()}`,
    `Phone: ${customer.phone.trim()}`,
    `Address: ${customer.address.trim()}`,
  ].join('\n');
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_E164_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function createOrderSummary(
  cart: CartItem[],
  customer: CustomerDetails,
  orderNumber = generateOrderNumber()
): OrderSummary {
  const totals = calculateCartTotals(cart);
  const items = cart.map((entry) => {
    const product = getProductById(entry.productId);
    const variant = product.variants[entry.weight];
    return {
      productId: entry.productId,
      name: product.name,
      weight: entry.weight,
      quantity: entry.quantity,
      unitPriceRs: variant.priceRs,
      lineTotalRs: variant.priceRs * entry.quantity,
    };
  });

  const cleanCustomer: CustomerDetails = {
    name: customer.name.trim(),
    phone: customer.phone.trim(),
    address: customer.address.trim(),
  };

  const whatsappMessage = buildWhatsAppOrderMessage(cart, cleanCustomer, orderNumber);
  const whatsappUrl = buildWhatsAppUrl(whatsappMessage);

  return {
    orderNumber,
    items,
    subtotalRs: totals.subtotalRs,
    deliveryChargeRs: totals.deliveryChargeRs,
    totalRs: totals.totalRs,
    totalQuantity: totals.totalQuantity,
    customer: cleanCustomer,
    whatsappMessage,
    whatsappUrl,
  };
}
