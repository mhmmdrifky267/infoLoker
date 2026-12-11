import assert from "node:assert/strict";
import test from "node:test";
import {
  dummyJobs,
  employmentLabels,
  jobIndustries,
  workModeLabels,
} from "./dummy-jobs.ts";

test("dummy jobs contain a broad representative dataset", () => {
  assert.ok(dummyJobs.length >= 40);
  assert.equal(new Set(dummyJobs.map((job) => job.id)).size, dummyJobs.length);
  assert.equal(new Set(dummyJobs.map((job) => job.slug)).size, dummyJobs.length);
  assert.ok(new Set(dummyJobs.map((job) => job.provinceCode)).size >= 38);
});

test("dummy industries cover the complete displayed industry filter", () => {
  const representedIndustries = new Set(dummyJobs.map((job) => job.industryLabel));

  for (const industry of jobIndustries) {
    assert.ok(representedIndustries.has(industry), `Missing industry: ${industry}`);
  }
});

test("dummy jobs cover every employment and work-mode type", () => {
  assert.equal(new Set(dummyJobs.map((job) => job.employmentType)).size, Object.keys(employmentLabels).length);
  assert.equal(new Set(dummyJobs.map((job) => job.workMode)).size, Object.keys(workModeLabels).length);
});

test("closed recruitments have an explicit end date and CLOSED status", () => {
  const closedJobs = dummyJobs.filter((job) => job.status === "CLOSED");

  assert.ok(closedJobs.length >= 8);
  for (const job of closedJobs) {
    assert.ok(job.expiresAt, `Closed job ${job.slug} needs expiresAt`);
    assert.ok(job.postedLabel.includes("berakhir"));
  }
});
