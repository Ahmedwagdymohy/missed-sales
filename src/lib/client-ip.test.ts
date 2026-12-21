import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp } from "./server/client-ip.ts";

// Every rate-limited route (asks, briefing, callbacks) keys on this one function, so they always agree.
const req = (headers: Record<string, string>) => new Request("https://example.test/api", { headers });

test("clientIp prefers CloudFront's viewer address, IPv4 and IPv6, port dropped", () => {
  assert.equal(clientIp(req({ "cloudfront-viewer-address": "203.0.113.7:51234", "x-forwarded-for": "1.1.1.1, 2.2.2.2" })), "203.0.113.7");
  assert.equal(clientIp(req({ "cloudfront-viewer-address": "[2001:db8::1]:443" })), "2001:db8::1");
  assert.equal(clientIp(req({ "cloudfront-viewer-address": "2001:db8::1" })), "2001:db8::1");
});

test("clientIp then x-real-ip, then the right-most x-forwarded-for hop (the one a proxy added, not the client)", () => {
  assert.equal(clientIp(req({ "x-real-ip": "198.51.100.4", "x-forwarded-for": "1.1.1.1" })), "198.51.100.4");
  assert.equal(clientIp(req({ "x-forwarded-for": "6.6.6.6, 198.51.100.9" })), "198.51.100.9");
  assert.equal(clientIp(req({})), "local");
});
