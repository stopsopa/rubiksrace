import { test } from "node:test";
import assert from "node:assert/strict";

import { isIOS } from "./install.ts";

const iphone =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

// an iPad and a Mac introduce themselves the same way
const mac =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";

const android =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";

test("isIOS - iPhone", () => {
  assert.equal(isIOS(iphone, 5), true);
});

test("isIOS - old iPad says it is an iPad", () => {
  assert.equal(isIOS(iphone.replace("iPhone;", "iPad;"), 5), true);
});

test("isIOS - iPad pretending to be a Mac is given away by the touch screen", () => {
  assert.equal(isIOS(mac, 5), true);
});

test("isIOS - Mac", () => {
  assert.equal(isIOS(mac, 0), false);
});

test("isIOS - Android", () => {
  assert.equal(isIOS(android, 5), false);
});
