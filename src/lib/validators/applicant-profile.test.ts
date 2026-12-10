import assert from "node:assert/strict";
import test from "node:test";
import {
  isProfileTextValid,
  normalizeIndonesianPhone,
  parseSkills,
} from "./applicant-profile.ts";

test("normalizeIndonesianPhone normalizes local and international mobile numbers", () => {
  assert.equal(normalizeIndonesianPhone("0812-3456-7890"), "+6281234567890");
  assert.equal(normalizeIndonesianPhone("+62 812 3456 7890"), "+6281234567890");
  assert.equal(normalizeIndonesianPhone("81234567890"), "+6281234567890");
});

test("normalizeIndonesianPhone rejects invalid or non-mobile numbers", () => {
  assert.equal(normalizeIndonesianPhone("021-555-0100"), null);
  assert.equal(normalizeIndonesianPhone("123"), null);
});

test("parseSkills removes blank and duplicate entries and enforces limits", () => {
  assert.deepEqual(parseSkills("TypeScript, React, TypeScript, "), ["TypeScript", "React"]);
  assert.equal(parseSkills(Array.from({ length: 16 }, (_, index) => `Skill ${index}`).join(",")), null);
  assert.equal(parseSkills("x".repeat(41)), null);
});

test("isProfileTextValid applies inclusive length limits", () => {
  assert.equal(isProfileTextValid("Rifky", 2, 120), true);
  assert.equal(isProfileTextValid("A", 2, 120), false);
  assert.equal(isProfileTextValid("x".repeat(121), 2, 120), false);
});
