"use client";

import { useEffect, useState } from "react";

/**
 * The site is written in American spelling. Visitors whose device prefers a
 * British-English region see British spelling instead ("travelling",
 * "colour"). Search engines and the first page render see American spelling;
 * the swap happens in the browser.
 */

/** English-language regions that use British spelling. */
const BRITISH_REGIONS = new Set([
  "GB",
  "UK",
  "IE",
  "AU",
  "NZ",
  "ZA",
  "IN",
  "PK",
  "SG",
  "MY",
  "HK",
  "KE",
  "NG",
  "GH",
  "MT",
  "CY",
  "JE",
  "GG",
  "IM",
]);

/** American word → British word. Add a pair here whenever new copy uses one. */
const BRITISH: Record<string, string> = {
  traveling: "travelling",
  traveled: "travelled",
  traveler: "traveller",
  travelers: "travellers",
  color: "colour",
  colors: "colours",
  favorite: "favourite",
  favorites: "favourites",
  center: "centre",
  centers: "centres",
  canceled: "cancelled",
  canceling: "cancelling",
  organize: "organise",
  organized: "organised",
  organization: "organisation",
  labeled: "labelled",
  catalog: "catalogue",
  fulfill: "fulfil",
  enroll: "enrol",
  license: "licence",
  optimize: "optimise",
  personalize: "personalise",
  recognize: "recognise",
  apologize: "apologise",
};
const WORDS = new RegExp(`\\b(${Object.keys(BRITISH).join("|")})\\b`, "gi");

/** British spelling of an American text, keeping a capital first letter. */
export function toBritish(text: string): string {
  return text.replace(WORDS, (word) => {
    const uk = BRITISH[word.toLowerCase()];
    return word[0] === word[0].toUpperCase()
      ? uk[0].toUpperCase() + uk.slice(1)
      : uk;
  });
}

function prefersBritish(): boolean {
  const langs = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
  const english = langs.find((l) => /^en\b/i.test(l));
  const region = english?.split(/[-_]/)[1]?.toUpperCase();
  return !!region && BRITISH_REGIONS.has(region);
}

/** "uk" when the device prefers British English, else "us". Always "us" on the server and on first render. */
export function useSpelling(): "uk" | "us" {
  const [spelling, setSpelling] = useState<"uk" | "us">("us");
  useEffect(() => {
    const update = () => setSpelling(prefersBritish() ? "uk" : "us");
    update();
    window.addEventListener("languagechange", update);
    return () => window.removeEventListener("languagechange", update);
  }, []);
  return spelling;
}

/** Shows text in the visitor's spelling. Write the text in American spelling. */
export function Spelled({ children }: { children: string }) {
  return useSpelling() === "uk" ? toBritish(children) : children;
}
