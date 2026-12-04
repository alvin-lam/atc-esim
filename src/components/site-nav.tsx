"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

const PLAN_LINKS = [
  {
    href: "/destinations",
    label: "Destination",
    note: "170+ countries and territories",
    icon: "📍",
  },
  {
    href: "/#regions",
    label: "Regional",
    note: "One eSIM for a whole region",
    icon: "🗺️",
  },
  {
    href: "/#global",
    label: "Global",
    note: "One eSIM for the world",
    icon: "🌐",
  },
];

const PAGE_LINKS = [
  { href: "/#how", label: "How It Works" },
  { href: "/find-my-esim", label: "Find My eSIM" },
  { href: "/faq", label: "FAQ" },
];

const linkClass = "rounded-full px-3 py-2 text-sm text-muted hover:text-ink";

/**
 * Closes a menu on Esc or on a click outside `root`, while `open` is true.
 * Esc returns focus to the button that opened it.
 */
function useDismiss(
  open: boolean,
  close: () => void,
  root: React.RefObject<HTMLElement | null>,
  button: React.RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        button.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, close, root, button]);
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden
      width="12"
      height="12"
      viewBox="0 0 12 12"
      className={`transition-transform ${open ? "rotate-180" : ""}`}
    >
      <path
        d="M3 4.5 6 7.5 9 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The "eSIM Plans" menu: opens on hover with a mouse, or on click or tap. */
function PlansMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // The kind of pointer that pressed the button, if any ("" for a key press).
  const pointer = useRef("");
  const id = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, root, button);

  return (
    <div
      ref={root}
      className="relative"
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onPointerDown={(e) => (pointer.current = e.pointerType)}
        onClick={() => {
          // With a mouse, hovering has already opened the menu, so a click
          // keeps it open. Touch and keyboard (Enter, Space) toggle it.
          if (pointer.current === "mouse") setOpen(true);
          else setOpen((o) => !o);
          pointer.current = "";
        }}
        className={`flex items-center gap-1 ${linkClass} ${open ? "text-ink" : ""}`}
      >
        eSIM Plans <Chevron open={open} />
      </button>
      <div
        id={id}
        hidden={!open}
        className="absolute top-full left-0 z-40 pt-1.5"
      >
        <ul className="w-72 rounded-2xl border border-line bg-card p-1.5 shadow-lg">
          {PLAN_LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                onClick={close}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
              >
                <span aria-hidden className="text-lg">
                  {l.icon}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-ink">
                    {l.label}
                  </span>
                  <span className="block text-xs text-muted">{l.note}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** On phones and small tablets, every link sits behind one Menu button. */
function MobileMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, root, button);

  return (
    <div ref={root} className="md:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label="Menu"
        onClick={() => setOpen((o) => !o)}
        className="grid size-10 place-items-center rounded-full border border-line bg-card hover:border-ink/30"
      >
        <svg
          aria-hidden
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        >
          {open ? (
            <path d="M6 6l12 12M18 6 6 18" />
          ) : (
            <path d="M4 7h16M4 12h16M4 17h16" />
          )}
        </svg>
      </button>
      <div
        id={id}
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-line bg-paper px-4 pt-2 pb-4 shadow-lg sm:px-6"
      >
        <p className="px-3 pt-2 pb-1 text-xs font-semibold text-muted">
          eSIM Plans
        </p>
        <ul>
          {PLAN_LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                onClick={close}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-brand-soft"
              >
                <span aria-hidden className="text-lg">
                  {l.icon}
                </span>
                <span>
                  <span className="block text-sm font-semibold">{l.label}</span>
                  <span className="block text-xs text-muted">{l.note}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <ul className="mt-2 border-t border-line pt-2">
          {PAGE_LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                onClick={close}
                className="block rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-brand-soft"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The header's main navigation. `cart` is the cart button, shown at every width. */
export function SiteNav({ cart }: { cart: ReactNode }) {
  return (
    <nav
      aria-label="Main"
      className="flex items-center gap-2 max-[359px]:gap-1.5 lg:gap-4"
    >
      <div className="hidden items-center gap-1 md:flex lg:gap-4">
        <PlansMenu />
        {PAGE_LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`${linkClass} ${l.href === "/#how" ? "hidden lg:block" : ""}`}
          >
            {l.label}
          </Link>
        ))}
      </div>
      {cart}
      <MobileMenu />
    </nav>
  );
}
