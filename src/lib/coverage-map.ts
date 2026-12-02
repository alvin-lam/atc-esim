import "server-only";
import { geoArea, geoCentroid, geoDistance, geoEqualEarth, geoMercator, geoPath, type GeoProjection } from "d3-geo";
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
 * - "world": the whole world, for global plans.
 * - "zoom": fitted to the covered countries, for regional plans.
 *
 * Shapes come from Natural Earth via world-atlas at 1:110m. Countries too small
 * to draw at that scale (Singapore, Malta, Hong Kong...) are shown as dots,
 * positioned from the 1:50m data or, failing that, from known coordinates.
 */

export type Covered = { code: string; name: string };
export type MapMode = "world" | "zoom";

type Props = { name: string };
type CountryFeature = Feature<Geometry, Props>;

export const MAP_SIZE: Record<MapMode, { width: number; height: number }> = {
  world: { width: 960, height: 470 },
  zoom: { width: 960, height: 560 },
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

// ---- Data, computed once per server instance ----

const SHAPES = load(world110)
  .filter((f) => f.id !== ANTARCTICA)
  .map((f) => ({ code: alpha2(f), feature: f }));
const DRAWN = new Set(SHAPES.map((s) => s.code));

/** [longitude, latitude] for places drawn as dots. */
const POINTS: Record<string, [number, number]> = {};
for (const f of load(world50)) {
  const code = alpha2(f);
  if (code && !DRAWN.has(code) && !POINTS[code]) POINTS[code] = geoCentroid(f) as [number, number];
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

// The world layout never changes, so its outlines are computed once.
const WORLD_PROJECTION = geoEqualEarth().fitSize([MAP_SIZE.world.width, MAP_SIZE.world.height], {
  type: "FeatureCollection",
  features: SHAPES.map((s) => s.feature),
});
const WORLD_PATHS = SHAPES.map((s) => geoPath(WORLD_PROJECTION).digits(1)(s.feature) ?? "");

// ---- Rendering ----

/** How many covered places appear on the map (as a shape or a dot). */
export function mappedCount(covered: Covered[]): number {
  return covered.filter((c) => DRAWN.has(c.code) || POINTS[c.code]).length;
}

/** A projection that frames the covered countries, with room around them. */
function zoomProjection(covered: Covered[]): GeoProjection {
  const { width, height } = MAP_SIZE.zoom;
  const codes = new Set(covered.map((c) => c.code));
  const shapes = SHAPES.filter((s) => s.code && codes.has(s.code)).map((s) => mainland(s.feature));
  // Dots count towards the frame only when they're near the covered countries,
  // so a distant territory doesn't zoom the map out.
  const centre = shapes.length ? geoCentroid({ type: "FeatureCollection", features: shapes }) : null;
  const points = covered
    .filter((c) => POINTS[c.code] && (!centre || geoDistance(POINTS[c.code], centre) <= 0.8))
    .map((c) => pointFeature(POINTS[c.code]));
  const focus: Feature[] = [...shapes, ...points];
  const pad = 40;
  // Mercator reads naturally at regional scale.
  return geoMercator().fitExtent(
    [
      [pad, pad],
      [width - pad, height - pad],
    ],
    { type: "FeatureCollection", features: focus },
  );
}

/**
 * Keeps only the parts of a country near its largest landmass, so overseas
 * territories (French Guiana for France, Hawaii and Alaska for the US) and
 * polar islands don't stretch a regional frame. Those parts are still drawn; they just don't decide
 * where the map is centred.
 */
function mainland(f: CountryFeature): Feature {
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

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function coverageSvg(covered: Covered[], mode: MapMode): string {
  const { width, height } = MAP_SIZE[mode];
  const names = new Map(covered.map((c) => [c.code, c.name]));
  const projection = mode === "world" ? WORLD_PROJECTION : zoomProjection(covered);
  const path = geoPath(projection).digits(1);

  const paths = SHAPES.map((s, i) => {
    const d = mode === "world" ? WORLD_PATHS[i] : (path(s.feature) ?? "");
    if (!d) return "";
    const name = s.code ? names.get(s.code) : undefined;
    return name ? `<path d="${d}" fill="#0e5a4b"><title>${esc(name)}</title></path>` : `<path d="${d}" fill="#e5e2da"/>`;
  }).join("");

  const dots = covered
    .map((c) => {
      const at = POINTS[c.code] && projection(POINTS[c.code]);
      if (!at) return "";
      const [x, y] = at.map((v) => Math.round(v * 10) / 10);
      return `<circle cx="${x}" cy="${y}" r="${mode === "world" ? 4 : 6}"><title>${esc(c.name)}</title></circle>`;
    })
    .join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" overflow="hidden">` +
    (mode === "zoom" ? `<rect width="${width}" height="${height}" fill="#f3f6f8"/>` : "") +
    `<g stroke="#ffffff" stroke-width="${mode === "world" ? 0.5 : 0.8}" stroke-linejoin="round">${paths}</g>` +
    `<g fill="#0e5a4b" stroke="#ffffff" stroke-width="1.5">${dots}</g></svg>`
  );
}
