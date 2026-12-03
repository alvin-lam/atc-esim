import {
  hasDots,
  mappedCount,
  MAP_SIZE,
  zoomOnly,
  type Covered,
  type MapMode,
} from "@/lib/coverage-map";
import { ZoomableImage } from "./zoomable-image";

/**
 * Map of covered countries with a legend, for region and plan pages. `src` is
 * the map's address (e.g. /region/europe/coverage.svg). Country names show on
 * hover or tap.
 */
export function CoverageMap({
  src,
  covered,
  mode,
}: {
  src: string;
  covered: Covered[];
  mode: MapMode;
}) {
  const dotsShown = hasDots(covered, mode);
  const missing = covered.length - mappedCount(covered);
  const small = zoomOnly(covered, mode);
  // Name a couple of well-known examples when they're among them.
  const WELL_KNOWN = ["SG", "BH", "MU", "LU"];
  const examples = small
    .filter((c) => WELL_KNOWN.includes(c.code))
    .sort((a, b) => WELL_KNOWN.indexOf(a.code) - WELL_KNOWN.indexOf(b.code))
    .slice(0, 2)
    .map((c) => c.name);
  return (
    <figure className="rounded-2xl border border-line bg-card p-4 sm:p-6">
      <ZoomableImage
        src={src}
        detailedSrc={`${src}?detail=high`}
        interactive
        width={MAP_SIZE[mode].width}
        height={MAP_SIZE[mode].height}
        alt={`${mode === "world" ? "World map" : "Map"} highlighting the ${covered.length} countries this plan covers`}
      />
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
        {/* Microstates, Hong Kong and Macao are marked with a dot; both mean covered. */}
        <span className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-sm bg-brand" />
          {dotsShown && (
            <span
              aria-hidden
              className="-ml-1 size-2.5 rounded-full bg-brand ring-1 ring-white"
            />
          )}
          Covered
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-sm bg-line" /> Not covered
        </span>
        <span className="hidden basis-full text-xs sm:block">
          Hover over a country to see its name.
        </span>
        <span className="basis-full text-xs sm:hidden">
          Tap a country to see its name.
        </span>
        {(small.length > 0 || missing > 0) && (
          <span className="basis-full text-xs">
            {small.length > 0 &&
              `${small.length} small covered ${small.length === 1 ? "place" : "places"}${
                examples.length ? `, such as ${examples.join(" and ")},` : ""
              } ${small.length === 1 ? "appears" : "appear"} when you zoom in. `}
            {missing > 0 &&
              `${missing} covered ${missing === 1 ? "area isn't" : "areas aren't"} on the map at all. `}
            See the full list below.
          </span>
        )}
      </figcaption>
    </figure>
  );
}
