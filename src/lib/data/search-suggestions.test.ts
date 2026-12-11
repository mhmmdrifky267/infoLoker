import assert from "node:assert/strict";
import test from "node:test";
import {
  getSearchSuggestions,
  normalizeSearchText,
  type SearchSuggestion,
} from "./search-suggestions.ts";

const locations: SearchSuggestion[] = [
  { value: "63.01", label: "Kabupaten Tanah Laut", description: "Kalimantan Selatan" },
  { value: "63.04", label: "Kabupaten Barito Kuala", description: "Kalimantan Selatan" },
  { value: "63.71", label: "Kota Banjarmasin", description: "Kalimantan Selatan" },
  { value: "31", label: "Daerah Khusus Ibukota Jakarta", searchText: "DKI Jakarta" },
];

test("normalizes case, surrounding spaces, and Indonesian text accents", () => {
  assert.equal(normalizeSearchText("  KALIMANTÁN  "), "kalimantan");
});

test("ranks starts-with matches above substring matches", () => {
  assert.deepEqual(
    getSearchSuggestions(locations, "kota banjarmasin").map((item) => item.value),
    ["63.71"],
  );
  assert.deepEqual(
    getSearchSuggestions(locations, "tanah").map((item) => item.value),
    ["63.01"],
  );
});

test("exact label matches rank above labels matched through their description", () => {
  const options = [
    { value: "regency", label: "Kabupaten Banjar", description: "Kalimantan Selatan" },
    { value: "province", label: "Kalimantan Selatan", description: "Provinsi" },
  ];

  assert.equal(getSearchSuggestions(options, "kalimantan selatan")[0]?.value, "province");
});

test("matches province aliases and limits the suggestions", () => {
  assert.deepEqual(
    getSearchSuggestions(locations, "dki").map((item) => item.value),
    ["31"],
  );
  assert.equal(getSearchSuggestions(locations, "", 2).length, 2);
  assert.deepEqual(getSearchSuggestions(locations, "not-a-location"), []);
});
