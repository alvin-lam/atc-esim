/**
 * House style for place names: islands spelled out ("U.S. Virgin Is." becomes
 * "U.S. Virgin Islands") and Saint or Sint shortened to "St." ("St. Lucia",
 * "St. Maarten"). Used for catalog names and map labels alike.
 */
export function tidyPlaceName(name: string): string {
  return name
    .replace(/\bIs\.(?=\s|\)|$)/g, "Islands")
    .replace(/\bI\.(?=\s|\)|$)/g, "Island")
    .replace(/\b(?:Saint|Sint)\s+/g, "St. ");
}
