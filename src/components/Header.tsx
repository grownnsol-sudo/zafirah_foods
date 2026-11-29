import { ShoppingBag } from 'lucide-react';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
}

export function Header({ cartCount, onOpenCart }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E4DF] bg-[#F6F6F4]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-tight text-[#151A17] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2D5A3D]"
        >
          ZAFIRAH FOODS
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4D5751]"
        >
          <a
            href="#products"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#151A17] hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2D5A3D]"
          >
            Products
          </a>
          <a
            href="#craft"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#151A17] hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2D5A3D]"
          >
            Craft
          </a>
          <a
            href="#delivery"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#151A17] hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2D5A3D]"
          >
            Delivery
          </a>
          <a
            href="#contact"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#151A17] hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2D5A3D]"
          >
            WhatsApp
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open cart with ${cartCount} items`}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#2D5A3D] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#234730] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D5A3D]"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Cart</span>
            <span className="tabular-nums">({cartCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
