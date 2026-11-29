import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  type CartItem,
  type CustomerDetails,
  type CustomerValidationErrors,
  ORDER_EMAIL_ADDRESS,
  type OrderSummary,
  type PackWeight,
  type ProductId,
  STANDARD_DELIVERY_CHARGE_RS,
  WHATSAPP_DISPLAY_NUMBER,
  buildFormSubmitPayload,
  calculateCartTotals,
  createOrderSummary,
  formatRs,
  getProductById,
  parseOrderApiResponse,
  validateCustomerDetails,
} from '../utils/order';

function postJsonViaXhr(
  url: string,
  payload: unknown,
  timeoutMs: number
): Promise<{ status: number; bodyText: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.timeout = timeoutMs;
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.onload = () => {
      resolve({ status: xhr.status, bodyText: xhr.responseText || '' });
    };
    xhr.onerror = () => reject(new Error('XHR network request failed'));
    xhr.ontimeout = () => reject(new Error('XHR request timed out'));
    xhr.send(JSON.stringify(payload));
  });
}

async function postJsonWithRetry(
  url: string,
  payload: unknown,
  timeoutMs = 12000
): Promise<{ status: number; bodyText: string }> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const bodyText = await response.text();
    return { status: response.status, bodyText };
  } catch {
    return postJsonViaXhr(url, payload, timeoutMs);
  } finally {
    window.clearTimeout(timeoutId);
  }
}

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  cart: CartItem[];
  customer: CustomerDetails;
  orderSummary: OrderSummary | null;
  onClose: () => void;
  onUpdateQuantity: (productId: ProductId, weight: PackWeight, quantity: number) => void;
  onRemoveItem: (productId: ProductId, weight: PackWeight) => void;
  onClearCart: () => void;
  onChangeCustomer: (next: CustomerDetails) => void;
  onSubmitOrder: (summary: OrderSummary) => void;
  onStartNewOrder: () => void;
}

export function CartCheckoutDrawer({
  isOpen,
  cart,
  customer,
  orderSummary,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onChangeCustomer,
  onSubmitOrder,
  onStartNewOrder,
}: CartCheckoutDrawerProps) {
  const [errors, setErrors] = useState<CustomerValidationErrors>({});
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const totals = calculateCartTotals(cart);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (cart.length === 0 || isSubmitting) return;

    const validationErrors = validateCustomerDetails(customer);
    setErrors(validationErrors);
    setSubmitError(null);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      let fallbackNeeded = false;

      try {
        const apiResponse = await postJsonWithRetry(
          '/api/orders',
          { items: cart, customer },
          12000
        );
        const parsed = parseOrderApiResponse(apiResponse.status, apiResponse.bodyText);

        if (parsed.kind === 'success') {
          setCopied(false);
          onSubmitOrder(parsed.order);
          return;
        }

        if (parsed.kind === 'validation_error') {
          if (parsed.fieldErrors) {
            setErrors(parsed.fieldErrors);
          }
          setSubmitError(parsed.error);
          return;
        }

        fallbackNeeded = true;
      } catch {
        fallbackNeeded = true;
      }

      if (fallbackNeeded) {
        const localSummary = createOrderSummary(cart, customer);
        let emailSent = false;
        let activationPending = false;

        try {
          const directRes = await postJsonWithRetry(
            `https://formsubmit.co/ajax/${encodeURIComponent(ORDER_EMAIL_ADDRESS)}`,
            buildFormSubmitPayload(localSummary),
            6000
          );
          if (directRes.status >= 200 && directRes.status < 300 && directRes.bodyText.trim()) {
            const parsedDirect = JSON.parse(directRes.bodyText) as {
              success?: boolean | string;
              message?: string;
            };
            emailSent = parsedDirect.success === true || parsedDirect.success === 'true';
            activationPending =
              !emailSent && String(parsedDirect.message || '').toLowerCase().includes('activat');
          }
        } catch {
          emailSent = false;
        }

        setCopied(false);
        onSubmitOrder({
          ...localSummary,
          emailSent,
          activationPending,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyMessage = async () => {
    if (!orderSummary) return;
    try {
      await navigator.clipboard.writeText(orderSummary.whatsappMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#151A17]/45 backdrop-blur-[1px]"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-heading"
        className="relative z-10 flex h-full w-full max-w-lg flex-col bg-[#F6F6F4] text-[#151A17] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E2E4DF] bg-white px-5 py-4 sm:px-6">
          <div>
            <h2
              id="cart-drawer-heading"
              className="font-[family-name:var(--font-display)] text-xl font-semibold text-[#151A17]"
            >
              {orderSummary ? 'Order Placed!' : 'Your Cart & Delivery Details'}
            </h2>
            {!orderSummary && (
              <p className="mt-0.5 text-xs text-[#5A655E] tabular-nums">
                {totals.totalQuantity === 0
                  ? 'No items added yet'
                  : `${totals.totalQuantity} ${totals.totalQuantity === 1 ? 'jar' : 'jars'} selected · Standard delivery Rs. ${STANDARD_DELIVERY_CHARGE_RS}`}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart drawer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E4DF] bg-white text-[#151A17] transition-colors hover:bg-[#ECEEE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {orderSummary ? (
            <div className="space-y-5" data-testid="order-confirmed-view">
              <div className="rounded-xl border border-[#CBE0D1] bg-[#EDF5F0] p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#2D5A3D]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#151A17]">
                      Order {orderSummary.orderNumber} Placed Successfully
                    </p>
                    <p className="mt-1 text-sm text-[#3B443E]">
                      {orderSummary.emailSent
                        ? `Thank you, ${orderSummary.customer.name}! An order notification has been sent to our email (${ORDER_EMAIL_ADDRESS}) and your cart has been cleared.`
                        : `Thank you, ${orderSummary.customer.name}! Please tap Send on WhatsApp or Send via Email below to deliver your order to ZAFIRAH FOODS.`}
                    </p>
                  </div>
                </div>

                <a
                  href={orderSummary.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#2D5A3D] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#234730] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
                >
                  <span>Send on WhatsApp ({WHATSAPP_DISPLAY_NUMBER})</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>

                <a
                  href={orderSummary.mailtoUrl}
                  className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#B9CBBF] bg-white px-4 py-2.5 text-sm font-semibold text-[#151A17] transition-colors hover:bg-[#F6F6F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>Send via Email ({ORDER_EMAIL_ADDRESS})</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#D4D8D1] bg-white px-4 py-2.5 text-sm font-medium text-[#151A17] transition-colors hover:bg-[#F6F6F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>{copied ? 'Order Message Copied' : 'Copy Order Message'}</span>
                </button>
              </div>

              <div className="rounded-xl border border-[#E2E4DF] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#151A17]">Order Receipt</h3>
                <ul className="mt-3 divide-y divide-[#ECEEE9]">
                  {orderSummary.items.map((item) => (
                    <li
                      key={`${item.productId}-${item.weight}`}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-medium text-[#151A17]">{item.name}</span>
                        <span className="ml-2 text-xs text-[#5A655E] tabular-nums">
                          {item.weight} × {item.quantity}
                        </span>
                      </div>
                      <span className="font-semibold text-[#151A17] tabular-nums">
                        {formatRs(item.lineTotalRs)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 space-y-1.5 border-t border-[#E2E4DF] pt-3 text-sm">
                  <div className="flex justify-between text-[#4D5751]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatRs(orderSummary.subtotalRs)}</span>
                  </div>
                  <div className="flex justify-between text-[#4D5751]">
                    <span>Standard Delivery</span>
                    <span className="tabular-nums">{formatRs(orderSummary.deliveryChargeRs)}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 text-base font-semibold text-[#151A17]">
                    <span>Total Payable (Cash on Delivery)</span>
                    <span className="tabular-nums">{formatRs(orderSummary.totalRs)}</span>
                  </div>
                </div>

                <div className="mt-4 border-t border-[#ECEEE9] pt-4 text-xs leading-relaxed text-[#4D5751]">
                  <p className="font-semibold text-[#151A17]">Delivering To</p>
                  <p className="mt-1">{orderSummary.customer.name}</p>
                  <p className="tabular-nums">{orderSummary.customer.phone}</p>
                  <p>{orderSummary.customer.address}</p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E4DF] bg-white p-4">
                <p className="text-xs font-semibold text-[#4D5751]">
                  Formatted WhatsApp Message Preview
                </p>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#3B443E]">
                  {orderSummary.whatsappMessage}
                </pre>
              </div>

              <button
                type="button"
                onClick={onStartNewOrder}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-[#DCDFD9] bg-white px-4 py-2.5 text-sm font-semibold text-[#151A17] transition-colors hover:bg-[#ECEEE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
              >
                Place Another Order
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[#E2E4DF] bg-white px-6 py-14 text-center">
              <ShoppingBag className="h-10 w-10 text-[#8A948E]" aria-hidden="true" />
              <h3 className="mt-4 font-[family-name:var(--font-display)] text-lg font-semibold text-[#151A17]">
                Your cart is empty
              </h3>
              <p className="mt-1.5 max-w-xs text-sm text-[#4D5751]">
                Choose 400g or 800g jars of Garlic Paste or Ginger Paste to begin your order.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#2D5A3D] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#234730] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
              >
                Browse Pastes
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <section aria-label="Selected items">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-sm font-semibold text-[#151A17]">Order Summary</h3>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={onClose}
                      className="text-xs font-semibold text-[#2D5A3D] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
                    >
                      + Add another paste
                    </button>
                    <button
                      type="button"
                      onClick={onClearCart}
                      className="text-xs font-semibold text-[#9E2A2B] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E2A2B]"
                    >
                      Clear Cart
                    </button>
                  </div>
                </div>

                <ul
                  data-testid="cart-items-list"
                  className="mt-3 divide-y divide-[#ECEEE9] rounded-xl border border-[#E2E4DF] bg-white"
                >
                  {cart.map((entry) => {
                    const product = getProductById(entry.productId);
                    const variant = product.variants[entry.weight];
                    const lineTotal = variant.priceRs * entry.quantity;

                    return (
                      <li
                        key={`${entry.productId}-${entry.weight}`}
                        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#151A17]">
                            {product.name}
                          </p>
                          <p className="mt-0.5 text-xs text-[#5A655E] tabular-nums">
                            {entry.weight} jar · {formatRs(variant.priceRs)} each
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-3 sm:justify-end">
                          <div className="inline-flex items-center rounded-lg border border-[#DCDFD9] bg-[#F6F6F4]">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQuantity(
                                  entry.productId,
                                  entry.weight,
                                  entry.quantity - 1
                                )
                              }
                              aria-label={`Decrease quantity of ${product.name} ${entry.weight}`}
                              className="inline-flex h-9 w-9 items-center justify-center text-[#151A17] transition-colors hover:bg-[#E8EAE5]"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="w-8 text-center text-xs font-semibold tabular-nums">
                              {entry.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQuantity(
                                  entry.productId,
                                  entry.weight,
                                  entry.quantity + 1
                                )
                              }
                              aria-label={`Increase quantity of ${product.name} ${entry.weight}`}
                              className="inline-flex h-9 w-9 items-center justify-center text-[#151A17] transition-colors hover:bg-[#E8EAE5]"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <span className="min-w-20 text-right text-sm font-semibold text-[#151A17] tabular-nums">
                            {formatRs(lineTotal)}
                          </span>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(entry.productId, entry.weight)}
                            aria-label={`Delete ${product.name} ${entry.weight} from cart`}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#E5C5C5] bg-[#FFF8F8] px-2.5 py-1 text-xs font-semibold text-[#9E2A2B] transition-colors hover:bg-[#FDECEC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E2A2B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-3 rounded-xl border border-[#E2E4DF] bg-white p-4 text-sm">
                  <div className="flex justify-between text-[#4D5751]">
                    <span>Items Subtotal</span>
                    <span className="tabular-nums">{formatRs(totals.subtotalRs)}</span>
                  </div>
                  <div className="mt-2 flex justify-between text-[#4D5751]">
                    <span>Standard Delivery Charges</span>
                    <span className="tabular-nums">{formatRs(totals.deliveryChargeRs)}</span>
                  </div>
                  <div className="mt-3 flex justify-between border-t border-[#ECEEE9] pt-3 text-base font-semibold text-[#151A17]">
                    <span>Total Amount</span>
                    <span data-testid="cart-total-amount" className="tabular-nums">
                      {formatRs(totals.totalRs)}
                    </span>
                  </div>
                </div>
              </section>

              <section aria-label="Customer delivery details">
                <form
                  onSubmit={handleFormSubmit}
                  noValidate
                  className="rounded-xl border border-[#E2E4DF] bg-white p-5"
                >
                  <h3 className="text-sm font-semibold text-[#151A17]">
                    Delivery Details
                  </h3>
                  <p className="mt-1 text-xs text-[#5A655E]">
                    Enter your name, phone number, and address to place your order. Orders notify us at {ORDER_EMAIL_ADDRESS} and can also be shared on WhatsApp ({WHATSAPP_DISPLAY_NUMBER}).
                  </p>

                  <div className="mt-4 space-y-4">
                    <div>
                      <label
                        htmlFor="customer-name"
                        className="block text-xs font-semibold text-[#2A312D]"
                      >
                        Full Name
                      </label>
                      <input
                        id="customer-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        required
                        placeholder="e.g. Ayesha Khan"
                        value={customer.name}
                        onChange={(e) => {
                          onChangeCustomer({ ...customer, name: e.target.value });
                          if (errors.name) setErrors({ ...errors, name: undefined });
                        }}
                        aria-invalid={Boolean(errors.name)}
                        aria-describedby={errors.name ? 'customer-name-error' : undefined}
                        className="mt-1.5 block min-h-11 w-full rounded-lg border border-[#D4D8D1] bg-[#FAFBF9] px-3.5 py-2 text-sm text-[#151A17] placeholder:text-[#8A948E] focus:border-[#2D5A3D] focus:bg-white focus:outline-none"
                      />
                      {errors.name && (
                        <p
                          id="customer-name-error"
                          className="mt-1.5 text-xs font-medium text-[#B42318]"
                        >
                          {errors.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="customer-phone"
                        className="block text-xs font-semibold text-[#2A312D]"
                      >
                        Phone Number
                      </label>
                      <input
                        id="customer-phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        required
                        placeholder="e.g. 0300-1234567"
                        value={customer.phone}
                        onChange={(e) => {
                          onChangeCustomer({ ...customer, phone: e.target.value });
                          if (errors.phone) setErrors({ ...errors, phone: undefined });
                        }}
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={errors.phone ? 'customer-phone-error' : undefined}
                        className="mt-1.5 block min-h-11 w-full rounded-lg border border-[#D4D8D1] bg-[#FAFBF9] px-3.5 py-2 text-sm text-[#151A17] tabular-nums placeholder:text-[#8A948E] focus:border-[#2D5A3D] focus:bg-white focus:outline-none"
                      />
                      {errors.phone && (
                        <p
                          id="customer-phone-error"
                          className="mt-1.5 text-xs font-medium text-[#B42318]"
                        >
                          {errors.phone}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="customer-address"
                        className="block text-xs font-semibold text-[#2A312D]"
                      >
                        Delivery Address
                      </label>
                      <textarea
                        id="customer-address"
                        name="address"
                        rows={3}
                        autoComplete="street-address"
                        required
                        placeholder="House / Flat No., Street, Sector or Block, City"
                        value={customer.address}
                        onChange={(e) => {
                          onChangeCustomer({ ...customer, address: e.target.value });
                          if (errors.address) setErrors({ ...errors, address: undefined });
                        }}
                        aria-invalid={Boolean(errors.address)}
                        aria-describedby={errors.address ? 'customer-address-error' : undefined}
                        className="mt-1.5 block w-full rounded-lg border border-[#D4D8D1] bg-[#FAFBF9] px-3.5 py-2.5 text-sm text-[#151A17] placeholder:text-[#8A948E] focus:border-[#2D5A3D] focus:bg-white focus:outline-none"
                      />
                      {errors.address && (
                        <p
                          id="customer-address-error"
                          className="mt-1.5 text-xs font-medium text-[#B42318]"
                        >
                          {errors.address}
                        </p>
                      )}
                    </div>
                  </div>

                  {submitError && (
                    <p
                      role="alert"
                      className="mt-4 rounded-lg border border-[#F2C6C4] bg-[#FEF3F2] px-3.5 py-2.5 text-xs font-medium text-[#B42318]"
                    >
                      {submitError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-[#2D5A3D] px-5 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#234730] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
                  >
                    {isSubmitting ? (
                      <span>Placing Order...</span>
                    ) : (
                      <>
                        Place Order ·{' '}
                        <span className="ml-1 tabular-nums">{formatRs(totals.totalRs)}</span>
                      </>
                    )}
                  </button>
                </form>
              </section>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
