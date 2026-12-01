import type { Metadata } from "next";

// The cart is personal to each visitor; keep it out of search results.
export const metadata: Metadata = { title: "Your cart", robots: { index: false, follow: true } };

export default function CartLayout({ children }: LayoutProps<"/cart">) {
  return children;
}
