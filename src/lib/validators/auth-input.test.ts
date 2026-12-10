import assert from "node:assert/strict";
import test from "node:test";
import { isValidEmail, isValidPassword, normalizeEmail } from "./auth-input.ts";

test("normalizeEmail trims surrounding whitespace and lowercases", () => {
  assert.equal(normalizeEmail("  User@Example.COM "), "user@example.com");
});

test("isValidEmail rejects malformed and overlong addresses", () => {
  assert.equal(isValidEmail("person@example.com"), true);
  assert.equal(isValidEmail("person.example.com"), false);
  assert.equal(isValidEmail(`${"a".repeat(310)}@example.com`), false);
});

test("isValidPassword enforces the supported length without rewriting it", () => {
  assert.equal(isValidPassword("long enough password"), true);
  assert.equal(isValidPassword("short"), false);
  assert.equal(isValidPassword("x".repeat(129)), false);
});
