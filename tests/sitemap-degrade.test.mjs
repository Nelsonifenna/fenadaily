import { test } from "node:test";
import assert from "node:assert/strict";
import { orFallback } from "../src/lib/degrade.ts";

test("provider failure degrades to fallback instead of throwing", async () => {
  const result = await orFallback(
    async () => { throw new Error("provider quota exhausted"); },
    [],
    "test matches"
  );
  assert.deepEqual(result, []);
});

test("successful load passes through unchanged", async () => {
  const matches = [{ slug: "arsenal-vs-chelsea" }];
  assert.equal(await orFallback(async () => matches, [], "test"), matches);
});
