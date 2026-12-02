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

/**
 * Map of covered countries, rendered on the server as SVG and served as its
 * own cached image (see app/region/[slug]/coverage.svg).
 *
 * - "world": the whole world (Equal Earth), for global plans. Natural Earth
 *   1:110m outlines; small countries are shown as dots.
 * - "zoom": fitted to the covered countries (Mercator), for regional plans.
 *   Detailed 1:50m outlines clipped to the frame. Country labels are returned
 *   separately (coverageLabels) and shown as page text over the image, so they
 *   stay readable at any size.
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

const ANTARCTICA = "010";

function load(topo: unknown): CountryFeature[] {
  const t = topo as Topology<{ countries: GeometryCollection<Props> }>;
  return (feature(t, t.objects.countries) as FeatureCollection<Geometry, Props>).features;
}

/** ISO alpha-2 code for a map feature (features carry ISO numeric ids). */
function alpha2(f: CountryFeature): string | undefined {
  if (f.id != null) return countries.numericToAlpha2(String(f.id));
  if (f.properties.name === "Kosovo") return "XK";
  return undefined;
}

type Shape = { code: string | undefined; feature: CountryFeature };
const withCodes = (fs: CountryFeature[]): Shape[] =>
  fs.filter((f) => f.id !== ANTARCTICA).map((f) => ({ code: alpha2(f), feature: f }));

// ---- Data, computed once per server instance ----

const SHAPES_110 = withCodes(load(world110));
const SHAPES_50 = withCodes(load(world50));
const IN_110 = new Set(SHAPES_110.map((s) => s.code));
const IN_50 = new Set(SHAPES_50.map((s) => s.code));

/** [longitude, latitude] for places too small for the world map, or missing from the data. */
const POINTS: Record<string, [number, number]> = {};
for (const s of SHAPES_50) {
  if (s.code && !IN_110.has(s.code) && !POINTS[s.code]) POINTS[s.code] = geoCentroid(s.feature) as [number, number];
}
// Places with no shape of their own in Natural Earth (overseas regions are part
// of France's shape; the Netherlands Antilles was dissolved in 2010).
Object.assign(POINTS, {
  GI: [-5.35, 36.14], // Gibraltar
  GP: [-61.58, 16.25], // Guadeloupe
  MQ: [-61.02, 14.64], // Martinique
  RE: [55.53, -21.12], // Réunion
  AN: [-68.99, 12.17], // Netherlands Antilles (Curaçao)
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

/** How many covered places appear on the map (as a shape or a dot). */
export function mappedCount(covered: Covered[]): number {
  return covered.filter((c) => IN_110.has(c.code) || IN_50.has(c.code) || POINTS[c.code]).length;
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
    .filter((p) => p === largest || (geoDistance(p.centre, largest.centre) <= MAX_DISTANCE && Math.abs(p.centre[1]) <= 68))
    .map((p) => p.coords);
  return { ...f, geometry: { type: "MultiPolygon", coordinates: near } };
}

function pointFeature(at: [number, number]): Feature {
  return { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: at } };
}

/** A Mercator projection framing the covered countries, clipped to the image. */
function zoomProjection(covered: Covered[]): GeoProjection {
  const { width, height } = MAP_SIZE.zoom;
  const codes = new Set(covered.map((c) => c.code));
  const shapes = SHAPES_110.filter((s) => s.code && codes.has(s.code)).map((s) => mainland(s.feature));
  // Dots count towards the frame only when they're near the covered countries,
  // so a distant territory doesn't zoom the map out.
  const centre = shapes.length ? geoCentroid({ type: "FeatureCollection", features: shapes }) : null;
  const points = covered
    .filter((c) => !IN_110.has(c.code) && POINTS[c.code] && (!centre || geoDistance(POINTS[c.code], centre) <= 0.8))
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
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const round = (v: number) => Math.round(v * 10) / 10;

/** A covered area this small (in square pixels) also gets a dot so it can be seen. */
const TINY_AREA = 40;
/** A covered area this large (square pixels at full size) can hold a label. */
const LABEL_AREA = 2200;
/**
 * Label font size used for overlap checks, in map units. Labels are shown as
 * page text at a fixed size, so this allows for the map being shown smaller
 * than full size (down to about 75%).
 */
const LABEL_SIZE = 15;

export type MapLabel = { name: string; x: number; y: number };

function dot(x: number, y: number, r: number, name: string) {
  return `<circle cx="${round(x)}" cy="${round(y)}" r="${r}"><title>${esc(name)}</title></circle>`;
}

/**
 * Where to label covered countries on a regional map, as percentages of the
 * map's width and height. Largest countries first; labels that would overlap
 * an earlier one, or run off the map, are skipped.
 */
export function coverageLabels(covered: Covered[]): MapLabel[] {
  const { width, height } = MAP_SIZE.zoom;
  const names = new Map(covered.map((c) => [c.code, c.name]));
  const path = geoPath(zoomProjection(covered));
  const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const out: MapLabel[] = [];
  const candidates = SHAPES_50.filter((s) => s.code && names.has(s.code))
    .map((s) => ({ s, main: mainland(s.feature) }))
    .map((c) => ({ ...c, area: path.area(c.main) }))
    .filter((c) => c.area >= LABEL_AREA)
    .sort((a, b) => b.area - a.area);
  for (const { s, main } of candidates) {
    const name = names.get(s.code!)!;
    const [x, y] = path.centroid(main);
    if (!Number.isFinite(x)) continue;
    const w = name.length * LABEL_SIZE * 0.58;
    const box = { x0: x - w / 2 - 4, y0: y - LABEL_SIZE * 0.7, x1: x + w / 2 + 4, y1: y + LABEL_SIZE * 0.7 };
    if (box.x0 < 0 || box.x1 > width || box.y0 < 0 || box.y1 > height) continue;
    if (placed.some((p) => box.x0 < p.x1 && box.x1 > p.x0 && box.y0 < p.y1 && box.y1 > p.y0)) continue;
    placed.push(box);
    out.push({ name, x: round((x / width) * 100), y: round((y / height) * 100) });
  }
  return out;
}

export function coverageSvg(covered: Covered[], mode: MapMode): string {
  const { width, height } = MAP_SIZE[mode];
  const names = new Map(covered.map((c) => [c.code, c.name]));
  const isCovered = (s: Shape) => !!s.code && names.has(s.code);

  let background: string;
  let land: string;
  let dots: string;

  if (mode === "world") {
    background = `<path d="${WORLD_SPHERE}" fill="${COLORS.sea}"/>`;
    land = SHAPES_110.map((s, i) => shapePath(WORLD_PATHS[i], isCovered(s) ? names.get(s.code!) : undefined)).join("");
    dots = covered
      .filter((c) => !IN_110.has(c.code) && POINTS[c.code])
      .map((c) => {
        const at = WORLD_PROJECTION(POINTS[c.code]);
        return at ? dot(at[0], at[1], 4, c.name) : "";
      })
      .join("");
  } else {
    const projection = zoomProjection(covered);
    // Whole pixels are plenty at this size and keep the file small.
    const path = geoPath(projection).digits(0);
    background = `<rect width="${width}" height="${height}" fill="${COLORS.sea}"/>`;
    land = SHAPES_50.map((s) => shapePath(path(s.feature) ?? "", isCovered(s) ? names.get(s.code!) : undefined)).join("");
    const coveredShapes = SHAPES_50.filter(isCovered);
    // Dots for covered places that are missing from the data or too small to see.
    const tiny = coveredShapes
      .filter((s) => path.area(s.feature) > 0 && path.area(s.feature) < TINY_AREA)
      .map((s) => {
        const [x, y] = path.centroid(s.feature);
        return Number.isFinite(x) ? dot(x, y, 6, names.get(s.code!)!) : "";
      });
    const missing = covered
      .filter((c) => !IN_50.has(c.code) && POINTS[c.code])
      .map((c) => {
        const at = projection(POINTS[c.code]);
        const inside = at && at[0] >= 0 && at[0] <= width && at[1] >= 0 && at[1] <= height;
        return inside ? dot(at[0], at[1], 6, c.name) : "";
      });
    dots = [...tiny, ...missing].join("");
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">` +
    background +
    `<g stroke="${COLORS.border}" stroke-width="${mode === "world" ? 0.5 : 0.8}" stroke-linejoin="round">${land}</g>` +
    `<g fill="${COLORS.covered}" stroke="#ffffff" stroke-width="1.5">${dots}</g>` +
    `</svg>`
  );
}

function shapePath(d: string, coveredName: string | undefined): string {
  if (!d) return "";
  return coveredName
    ? `<path d="${d}" fill="${COLORS.covered}"><title>${esc(coveredName)}</title></path>`
    : `<path d="${d}" fill="${COLORS.land}"/>`;
}
