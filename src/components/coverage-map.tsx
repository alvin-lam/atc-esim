import {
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
  alt,
  single = false,
}: {
  src: string;
  covered: Covered[];
  mode: MapMode;
  /** Replaces the default "Map highlighting the N countries this plan covers". */
  alt?: string;
  /** A map of one country or territory: no notes about places off the map. */
  single?: boolean;
}) {
  const missing = covered.length - mappedCount(covered);
  const small = zoomOnly(covered, mode);
  // Name a couple of well-known examples when they're among them.
  const WELL_KNOWN = ["SG", "HK", "MT", "BH", "MU", "LU"];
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
        alt={
          alt ??
          `${mode === "world" ? "World map" : "Map"} highlighting the ${covered.length} countries this plan covers`
        }
      />
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
        <span className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-sm bg-brand" />
          Covered
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-sm bg-line" /> Not covered
        </span>
        {!single && (small.length > 0 || missing > 0) && (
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
