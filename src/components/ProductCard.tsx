import { useState } from 'react';
import { Check, Minus, Plus, Trash2 } from 'lucide-react';
import {
  type CartItem,
  type PackWeight,
  type Product,
  type ProductId,
  formatRs,
} from '../utils/order';

interface ProductCardProps {
  product: Product;
  cartItems: CartItem[];
  onAddToCart: (productId: ProductId, weight: PackWeight, quantity: number) => void;
  onRemoveFromCart: (productId: ProductId, weight: PackWeight) => void;
}

const WEIGHT_OPTIONS: PackWeight[] = ['400g', '800g'];

export function ProductCard({
  product,
  cartItems,
  onAddToCart,
  onRemoveFromCart,
}: ProductCardProps) {
  const [selectedWeight, setSelectedWeight] = useState<PackWeight>('400g');
  const [quantity, setQuantity] = useState<number>(1);
  const [imageFailed, setImageFailed] = useState<boolean>(false);
  const [justAdded, setJustAdded] = useState<boolean>(false);

  const activeVariant = product.variants[selectedWeight];
  const linePreviewRs = activeVariant.priceRs * quantity;

  const handleDecrease = () => {
    setQuantity((prev) => Math.max(1, prev - 1));
  };

  const handleIncrease = () => {
    setQuantity((prev) => Math.min(20, prev + 1));
  };

  const handleAdd = () => {
    onAddToCart(product.id, selectedWeight, quantity);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article
      data-testid={`product-card-${product.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-[#E2E4DF] bg-white transition-transform duration-150 hover:-translate-y-0.5"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#ECEEE9]">
        {!imageFailed ? (
          <img
            src={product.imageUrl}
            alt={product.imageAlt}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#ECEEE9] to-[#DDE2D8] p-6 text-center">
            <span className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[#151A17]">
              {product.name}
            </span>
            <span className="mt-2 text-sm text-[#4D5751]">{product.subtitle}</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#5A655E]">
            <span>{product.subtitle}</span>
            <span aria-hidden="true">·</span>
            <span>{product.originNote}</span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-4">
            <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-[#151A17]">
              {product.name}
            </h3>
            <p className="text-xl font-semibold text-[#151A17] tabular-nums whitespace-nowrap">
              {formatRs(activeVariant.priceRs)}
            </p>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[#4D5751]">
            {product.description}
          </p>

          <p className="mt-3 text-xs text-[#616C65]">
            {activeVariant.servingsLabel} · {product.shelfLife}
          </p>
        </div>

        <div className="mt-6 border-t border-[#ECEEE9] pt-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span
                id={`weight-label-${product.id}`}
                className="block text-xs font-semibold text-[#3B443E]"
              >
                Pack Weight
              </span>
              <div
                role="group"
                aria-labelledby={`weight-label-${product.id}`}
                className="mt-2 inline-flex rounded-lg border border-[#DCDFD9] bg-[#F6F6F4] p-1"
              >
                {WEIGHT_OPTIONS.map((weight) => {
                  const isActive = selectedWeight === weight;
                  return (
                    <button
                      key={weight}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setSelectedWeight(weight)}
                      className={`min-h-10 rounded-md px-4 py-1.5 text-sm font-semibold tabular-nums whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D] ${
                        isActive
                          ? 'bg-[#151A17] text-white'
                          : 'text-[#4D5751] hover:text-[#151A17]'
                      }`}
                    >
                      {weight}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span
                id={`qty-label-${product.id}`}
                className="block text-xs font-semibold text-[#3B443E]"
              >
                Quantity
              </span>
              <div
                role="group"
                aria-labelledby={`qty-label-${product.id}`}
                className="mt-2 inline-flex items-center rounded-lg border border-[#DCDFD9] bg-[#F6F6F4]"
              >
                <button
                  type="button"
                  onClick={handleDecrease}
                  disabled={quantity <= 1}
                  aria-label={`Decrease quantity for ${product.name}`}
                  className="inline-flex h-10 w-10 items-center justify-center text-[#151A17] transition-colors hover:bg-[#E8EAE5] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span
                  aria-live="polite"
                  className="w-10 text-center text-sm font-semibold text-[#151A17] tabular-nums"
                >
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={handleIncrease}
                  disabled={quantity >= 20}
                  aria-label={`Increase quantity for ${product.name}`}
                  className="inline-flex h-10 w-10 items-center justify-center text-[#151A17] transition-colors hover:bg-[#E8EAE5] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#2D5A3D] px-5 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#234730] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
          >
            {justAdded ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Added to Cart</span>
              </>
            ) : (
              <span>
                Add to Cart · {selectedWeight} —{' '}
                <span className="tabular-nums">{formatRs(linePreviewRs)}</span>
              </span>
            )}
          </button>

          {cartItems.length > 0 && (
            <div className="mt-3 space-y-2 border-t border-[#ECEEE9] pt-3">
              {cartItems.map((entry) => (
                <div
                  key={`${entry.productId}-${entry.weight}`}
                  className="flex items-center justify-between gap-3 text-xs text-[#3B443E]"
                >
                  <span className="font-medium tabular-nums">
                    In Cart: {entry.weight} × {entry.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveFromCart(entry.productId, entry.weight)}
                    aria-label={`Delete ${product.name} ${entry.weight} from cart`}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-[#E5C5C5] bg-[#FFF8F8] px-3 py-1 text-xs font-semibold text-[#9E2A2B] transition-colors hover:bg-[#FDECEC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E2A2B]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
