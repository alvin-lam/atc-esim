#!/bin/bash
# Builds src/assets/admin1-lines.json: the state, province, canton and region
# lines drawn inside country maps (see countrySvg in src/lib/coverage-map.ts).
#
# Source: Natural Earth 1:10m "Admin 1 – States, Provinces" (public domain),
# from github.com/nvkelso/natural-earth-vector. Most countries use each shape
# as is. A few are merged up to the level travelers know: the UK into its four
# nations, and France, Italy and Spain into regions.
#
# Run from the repo root: bash scripts/build-admin1-lines.sh
# Needs curl and npx (mapshaper is fetched on the fly; it is not a dependency).
# To add a country, add a line to COUNTRIES below and rerun.
set -euo pipefail

OUT=src/assets/admin1-lines.json
SRC_URL=https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
MS="npx --yes mapshaper@0.6"

# ISO alpha-2 | Natural Earth adm0_a3 | field to merge by
COUNTRIES="
US USA name
CA CAN name
AU AUS name
MX MEX name
BR BRA name
AR ARG name
DE DEU name
CH CHE name
AT AUT name
ES ESP region
IT ITA region
FR FRA region
GB GBR geonunit
JP JPN name
CN CHN name
IN IND name
MY MYS name
AE ARE name
ZA ZAF name
NZ NZL name
"

echo "Downloading Natural Earth admin-1 shapes..."
curl -fsSL -o "$TMP/adm1.geojson" "$SRC_URL"

files=()
while read -r iso a3 field; do
  [ -z "$iso" ] && continue
  # snap joins shared edges that are a hair apart, so neighbors share one line.
  $MS -i "$TMP/adm1.geojson" snap -filter "adm0_a3=='$a3'" -each "g=$field" \
    -dissolve g -innerlines -rename-layers "$iso" \
    -o "$TMP/$iso.json" format=geojson force -quiet
  files+=("$TMP/$iso.json")
done <<<"$COUNTRIES"

# One TopoJSON file with a layer per country, lightly simplified and stored on
# a grid of about 250 m, fine enough for Switzerland's cantons when zoomed in.
$MS -i "${files[@]}" combine-files -simplify 40% keep-shapes \
  -o "$OUT" format=topojson quantization=150000 force -quiet
echo "Wrote $OUT ($(wc -c <"$OUT") bytes)"
