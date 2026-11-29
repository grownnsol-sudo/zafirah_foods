import { useState } from 'react';
import { ArrowRight, CheckCircle2, MessageCircle, ShieldCheck, Truck, X } from 'lucide-react';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
import {
  type CartItem,
  type CustomerDetails,
  ORDER_EMAIL_ADDRESS,
  type OrderSummary,
  PRODUCTS,
  type PackWeight,
  type ProductId,
  STANDARD_DELIVERY_CHARGE_RS,
  WHATSAPP_DISPLAY_NUMBER,
  WHATSAPP_E164_NUMBER,
  addCartItem,
  calculateCartTotals,
  formatRs,
  removeCartItem,
  updateCartItemQuantity,
} from './utils/order';

const INITIAL_CUSTOMER: CustomerDetails = {
  name: '',
  phone: '',
  address: '',
};

export default function App() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customer, setCustomer] = useState<CustomerDetails>(INITIAL_CUSTOMER);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [orderSummary, setOrderSummary] = useState<OrderSummary | null>(null);
  const [drawerShowsReceipt, setDrawerShowsReceipt] = useState<boolean>(false);
  const [showPlacedBanner, setShowPlacedBanner] = useState<boolean>(false);
  const [heroImageFailed, setHeroImageFailed] = useState<boolean>(false);

  const totals = calculateCartTotals(cart);

  const handleAddToCart = (
    productId: ProductId,
    weight: PackWeight,
    quantity: number
  ) => {
    setDrawerShowsReceipt(false);
    setShowPlacedBanner(false);
    setCart((prev) => addCartItem(prev, productId, weight, quantity));
    setIsDrawerOpen(true);
  };

  const handleUpdateQuantity = (
    productId: ProductId,
    weight: PackWeight,
    nextQuantity: number
  ) => {
    setCart((prev) => updateCartItemQuantity(prev, productId, weight, nextQuantity));
  };

  const handleRemoveItem = (productId: ProductId, weight: PackWeight) => {
    setCart((prev) => removeCartItem(prev, productId, weight));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleSubmitOrder = (summary: OrderSummary) => {
    setOrderSummary(summary);
    setDrawerShowsReceipt(true);
    setCart([]);
    setShowPlacedBanner(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNewOrder = () => {
    setCart([]);
    setDrawerShowsReceipt(false);
    setOrderSummary(null);
    setShowPlacedBanner(false);
    setIsDrawerOpen(false);
  };

  const handleOpenCart = () => {
    setDrawerShowsReceipt(false);
    setIsDrawerOpen(true);
  };

  const handleOpenReceipt = () => {
    setDrawerShowsReceipt(true);
    setIsDrawerOpen(true);
  };

  return (
    <div id="top" className="min-h-screen bg-[#F6F6F4] text-[#151A17]">
      <Header
        cartCount={totals.totalQuantity}
        onOpenCart={handleOpenCart}
      />

      <main>
        {orderSummary && showPlacedBanner && (
          <section
            aria-live="polite"
            data-testid="order-placed-banner"
            className="border-b border-[#CBE0D1] bg-[#EDF5F0]"
          >
            <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6 lg:px-8">
              <div className="flex items-start gap-2.5 sm:items-center">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#2D5A3D] sm:mt-0"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-[#151A17]">
                  <span className="font-semibold">Order Placed!</span>{' '}
                  Order <span className="font-semibold tabular-nums">{orderSummary.orderNumber}</span> for{' '}
                  {orderSummary.customer.name} ({formatRs(orderSummary.totalRs)})
                  {orderSummary.emailSent
                    ? ` has been emailed to ${ORDER_EMAIL_ADDRESS}.`
                    : ` is ready — open View Receipt to send via WhatsApp (${WHATSAPP_DISPLAY_NUMBER}) or Email.`}
                </p>
              </div>
              <div className="flex items-center gap-3 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={handleOpenReceipt}
                  className="text-xs font-semibold text-[#2D5A3D] underline underline-offset-2 hover:text-[#234730]"
                >
                  View Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setShowPlacedBanner(false)}
                  aria-label="Dismiss order placed message"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#3B443E] transition-colors hover:bg-[#DCECE1]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        )}
        {/* 1. Storefront Hero */}
        <section className="border-b border-[#E2E4DF] bg-white">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-14">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-semibold tracking-wide text-[#2D5A3D]">
                Small-Batch Kitchen Essentials · Cash on Delivery
              </p>

              <h1 className="mt-3 max-w-lg font-[family-name:var(--font-display)] text-[clamp(2.15rem,3.5vw,3.15rem)] leading-[1.1] font-semibold tracking-tight text-[#151A17] [text-wrap:balance]">
                Pure Garlic &amp; Ginger Pastes, Milled Fresh Daily.
              </h1>

              <p className="mt-4 max-w-md text-base leading-relaxed text-[#4D5751]">
                No water fillers, no preservatives, no artificial colour. Choose 400g or 800g glass jars and send your order straight to our WhatsApp in seconds.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <a
                  href="#products"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#2D5A3D] px-6 py-3 text-sm font-semibold text-white whitespace-nowrap transition-colors duration-150 hover:bg-[#234730] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
                >
                  <span>Order Fresh Pastes</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={handleOpenCart}
                  className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#D4D8D1] bg-white px-5 py-3 text-sm font-semibold text-[#151A17] whitespace-nowrap transition-colors duration-150 hover:bg-[#F6F6F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
                >
                  View Cart ({totals.totalQuantity})
                </button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#ECEEE9] pt-5 text-xs font-medium text-[#5A655E]">
                <span>Pack sizes: 400g &amp; 800g</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Standard delivery: {formatRs(STANDARD_DELIVERY_CHARGE_RS)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">WhatsApp: {WHATSAPP_DISPLAY_NUMBER}</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#E2E4DF] bg-[#ECEEE9] lg:h-full lg:aspect-auto lg:min-h-[400px]">
                {!heroImageFailed ? (
                  <img
                    src="/src/assets/images/hero_garlic_ginger_kitchen_1795929938960.jpg"
                    alt="Glass jars of stone-ground garlic paste and golden ginger paste beside fresh garlic bulbs and ginger roots"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImageFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#ECEEE9] to-[#DCE2D7] p-8 text-center">
                    <span className="font-[family-name:var(--font-display)] text-3xl font-semibold text-[#151A17]">
                      ZAFIRAH FOODS
                    </span>
                    <span className="mt-2 text-sm text-[#4D5751]">
                      Fresh Stone-Ground Garlic &amp; Ginger Pastes
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Featured Two-Product Collection */}
        <section id="products" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#2D5A3D]">
                The Pantry Lineup
              </p>
              <h2 className="mt-1.5 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight text-[#151A17]">
                Choose Your Jar Size
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#4D5751]">
              Select 400g or 800g below, set your quantity, and click Add to Cart to enter your delivery address.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2">
            {PRODUCTS.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                cartItems={cart.filter((item) => item.productId === product.id)}
                onAddToCart={handleAddToCart}
                onRemoveFromCart={handleRemoveItem}
              />
            ))}
          </div>
        </section>

        {/* 3. Craft & Standard Delivery Assurance */}
        <section id="craft" className="border-t border-[#E2E4DF] bg-white">
          <div
            id="delivery"
            className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16"
          >
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="border-t border-[#E2E4DF] pt-5">
                <ShieldCheck className="h-5 w-5 text-[#2D5A3D]" aria-hidden="true" />
                <h3 className="mt-3 font-[family-name:var(--font-display)] text-lg font-semibold text-[#151A17]">
                  100% Pure Ingredients
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4D5751]">
                  Every batch is cold-ground from hand-peeled cloves and fresh ginger rhizomes without thickening starches or citric acid fillers.
                </p>
              </div>

              <div className="border-t border-[#E2E4DF] pt-5">
                <Truck className="h-5 w-5 text-[#2D5A3D]" aria-hidden="true" />
                <h3 className="mt-3 font-[family-name:var(--font-display)] text-lg font-semibold text-[#151A17]">
                  Flat {formatRs(STANDARD_DELIVERY_CHARGE_RS)} Standard Delivery
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4D5751]">
                  One transparent delivery fee of Rs. 150 per order regardless of how many 400g or 800g jars you add to your cart.
                </p>
              </div>

              <div className="border-t border-[#E2E4DF] pt-5">
                <MessageCircle className="h-5 w-5 text-[#2D5A3D]" aria-hidden="true" />
                <h3 className="mt-3 font-[family-name:var(--font-display)] text-lg font-semibold text-[#151A17]">
                  Direct WhatsApp Ordering
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4D5751]">
                  Your itemized cart, delivery fee, and contact details are formatted into one instant WhatsApp message to{' '}
                  <span className="font-semibold text-[#151A17] tabular-nums">
                    {WHATSAPP_DISPLAY_NUMBER}
                  </span>
                  .
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 4. Minimal Footer */}
      <footer id="contact" className="border-t border-[#E2E4DF] bg-[#F6F6F4]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-[#4D5751] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <span className="font-[family-name:var(--font-display)] font-semibold text-[#151A17]">
              ZAFIRAH FOODS
            </span>
            <span className="text-[#9AA39D]" aria-hidden="true">
              ·
            </span>
            <span>Fresh Garlic &amp; Ginger Pastes</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <a
              href={`https://wa.me/${WHATSAPP_E164_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#2D5A3D] hover:underline tabular-nums"
            >
              WhatsApp: {WHATSAPP_DISPLAY_NUMBER}
            </a>
            <button
              type="button"
              onClick={handleOpenCart}
              className="font-medium text-[#151A17] hover:underline"
            >
              Open Cart ({totals.totalQuantity})
            </button>
          </div>
        </div>
      </footer>

      <CartCheckoutDrawer
        isOpen={isDrawerOpen}
        cart={cart}
        customer={customer}
        orderSummary={drawerShowsReceipt ? orderSummary : null}
        onClose={() => setIsDrawerOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onChangeCustomer={setCustomer}
        onSubmitOrder={handleSubmitOrder}
        onStartNewOrder={handleStartNewOrder}
      />
    </div>
  );
}
