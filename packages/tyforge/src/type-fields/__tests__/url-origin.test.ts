import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { isFailure, isSuccess } from "@tyforge/result";
import { FUrlOrigin } from "@tyforge/type-fields/url/url-origin.typefield";

const ACCEPTED = [
  "https://api.example.com",
  "https://api.example.com:8443",
  "https://10.example.com",
  "https://8.8.8.8",
  "http://localhost",
  "http://localhost:3000",
  "HTTP://LOCALHOST:3000",
  "http://127.0.0.1:8080",
];

const REJECTED = [
  "http://api.example.com",
  "http://localhost.evil.com",
  "http://localhostevil.com",
  "http://127.0.0.1.evil.com",
  "http://localhost@10.0.0.5",
  "http://localhost:80@169.254.169.254/latest",
  "http://127.0.0.1@evil.com",
  "https://10.0.0.1",
  "https://localhost@10.0.0.1",
  "https://169.254.169.254",
  "https://0x0a000001",
  "https://[::1]",
  "https://[fc01::1]",
  "https://[fe90::1]",
  "https://[::ffff:10.0.0.1]",
  "ftp://api.example.com",
  "not-a-valid-url",
];

describe("FUrlOrigin", () => {
  for (const url of ACCEPTED) {
    it(`accepts ${url}`, () => {
      assert.ok(isSuccess(FUrlOrigin.create(url)));
      assert.ok(isSuccess(FUrlOrigin.assign(url)));
    });
  }

  for (const url of REJECTED) {
    it(`rejects ${url}`, () => {
      assert.ok(isFailure(FUrlOrigin.create(url)));
      assert.ok(isFailure(FUrlOrigin.assign(url)));
    });
  }
});
