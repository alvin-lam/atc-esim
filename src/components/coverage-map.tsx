import { coverageLabels, mappedCount, MAP_SIZE, type Covered, type MapMode } from "@/lib/coverage-map";

/** Map of covered countries for a region page, with a legend. */
export function CoverageMap({ slug, covered, mode }: { slug: string; covered: Covered[]; mode: MapMode }) {
  const missing = covered.length - mappedCount(covered);
  const labels = mode === "zoom" ? coverageLabels(covered) : [];
  return (
    <figure className="rounded-2xl border border-line bg-card p-4 sm:p-6">
      <div className="relative">
      {/* eslint-disable-next-line @next/next/no-img-element -- a server-generated SVG; nothing to optimise */}
      <img
        src={`/region/${slug}/coverage.svg`}
        width={MAP_SIZE[mode].width}
        height={MAP_SIZE[mode].height}
        alt={`${mode === "world" ? "World map" : "Map"} highlighting the ${covered.length} countries this plan covers`}
        loading="lazy"
        decoding="async"
        className="h-auto w-full rounded-lg"
      />
        {/* Country names as page text so they stay readable; hidden where the map is too small. */}
        {labels.map((l) => (
          <span
            key={l.name}
            aria-hidden
            className="pointer-events-none absolute hidden -translate-x-1/2 -translate-y-1/2 text-[11px] font-semibold whitespace-nowrap text-white sm:block md:text-xs"
            style={{
              left: `${l.x}%`,
              top: `${l.y}%`,
              textShadow: "0 0 2px #0e5a4b, 0 0 2px #0e5a4b, 0 0 3px #0e5a4b",
            }}
          >
            {l.name}
          </span>
        ))}
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
        <span className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-sm bg-brand" /> Covered
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-full border-2 border-white bg-brand ring-1 ring-brand" /> Small
          countries and territories
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-sm bg-line" /> Not covered
        </span>
        {missing > 0 && (
          <span className="basis-full text-xs">
            {missing} covered {missing === 1 ? "area isn't" : "areas aren't"} shown on the map; see the full list below.
          </span>
        )}
      </figcaption>
    </figure>
  );
}
