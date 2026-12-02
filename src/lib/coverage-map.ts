import "server-only";
import { geoCentroid, geoEqualEarth, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import countries from "i18n-iso-countries";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world110 from "world-atlas/countries-110m.json";
import world50 from "world-atlas/countries-50m.json";

/**
 * World map with covered countries highlighted, rendered on the server as SVG.
 * Served as its own cached image (see app/region/[slug]/coverage.svg) so the
 * outlines aren't embedded in every page.
 *
 * Shapes come from Natural Earth via world-atlas at 1:110m. Countries too small
 * to draw at that scale (Singapore, Malta, Hong Kong...) are shown as dots,
 * positioned from the more detailed 1:50m data.
 */

const WIDTH = 960;
const HEIGHT = 470;
const ANTARCTICA = "010";

type Props = { name: string };

function load(topo: unknown): Feature<Geometry, Props>[] {
  const t = topo as Topology<{ countries: GeometryCollection<Props> }>;
  return (feature(t, t.objects.countries) as FeatureCollection<Geometry, Props>).features;
}

/** ISO alpha-2 code for a map feature (features carry ISO numeric ids). */
function alpha2(f: Feature<Geometry, Props>): string | undefined {
  if (f.id != null) return countries.numericToAlpha2(String(f.id));
  if (f.properties.name === "Kosovo") return "XK";
  return undefined;
}

// Computed once per server instance.
const shapes = load(world110).filter((f) => f.id !== ANTARCTICA);
const projection = geoEqualEarth().fitSize([WIDTH, HEIGHT], { type: "FeatureCollection", features: shapes });
const path = geoPath(projection).digits(1);

const SHAPES = shapes.map((f) => ({ code: alpha2(f), name: f.properties.name, d: path(f) ?? "" }));
const DRAWN = new Set(SHAPES.map((s) => s.code));

const DOTS: Record<string, { x: number; y: number; name: string }> = {};

// Places with no shape of their own in Natural Earth (overseas regions are part
// of France's shape; the Netherlands Antilles was dissolved in 2010).
// [longitude, latitude]
const EXTRA: Record<string, { at: [number, number]; name: string }> = {
  GI: { at: [-5.35, 36.14], name: "Gibraltar" },
  GP: { at: [-61.58, 16.25], name: "Guadeloupe" },
  MQ: { at: [-61.02, 14.64], name: "Martinique" },
  RE: { at: [55.53, -21.12], name: "Réunion" },
  AN: { at: [-68.99, 12.17], name: "Netherlands Antilles (Curaçao)" },
};
for (const [code, { at, name }] of Object.entries(EXTRA)) {
  const p = projection(at);
  if (p) DOTS[code] = { x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10, name };
}
for (const f of load(world50)) {
  const code = alpha2(f);
  if (!code || DRAWN.has(code) || DOTS[code]) continue;
  const p = projection(geoCentroid(f));
  if (p) DOTS[code] = { x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10, name: f.properties.name };
}

export type Covered = { code: string; name: string };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** How many covered countries appear on the map (as a shape or a dot). */
export function mappedCount(covered: Covered[]): number {
  return covered.filter((c) => DRAWN.has(c.code) || DOTS[c.code]).length;
}

export function coverageSvg(covered: Covered[]): string {
  const names = new Map(covered.map((c) => [c.code, c.name]));
  const paths = SHAPES.map((s) => {
    const name = s.code ? names.get(s.code) : undefined;
    return name
      ? `<path d="${s.d}" fill="#0e5a4b"><title>${esc(name)}</title></path>`
      : `<path d="${s.d}" fill="#e5e2da"/>`;
  }).join("");
  const dots = covered
    .filter((c) => DOTS[c.code])
    .map((c) => `<circle cx="${DOTS[c.code].x}" cy="${DOTS[c.code].y}" r="4"><title>${esc(c.name)}</title></circle>`)
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}">` +
    `<g stroke="#ffffff" stroke-width="0.5" stroke-linejoin="round">${paths}</g>` +
    `<g fill="#0e5a4b" stroke="#ffffff" stroke-width="1.5">${dots}</g></svg>`
  );
}

export const MAP_SIZE = { width: WIDTH, height: HEIGHT };
