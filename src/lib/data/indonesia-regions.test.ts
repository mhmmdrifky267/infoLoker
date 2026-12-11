import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { IndonesianDistrict, IndonesianRegency } from "./indonesia-regions.ts";

const index = JSON.parse(
  readFileSync(new URL("./regions/provinces-regencies.json", import.meta.url), "utf8"),
) as {
  provinces: { id: string; name: string }[];
  regencies: IndonesianRegency[];
};
const districts = JSON.parse(
  readFileSync(new URL("./regions/districts.json", import.meta.url), "utf8"),
) as { districts: IndonesianDistrict[] };

test("region snapshot has all Indonesian provinces, regencies, and districts", () => {
  assert.equal(index.provinces.length, 38);
  assert.equal(index.regencies.length, 514);
  assert.equal(districts.districts.length, 7285);
  assert.equal(new Set(index.provinces.map(({ id }) => id)).size, 38);
  assert.equal(new Set(index.regencies.map(({ id }) => id)).size, 514);
  assert.equal(new Set(districts.districts.map(({ id }) => id)).size, 7285);
});

test("Kalimantan Selatan selection resolves its Kabupaten/Kota and kecamatan", () => {
  const regencies = index.regencies.filter(({ provinceId }) => provinceId === "63");
  assert.equal(regencies.length, 13);

  const tanahLaut = regencies.find(({ id }) => id === "63.01");
  assert.equal(tanahLaut?.name, "Kabupaten Tanah Laut");
  assert.deepEqual(
    districts.districts
      .filter(({ regencyId }) => regencyId === "63.01")
      .map(({ name }) => name),
    [
      "Takisung",
      "Jorong",
      "Pelaihari",
      "Kurau",
      "Bati Bati",
      "Panyipatan",
      "Kintap",
      "Tambang Ulang",
      "Batu Ampar",
      "Bajuin",
      "Bumi Makmur",
    ],
  );
});
