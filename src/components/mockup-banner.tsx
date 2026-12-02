/** Marks a page as a design mockup that isn't published yet. */
export function MockupBanner({ note }: { note: string }) {
  return (
    <div className="border-b border-amber-200 bg-amber-50">
      <p className="mx-auto max-w-6xl px-4 py-2.5 text-sm text-amber-900 sm:px-6">
        <strong className="font-semibold">Mockup.</strong> {note}
      </p>
    </div>
  );
}
