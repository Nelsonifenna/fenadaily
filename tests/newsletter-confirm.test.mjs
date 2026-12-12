// Unit tests for src/lib/newsletter-confirm.ts — run with `npm test`.
process.env.UNSUBSCRIBE_SECRET = "test-only-secret-not-a-real-credential";

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  generateConfirmationToken,
  verifyConfirmationToken,
  normaliseEmail,
  isValidEmail,
  isTooFast,
  CONFIRM_TOKEN_TTL_MS,
} from "../src/lib/newsletter-confirm.ts";

const NOW = 1_800_000_000_000;

test("confirmation token verifies for its own email", () => {
  const token = generateConfirmationToken("reader@example.com", NOW);
  assert.ok(token);
  assert.equal(verifyConfirmationToken("reader@example.com", token, NOW), true);
  // Case-insensitive on the address.
  assert.equal(verifyConfirmationToken("Reader@Example.com", token, NOW), true);
});

test("confirmation token rejects other emails and tampering", () => {
  const token = generateConfirmationToken("reader@example.com", NOW);
  assert.equal(verifyConfirmationToken("victim@example.com", token, NOW), false);
  const tampered = token.slice(0, -1) + (token.endsWith("0") ? "1" : "0");
  assert.equal(verifyConfirmationToken("reader@example.com", tampered, NOW), false);
  assert.equal(verifyConfirmationToken("reader@example.com", "garbage", NOW), false);
  assert.equal(verifyConfirmationToken("reader@example.com", "", NOW), false);
});

test("confirmation token expires after the TTL", () => {
  const token = generateConfirmationToken("reader@example.com", NOW);
  assert.equal(
    verifyConfirmationToken("reader@example.com", token, NOW + CONFIRM_TOKEN_TTL_MS - 1000),
    true
  );
  assert.equal(
    verifyConfirmationToken("reader@example.com", token, NOW + CONFIRM_TOKEN_TTL_MS + 60_000),
    false
  );
});

test("email normalisation and validation", () => {
  assert.equal(normaliseEmail("  Reader@Example.COM "), "reader@example.com");
  for (const good of ["a@b.co", "first.last+tag@sub.domain.example", "x@y-z.io"]) {
    assert.equal(isValidEmail(good), true, good);
  }
  for (const bad of [
    "",
    "no-at-sign",
    "a@b",
    "a@b.c",
    ".a@example.com",
    "a..b@example.com",
    "a@example..com",
    "a b@example.com",
    "a@-example.com",
    "a@example.com ",
    `${"a".repeat(65)}@example.com`,
  ]) {
    assert.equal(isValidEmail(bad), false, bad);
  }
});

test("minimum fill-time check", () => {
  assert.equal(isTooFast(String(NOW - 200), NOW), true);
  assert.equal(isTooFast(String(NOW - 5000), NOW), false);
  assert.equal(isTooFast("", NOW), false);
  assert.equal(isTooFast("not-a-number", NOW), false);
});
