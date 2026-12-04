import "server-only";
import {
  geoArea,
  geoBounds,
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
import { tidyPlaceName } from "@/lib/place-name";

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
  CD: "Congo, D.R.",
  CG: "Congo, Rep.",
  MF: "St. Martin",
  SX: "St. Maarten",
  RE: "Réunion",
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
  return tidyPlaceName(rawShapeName(s));
}
function rawShapeName(s: Shape): string {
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
  "BQ-SE": [-62.97, 17.49], // St. Eustatius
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
function mainland(f: CountryFeature, tight = false): CountryFeature {
  if (f.geometry.type !== "MultiPolygon") return f;
  const parts = f.geometry.coordinates.map((coords) => {
    const poly: Polygon = { type: "Polygon", coordinates: coords };
    return { coords, area: geoArea(poly), centre: geoCentroid(poly) };
  });
  const largest = parts.reduce((a, b) => (b.area > a.area ? b : a));
  const total = parts.reduce((sum, p) => sum + p.area, 0);
  // `tight` (country maps): islands under 0.5% of the land are left out, and
  // so are islands under 5% more than about 5 degrees beyond the main landmass
  // (Portugal's Azores and Madeira). Tasmania, Corsica and Mallorca stay in.
  const [[bx0, by0], [bx1, by1]] = geoBounds({
    type: "Polygon",
    coordinates: largest.coords,
  });
  const nearLargest = ([x, y]: [number, number]) =>
    x >= bx0 - 5 && x <= bx1 + 5 && y >= by0 - 5 && y <= by1 + 5;
  const bigEnough = (p: (typeof parts)[number]) =>
    !tight ||
    p.area >= 0.05 * total ||
    (p.area >= 0.005 * total && nearLargest(p.centre));
  const MAX_DISTANCE = 0.45; // radians, about 26 degrees of arc
  // Polar islands (Svalbard, the Canadian Arctic) are left out too: the regional
  // Mercator view stretches high latitudes so much that they'd zoom the map out.
  const near = parts
    .filter(
      (p) =>
        p === largest ||
        (geoDistance(p.centre, largest.centre) <= MAX_DISTANCE &&
          Math.abs(p.centre[1]) <= 68 &&
          bigEnough(p)),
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

  if (mode === "world") {
    background = `<path d="${WORLD_SPHERE}" fill="${COLORS.sea}"/>`;
    const shapes = high ? SHAPES_50 : SHAPES_110;
    const paths = high ? worldPathsDetailed() : WORLD_PATHS;
    land = shapes.map((s, i) => shapePath(paths[i], s, names)).join("");
  } else {
    const projection = zoomProjection(covered);
    // Whole pixels are plenty at normal size and keep the file small; the
    // zoomed-in version needs finer coordinates.
    const path = geoPath(projection).digits(high ? 1 : 0);
    background = `<rect width="${width}" height="${height}" fill="${COLORS.sea}"/>`;
    land = SHAPES_50.map((s) =>
      shapePath(path(s.feature) ?? "", s, names),
    ).join("");
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">` +
    background +
    (high
      ? // Borders keep a constant on-screen width when enlarged.
        `<g stroke="${COLORS.border}" stroke-width="1" stroke-linejoin="round">${land.replaceAll("<path ", '<path vector-effect="non-scaling-stroke" ')}</g>`
      : `<g stroke="${COLORS.border}" stroke-width="${mode === "world" ? 0.5 : 0.8}" stroke-linejoin="round">${land}</g>`) +
    `</svg>`
  );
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

// ---- One country or territory ----

/**
 * Country maps use Natural Earth 1:10m outlines where detail matters (small
 * places, and every zoomed-in version). The file is large, so it is loaded only
 * when a country map is drawn.
 */
let shapes10: Promise<Shape[]> | undefined;
const loadShapes10 = () =>
  (shapes10 ??= import("world-atlas/countries-10m.json").then((m) =>
    withCodes(load(m.default).map(rewound)),
  ));

/**
 * A few 1:10m outlines (the Maldives) are wound the wrong way, which makes a map
 * fill everything outside them. A polygon covering more than half the globe is
 * turned back the right way.
 */
function rewound(f: CountryFeature): CountryFeature {
  const g = f.geometry;
  if (g.type !== "Polygon" && g.type !== "MultiPolygon") return f;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  const fixed = polys.map((rings) =>
    geoArea({ type: "Polygon", coordinates: rings }) > 2 * Math.PI
      ? rings.map((r) => [...r].reverse())
      : rings,
  );
  return {
    ...f,
    geometry:
      g.type === "Polygon"
        ? { type: "Polygon", coordinates: fixed[0] }
        : { type: "MultiPolygon", coordinates: fixed },
  };
}

/** Places with no outline of their own, drawn as part of another country's. */
const PART_OF: Record<string, string> = {
  GF: "FR",
  GP: "FR",
  MQ: "FR",
  RE: "FR",
  "BQ-BO": "NL",
  "BQ-SA": "NL",
  "BQ-SE": "NL",
};
POINTS.GF ??= [-53.1, 3.9]; // French Guiana
/** Only in the 1:10m outlines. */
const ONLY_IN_10M = new Set(["GI"]);

/** True when the map data may have an outline for this place (see `countrySvg`). */
function mayHaveShape(code: string): boolean {
  return IN_50.has(code) || ONLY_IN_10M.has(code) || code in PART_OF;
}

/**
 * A place drawn smaller than this (square pixels) isn't worth a map: the
 * Maldives' atolls, or Vatican City, which the map data stores as a line.
 */
const MIN_PLACE_AREA = 40;

/**
 * Places large enough to pass MIN_PLACE_AREA whose outline is still too coarse
 * to read as a place at country zoom (Gibraltar draws as a rough wedge).
 */
const NO_COUNTRY_MAP = new Set(["GI"]);

/**
 * The pieces of a parent country's outline that belong to a place in PART_OF:
 * each piece goes to the nearest of that parent's listed places, within about
 * 1.7 degrees, so Saba and St. Eustatius don't share an island.
 */
function partFeature(
  code: string,
  name: string,
  shapes: Shape[],
): CountryFeature | undefined {
  const parent = shapes.find((s) => s.code === PART_OF[code]);
  if (!parent || !POINTS[code]) return undefined;
  const g = parent.feature.geometry;
  const polys =
    g.type === "MultiPolygon"
      ? g.coordinates
      : g.type === "Polygon"
        ? [g.coordinates]
        : [];
  const siblings = Object.keys(PART_OF).filter(
    (c) => PART_OF[c] === PART_OF[code] && POINTS[c],
  );
  const keep = polys.filter((coords) => {
    const centre = geoCentroid({ type: "Polygon", coordinates: coords });
    const nearest = siblings.reduce((a, b) =>
      geoDistance(centre, POINTS[b]) < geoDistance(centre, POINTS[a]) ? b : a,
    );
    return nearest === code && geoDistance(centre, POINTS[code]) < 0.03;
  });
  if (!keep.length) return undefined;
  return {
    type: "Feature",
    properties: { name },
    geometry: { type: "MultiPolygon", coordinates: keep },
  };
}

/**
 * A Mercator projection centred on one place with a thin margin of neighbors
 * and sea around it. Overseas parts are left out of the frame (see
 * `mainland`), and so are small or far-flung islands, so specks like South
 * Africa's Prince Edward Islands or Portugal's Azores don't zoom the map out
 * (they are still drawn when they fall inside it). A frame that crosses the 180th meridian (New Zealand, Fiji) is rotated
 * to stay in one piece, and very small places get a minimum frame.
 */
function countryProjection(land: CountryFeature): {
  projection: GeoProjection;
  span: number;
} {
  const { width, height } = MAP_SIZE.zoom;
  const [[x0, y0], [x1raw, y1]] = geoBounds(mainland(land, true));
  const x1 = x1raw < x0 ? x1raw + 360 : x1raw;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const ZOOM = 1.15; // the frame is the place's size times this
  const dx = Math.max((x1 - x0) * ZOOM, 0.12) / 2;
  const dy = Math.max((y1 - y0) * ZOOM, 0.07) / 2;
  const frame: Feature = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "MultiPoint",
      coordinates: [
        [cx - dx, Math.max(-85, cy - dy)],
        [cx + dx, Math.min(85, cy + dy)],
      ],
    },
  };
  const pad = 20;
  const projection = geoMercator()
    .rotate([-cx, 0])
    .fitExtent(
      [
        [pad, pad],
        [width - pad, height - pad],
      ],
      frame,
    )
    .clipExtent([
      [0, 0],
      [width, height],
    ]);
  return { projection, span: dx * 2 };
}

/**
 * Islands that fall outside a country map's frame but matter to travelers get
 * a small inset box in a corner, like Alaska and Hawaii on a U.S. map. `has`
 * picks the country's pieces by their centre (longitude, latitude). Insets in
 * the same corner sit side by side.
 */
type Corner = "bl" | "br" | "tl" | "tr";
type Inset = {
  name: string;
  corner: Corner;
  has: (lon: number, lat: number) => boolean;
  width?: number;
  height?: number;
  /** Draw with the lighter 1:50m outline at normal size (Alaska's detailed coastline alone would double the U.S. map). */
  light?: boolean;
};
const INSETS: Record<string, Inset[]> = {
  US: [
    {
      name: "Alaska",
      corner: "bl",
      has: (x, y) => y > 50 && (x < -129 || x > 170),
      width: 210,
      height: 140,
      light: true,
    },
    {
      name: "Hawaii",
      corner: "bl",
      has: (x, y) => x > -161 && x < -154 && y > 18 && y < 23,
    },
  ],
  ES: [
    { name: "Canary Islands", corner: "bl", has: (x, y) => x < -13 && y < 30 },
  ],
  PT: [
    {
      name: "Azores",
      corner: "tl",
      has: (x) => x < -24,
      width: 220,
      height: 130,
    },
    {
      name: "Madeira",
      corner: "bl",
      has: (x, y) => x > -18 && x < -15 && y > 32 && y < 34, // not the Selvagens
    },
  ],
  JP: [
    {
      name: "Okinawa",
      corner: "br",
      // Okinawa, Miyako and Yaeyama. The Daito, Senkaku and Amami islands are
      // left out because they would stretch the box and shrink the rest.
      has: (x, y) =>
        x > 122 && x < 128.5 && y < 27.1 && y > 23.5 && !(x < 124 && y > 25.5),
      width: 260,
      height: 160,
    },
  ],
  GB: [{ name: "Shetland", corner: "tr", has: (_, y) => y > 59.7 }],
};

/** The inset boxes for one country map, drawn over its corners. */
function insetsSvg(
  code: string,
  own: CountryFeature,
  ownDetailed: CountryFeature,
  name: string,
  shapes: Shape[],
): string {
  const list = INSETS[code];
  if (!list) return "";
  const polygons = (f: CountryFeature) =>
    f.geometry.type === "MultiPolygon"
      ? f.geometry.coordinates
      : f.geometry.type === "Polygon"
        ? [f.geometry.coordinates]
        : [];
  const { width: W, height: H } = MAP_SIZE.zoom;
  const used: Record<Corner, number> = { bl: 0, br: 0, tl: 0, tr: 0 };
  const covered = new Map([[code, name]]);
  return list
    .map((inset) => {
      const pick = (f: CountryFeature) =>
        polygons(f).filter((coords) => {
          const [x, y] = geoCentroid({ type: "Polygon", coordinates: coords });
          return inset.has(x, y);
        });
      const light = inset.light ? pick(own) : [];
      const keep = light.length ? light : pick(ownDetailed);
      if (!keep.length) return "";
      const islands: CountryFeature = {
        type: "Feature",
        properties: { name },
        geometry: { type: "MultiPolygon", coordinates: keep },
      };
      const w = inset.width ?? 170;
      const h = inset.height ?? 120;
      const label = 18; // room for the name under the islands
      const [lon] = geoCentroid(islands);
      const projection = geoMercator()
        .rotate([-lon, 0])
        .fitExtent(
          [
            [10, 10],
            [w - 10, h - 10 - label],
          ],
          islands,
        )
        .clipExtent([
          [0, 0],
          [w, h],
        ]);
      const path = geoPath(projection).digits(1);
      // Neighbors give context (Canada beside Alaska, Morocco near the Canaries).
      const land =
        shapes
          .filter((s) => s.code !== code)
          .map((s) => shapePath(path(s.feature) ?? "", s, covered))
          .join("") +
        `<path d="${path(islands) ?? ""}" fill="${COLORS.covered}" data-n="${esc(name)}" data-s="c"/>`;
      const left = inset.corner.endsWith("l");
      const top = inset.corner.startsWith("t");
      const x = left
        ? 12 + used[inset.corner]
        : W - 12 - w - used[inset.corner];
      const y = top ? 12 : H - 12 - h;
      used[inset.corner] += w + 10;
      return (
        `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" overflow="hidden">` +
        `<rect width="${w}" height="${h}" fill="${COLORS.sea}"/>` +
        `<g stroke="${COLORS.border}" stroke-width="0.8" stroke-linejoin="round">${land}</g>` +
        `<text x="8" y="${h - 8}" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="600" fill="#3f4650" pointer-events="none">${esc(inset.name)}</text>` +
        `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="6" fill="none" stroke="#9aa4ab" stroke-width="1" pointer-events="none"/>` +
        `</svg>`
      );
    })
    .join("");
}

/**
 * State, province, canton and region lines inside 20 countries (US, Canada,
 * Australia, Mexico, Brazil, Argentina, Germany, Switzerland, Austria, Spain,
 * Italy, France, UK, Japan, China, India, Malaysia, UAE, South Africa, New
 * Zealand), keyed by ISO code. Built from Natural Earth by
 * scripts/build-admin1-lines.sh; loaded only for country maps.
 */
let adminLines: Promise<Record<string, FeatureCollection>> | undefined;
const loadAdminLines = () =>
  (adminLines ??= import("@/assets/admin1-lines.json").then((m) => {
    const t = m.default as unknown as Topology;
    return Object.fromEntries(
      Object.entries(t.objects).map(([code, obj]) => [
        code,
        feature(t, obj) as FeatureCollection,
      ]),
    );
  }));

/** The map for a country or territory page, or null when there's no outline for it. */
export async function countrySvg(
  place: Covered,
  detail: MapDetail = "standard",
): Promise<string | null> {
  const high = detail === "high";
  if (!mayHaveShape(place.code) || NO_COUNTRY_MAP.has(place.code)) return null;
  const fine = await loadShapes10();
  const own = fine.find((s) => s.code === place.code);
  const part = own ? undefined : partFeature(place.code, place.name, fine);
  const feature = own?.feature ?? part;
  if (!feature) return null;

  const { projection, span } = countryProjection(feature);
  if (geoPath(projection).area(feature) < MIN_PLACE_AREA) return null;
  // Large countries look the same with lighter outlines at normal size.
  const shapes = high || span < 12 ? fine : SHAPES_50;
  // Small places need finer coordinates to keep their shape.
  const path = geoPath(projection).digits(high || span < 2 ? 1 : 0);
  const covered = new Map(own ? [[place.code, place.name]] : []);
  // The place itself is drawn last, so a country around it (Italy around San
  // Marino and Vatican City) can't cover it.
  let land = shapes
    .filter((s) => s.code !== place.code)
    .map((s) => shapePath(path(s.feature) ?? "", s, covered))
    .join("");
  if (own) land += shapePath(path(own.feature) ?? "", own, covered);
  if (part) {
    const d = path(part);
    if (d)
      land += `<path d="${d}" fill="${COLORS.covered}" data-n="${esc(place.name)}" data-s="c"/>`;
  }
  // Inner lines sit on top, slightly fainter than country borders, and let
  // hover and tap pass through to the country underneath.
  const lines = own && (await loadAdminLines())[place.code];
  const inner = lines ? (path(lines) ?? "") : "";
  const innerSvg = inner
    ? `<path d="${inner}" fill="none" stroke="${COLORS.border}" stroke-opacity="0.85" stroke-width="0.9" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"${high ? ' vector-effect="non-scaling-stroke"' : ""}/>`
    : "";
  const insets = own
    ? // Neighbors in insets, and insets marked `light`, use the lighter 1:50m
      // outlines unless zoomed in.
      insetsSvg(
        place.code,
        high
          ? own.feature
          : (SHAPES_50.find((s) => s.code === place.code)?.feature ??
              own.feature),
        own.feature,
        place.name,
        high ? fine : SHAPES_50,
      )
    : "";
  const { width, height } = MAP_SIZE.zoom;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">` +
    `<rect width="${width}" height="${height}" fill="${COLORS.sea}"/>` +
    (high
      ? `<g stroke="${COLORS.border}" stroke-width="1" stroke-linejoin="round">${land.replaceAll("<path ", '<path vector-effect="non-scaling-stroke" ')}</g>`
      : `<g stroke="${COLORS.border}" stroke-width="0.8" stroke-linejoin="round">${land}</g>`) +
    innerSvg +
    (high
      ? insets.replaceAll("<path ", '<path vector-effect="non-scaling-stroke" ')
      : insets) +
    `</svg>`
  );
}
