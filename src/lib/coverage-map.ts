import "server-only";
import {
  geoArea,
  geoCentroid,
  geoDistance,
  geoEqualEarth,
  geoMercator,
  geoPath,
  type GeoProjection,
} from "d3-geo";
import type { Feature, FeatureCollection, Geometry, Polygon } from "geojson";
import countries from "i18n-iso-countries";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world110 from "world-atlas/countries-110m.json";
import world50 from "world-atlas/countries-50m.json";
import en from "i18n-iso-countries/langs/en.json";

/**
 * Map of covered countries, rendered on the server as SVG and served as its
 * own cached image (see app/region/[slug]/coverage.svg).
 *
 * - "world": the whole world (Equal Earth), for global plans. Natural Earth
 *   1:110m outlines.
 * - "zoom": fitted to the covered countries (Mercator), for regional plans.
 *   Detailed 1:50m outlines clipped to the frame.
 */

export type Covered = { code: string; name: string };
export type MapMode = "world" | "zoom";

type Props = { name: string };
type CountryFeature = Feature<Geometry, Props>;

export const MAP_SIZE: Record<MapMode, { width: number; height: number }> = {
  world: { width: 960, height: 470 },
  zoom: { width: 960, height: 560 },
};

const COLORS = {
  sea: "#eaf1f4",
  land: "#e2ded5",
  covered: "#0e5a4b",
  border: "#ffffff",
};

/**
 * Places too small to see at normal size that get a dot when covered: Europe's
 * microstates, plus Hong Kong and Macao. Other small places get no dot.
 */
const DOT_PLACES = ["AD", "LI", "MC", "MT", "SM", "VA", "HK", "MO"];
/** Dot radius in map pixels. The zoomed-in map is enlarged, so its dots start smaller. */
const DOT_RADIUS: Record<MapMode, number> = { world: 3.2, zoom: 5 };

/** English country names for shapes that aren't covered, shown on hover. */
countries.registerLocale(en);
/** Everyday names where the library's are formal or ambiguous. */
const SHORT_NAMES: Record<string, string> = {
  LA: "Laos",
  SY: "Syria",
  MD: "Moldova",
  BN: "Brunei",
  FM: "Micronesia",
  VA: "Vatican City",
  CD: "DR Congo",
  CG: "Republic of the Congo",
  MF: "Saint Martin",
  SX: "Sint Maarten",
  BQ: "Caribbean Netherlands",
  TW: "Taiwan",
  HK: "Hong Kong",
  MO: "Macao",
  VG: "British Virgin Islands",
};
const ALL_NAMES = countries.getNames("en", { select: "all" }) as Record<
  string,
  string[]
>;
function shapeName(s: Shape): string {
  if (s.code && SHORT_NAMES[s.code]) return SHORT_NAMES[s.code];
  // The first name if it is short and plain ("United Kingdom"), else the shortest
  // everyday alternative ("Russia" for "Russian Federation"), skipping "UK"-style abbreviations.
  const names = s.code ? ALL_NAMES[s.code] : undefined;
  if (names?.length) {
    if (names[0].length <= 16 && !names[0].includes(",")) return names[0];
    const plain = names
      .filter(
        (n) => !n.includes(",") && !n.includes(".") && n !== n.toUpperCase(),
      )
      .sort((a, b) => a.length - b.length)[0];
    if (plain) return plain;
  }
  return s.feature.properties.name || "";
}

const ANTARCTICA = "010";

function load(topo: unknown): CountryFeature[] {
  const t = topo as Topology<{ countries: GeometryCollection<Props> }>;
  return (feature(t, t.objects.countries) as FeatureCollection<Geometry, Props>)
    .features;
}

/** ISO alpha-2 code for a map feature (features carry ISO numeric ids). */
function alpha2(f: CountryFeature): string | undefined {
  if (f.id != null) return countries.numericToAlpha2(String(f.id));
  if (f.properties.name === "Kosovo") return "XK";
  return undefined;
}

type Shape = { code: string | undefined; feature: CountryFeature };
const withCodes = (fs: CountryFeature[]): Shape[] =>
  fs
    .filter((f) => f.id !== ANTARCTICA)
    .map((f) => ({ code: alpha2(f), feature: f }));

// ---- Data, computed once per server instance ----

const SHAPES_110 = withCodes(load(world110));
const SHAPES_50 = withCodes(load(world50));
const IN_110 = new Set(SHAPES_110.map((s) => s.code));
const IN_50 = new Set(SHAPES_50.map((s) => s.code));

/** [longitude, latitude] for small places, so a regional map frames them too. */
const POINTS: Record<string, [number, number]> = {};
for (const s of SHAPES_50) {
  if (s.code && !IN_110.has(s.code) && !POINTS[s.code])
    POINTS[s.code] = geoCentroid(s.feature) as [number, number];
}
// Places with no shape of their own in Natural Earth (overseas regions are part
// of France's shape; the Netherlands Antilles was dissolved in 2010).
Object.assign(POINTS, {
  GI: [-5.35, 36.14], // Gibraltar
  GP: [-61.58, 16.25], // Guadeloupe
  MQ: [-61.02, 14.64], // Martinique
  RE: [55.53, -21.12], // Réunion
  "BQ-BO": [-68.26, 12.18], // Bonaire
  "BQ-SA": [-63.24, 17.63], // Saba
  "BQ-SE": [-62.97, 17.49], // Sint Eustatius
});

// The world layout never changes, so it is computed once.
const WORLD_PROJECTION = geoEqualEarth().fitExtent(
  [
    [4, 4],
    [MAP_SIZE.world.width - 4, MAP_SIZE.world.height - 4],
  ],
  { type: "Sphere" },
);
const WORLD_PATH = geoPath(WORLD_PROJECTION).digits(1);
const WORLD_SPHERE = WORLD_PATH({ type: "Sphere" }) ?? "";
const WORLD_PATHS = SHAPES_110.map((s) => WORLD_PATH(s.feature) ?? "");
// Detailed world outlines, only drawn for the zoomed-in version, so built on first use.
let worldPaths50: string[] | undefined;
const worldPathsDetailed = () =>
  (worldPaths50 ??= SHAPES_50.map(
    (s) => geoPath(WORLD_PROJECTION).digits(1)(s.feature) ?? "",
  ));

/**
 * How many covered places have a shape on the map. Very small ones may only be
 * visible once zoomed in; places with no shape in the data aren't drawn.
 */
export function mappedCount(covered: Covered[]): number {
  return covered.filter((c) => IN_50.has(c.code)).length;
}

/**
 * Covered places that are drawn only after zooming in. The world map uses
 * simpler 1:110m outlines at normal size, which leave out small countries and
 * islands; the detailed version loaded on zoom includes them.
 */
export function zoomOnly(covered: Covered[], mode: MapMode): Covered[] {
  return mode === "world"
    ? covered.filter((c) => IN_50.has(c.code) && !IN_110.has(c.code))
    : [];
}

// ---- Framing for regional maps ----

/**
 * Keeps only the parts of a country near its largest landmass, so overseas
 * territories (French Guiana for France, Hawaii and Alaska for the US) and
 * polar islands don't stretch a regional frame. Those parts are still drawn;
 * they just don't decide where the map is centred.
 */
function mainland(f: CountryFeature): CountryFeature {
  if (f.geometry.type !== "MultiPolygon") return f;
  const parts = f.geometry.coordinates.map((coords) => {
    const poly: Polygon = { type: "Polygon", coordinates: coords };
    return { coords, area: geoArea(poly), centre: geoCentroid(poly) };
  });
  const largest = parts.reduce((a, b) => (b.area > a.area ? b : a));
  const MAX_DISTANCE = 0.45; // radians, about 26 degrees of arc
  // Polar islands (Svalbard, the Canadian Arctic) are left out too: the regional
  // Mercator view stretches high latitudes so much that they'd zoom the map out.
  const near = parts
    .filter(
      (p) =>
        p === largest ||
        (geoDistance(p.centre, largest.centre) <= MAX_DISTANCE &&
          Math.abs(p.centre[1]) <= 68),
    )
    .map((p) => p.coords);
  return { ...f, geometry: { type: "MultiPolygon", coordinates: near } };
}

function pointFeature(at: [number, number]): Feature {
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "Point", coordinates: at },
  };
}

/** A Mercator projection framing the covered countries, clipped to the image. */
function zoomProjection(covered: Covered[]): GeoProjection {
  const { width, height } = MAP_SIZE.zoom;
  const codes = new Set(covered.map((c) => c.code));
  const shapes = SHAPES_110.filter((s) => s.code && codes.has(s.code)).map(
    (s) => mainland(s.feature),
  );
  // Dots count towards the frame only when they're near the covered countries,
  // so a distant territory doesn't zoom the map out.
  const centre = shapes.length
    ? geoCentroid({ type: "FeatureCollection", features: shapes })
    : null;
  const points = covered
    .filter(
      (c) =>
        !IN_110.has(c.code) &&
        POINTS[c.code] &&
        (!centre || geoDistance(POINTS[c.code], centre) <= 0.8),
    )
    .map((c) => pointFeature(POINTS[c.code]));
  const pad = 40;
  return geoMercator()
    .fitExtent(
      [
        [pad, pad],
        [width - pad, height - pad],
      ],
      { type: "FeatureCollection", features: [...shapes, ...points] },
    )
    .clipExtent([
      [0, 0],
      [width, height],
    ]);
}

// ---- Rendering ----

const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

/**
 * "standard" is the light map shown on the page. "high" is loaded only when a
 * visitor zooms in: detailed outlines, finer coordinates, and borders that stay
 * one pixel wide however far it is enlarged.
 */
export type MapDetail = "standard" | "high";

export function coverageSvg(
  covered: Covered[],
  mode: MapMode,
  detail: MapDetail = "standard",
): string {
  const high = detail === "high";
  const { width, height } = MAP_SIZE[mode];
  const names = new Map(covered.map((c) => [c.code, c.name]));

  let background: string;
  let land: string;
  let dots: string;

  if (mode === "world") {
    background = `<path d="${WORLD_SPHERE}" fill="${COLORS.sea}"/>`;
    const shapes = high ? SHAPES_50 : SHAPES_110;
    const paths = high ? worldPathsDetailed() : WORLD_PATHS;
    land = shapes.map((s, i) => shapePath(paths[i], s, names)).join("");
    dots = dotMarks(covered, WORLD_PROJECTION, mode, high);
  } else {
    const projection = zoomProjection(covered);
    // Whole pixels are plenty at normal size and keep the file small; the
    // zoomed-in version needs finer coordinates.
    const path = geoPath(projection).digits(high ? 1 : 0);
    background = `<rect width="${width}" height="${height}" fill="${COLORS.sea}"/>`;
    land = SHAPES_50.map((s) =>
      shapePath(path(s.feature) ?? "", s, names),
    ).join("");
    dots = dotMarks(covered, projection, mode, high);
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">` +
    background +
    (high
      ? // Borders keep a constant on-screen width when enlarged.
        `<g stroke="${COLORS.border}" stroke-width="1" stroke-linejoin="round">${land.replaceAll("<path ", '<path vector-effect="non-scaling-stroke" ')}</g>`
      : `<g stroke="${COLORS.border}" stroke-width="${mode === "world" ? 0.5 : 0.8}" stroke-linejoin="round">${land}</g>`) +
    dots +
    `</svg>`
  );
}

/** Where a covered dot place sits, as [longitude, latitude]. */
function dotAt(code: string): [number, number] | undefined {
  if (POINTS[code]) return POINTS[code];
  const shape = SHAPES_50.find((s) => s.code === code);
  return shape ? (geoCentroid(shape.feature) as [number, number]) : undefined;
}

/** Covered places in DOT_PLACES that land inside the frame. */
function dotPlaces(
  covered: Covered[],
  projection: GeoProjection,
  mode: MapMode,
): { c: Covered; x: number; y: number }[] {
  const { width, height } = MAP_SIZE[mode];
  return covered.flatMap((c) => {
    if (!DOT_PLACES.includes(c.code)) return [];
    const at = dotAt(c.code);
    const xy = at && projection(at);
    if (!xy || xy[0] < 0 || xy[1] < 0 || xy[0] > width || xy[1] > height)
      return [];
    return [{ c, x: xy[0], y: xy[1] }];
  });
}

/** Dots, with a name and status for the hover and tap label like country shapes. */
function dotMarks(
  covered: Covered[],
  projection: GeoProjection,
  mode: MapMode,
  high: boolean,
): string {
  const r = DOT_RADIUS[mode] * (high ? 0.4 : 1);
  return dotPlaces(covered, projection, mode)
    .map(
      ({ c, x, y }) =>
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${COLORS.covered}" stroke="${COLORS.border}" stroke-width="1.2"${high ? ' vector-effect="non-scaling-stroke"' : ""} data-n="${esc(c.name)}" data-s="c"/>`,
    )
    .join("");
}

/**
 * One country shape. data-n (name) and data-s (status: c = covered, n = not
 * covered) let the page show a label on hover or tap.
 */
function shapePath(d: string, s: Shape, covered: Map<string, string>): string {
  if (!d) return "";
  const name = (s.code && covered.get(s.code)) || shapeName(s);
  const status = s.code && covered.has(s.code) ? "c" : "n";
  const fill = status === "c" ? COLORS.covered : COLORS.land;
  return `<path d="${d}" fill="${fill}" data-n="${esc(name)}" data-s="${status}"/>`;
}

/** True when the map draws at least one dot. */
export function hasDots(covered: Covered[], mode: MapMode): boolean {
  const projection =
    mode === "world" ? WORLD_PROJECTION : zoomProjection(covered);
  return dotPlaces(covered, projection, mode).length > 0;
}
