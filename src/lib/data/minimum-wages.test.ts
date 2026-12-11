import assert from "node:assert/strict";
import test from "node:test";
import {
  compareMonthlySalaryToMinimumWage,
  getMinimumWageReference,
} from "./minimum-wages.ts";

test("matches references by Kemendagri city code", () => {
  assert.equal(getMinimumWageReference("32.73", "32")?.monthlyAmount, 4737678);
  assert.equal(getMinimumWageReference("32.04", "32"), undefined);
});

test("returns the province UMP when there is no city UMK reference", () => {
  const reference = getMinimumWageReference("31.74", "31");

  assert.equal(reference?.type, "UMP");
  assert.equal(reference?.monthlyAmount, 5729876);
});

test("classifies monthly salary ranges against the area's reference", () => {
  const comparison = (salaryMin: number, salaryMax: number) =>
    compareMonthlySalaryToMinimumWage({
      employmentType: "FULL_TIME",
      salaryMin,
      salaryMax,
      cityCode: "32.73",
      provinceCode: "32",
    });

  assert.equal(comparison(4000000, 4500000).status, "BELOW");
  assert.equal(comparison(4500000, 5000000).status, "CROSSES");
  assert.equal(comparison(4737678, 6000000).status, "AT_OR_ABOVE");
});

test("does not compare daily, part-time, or internship pay with a monthly benchmark", () => {
  for (const employmentType of ["DAILY_FREELANCE", "PART_TIME", "INTERNSHIP"] as const) {
    assert.equal(
      compareMonthlySalaryToMinimumWage({
        employmentType,
        salaryMin: 180000,
        salaryMax: 300000,
        cityCode: "51.71",
        provinceCode: "51",
      }).status,
      "NOT_COMPARABLE",
    );
  }
});

test("does not infer a comparison when the salary or local reference is missing", () => {
  assert.equal(
    compareMonthlySalaryToMinimumWage({
      employmentType: "FULL_TIME",
      cityCode: "32.73",
      provinceCode: "32",
    }).status,
    "NO_SALARY",
  );

  assert.equal(
    compareMonthlySalaryToMinimumWage({
      employmentType: "FULL_TIME",
      salaryMin: 5000000,
      salaryMax: 6000000,
      cityCode: "63.01",
      provinceCode: "63",
    }).status,
    "NO_REFERENCE",
  );
});
