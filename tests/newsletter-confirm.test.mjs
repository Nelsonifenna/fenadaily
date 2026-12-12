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

test("far-future expiry tokens are rejected", () => {
  const token = generateConfirmationToken("reader@example.com", NOW);
  // A token claiming expiry a year out was never issued by us.
  const [, sig] = token.split(".");
  const forged = `${Math.floor(NOW / 1000) + 365 * 24 * 3600}.${sig}`;
  assert.equal(verifyConfirmationToken("reader@example.com", forged, NOW), false);
});

test("empty secret env vars never become the signing key", () => {
  const savedSecret = process.env.UNSUBSCRIBE_SECRET;
  const savedKey = process.env.RESEND_API_KEY;
  try {
    process.env.UNSUBSCRIBE_SECRET = "   ";
    process.env.RESEND_API_KEY = "test-fallback-key";
    const token = generateConfirmationToken("reader@example.com", NOW);
    assert.ok(token);
    assert.equal(verifyConfirmationToken("reader@example.com", token, NOW), true);
    process.env.RESEND_API_KEY = "";
    assert.equal(generateConfirmationToken("reader@example.com", NOW), null);
    assert.equal(verifyConfirmationToken("reader@example.com", token, NOW), false);
  } finally {
    if (savedSecret === undefined) delete process.env.UNSUBSCRIBE_SECRET;
    else process.env.UNSUBSCRIBE_SECRET = savedSecret;
    if (savedKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = savedKey;
  }
});

test("validation rejects numeric TLD and over-long domain labels", () => {
  assert.equal(isValidEmail("a@b.123"), false);
  assert.equal(isValidEmail(`a@${"b".repeat(64)}.com`), false);
  assert.equal(isValidEmail("a@xn--nxasmq6b.example"), true);
});
