import test from "node:test";
import assert from "node:assert/strict";
import { parseClamAvResponse } from "./clamav-protocol.ts";

test("ClamAV protocol only treats explicit clean response as CLEAN", () => {
  assert.equal(parseClamAvResponse("stream: OK\0"), "CLEAN");
  assert.equal(parseClamAvResponse("stream: Eicar-Test-Signature FOUND\0"), "INFECTED");
  assert.throws(() => parseClamAvResponse("stream: ERROR"));
  assert.throws(() => parseClamAvResponse(""));
});
