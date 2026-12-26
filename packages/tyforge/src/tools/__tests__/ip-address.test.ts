import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { ToolIpAddress } from "@tyforge/tools/ip-address.tool";
import { ToolNetworkSecurity } from "@tyforge/tools/network-security.tool";

const PRIVATE = [
  "10.0.0.1",
  "172.16.0.1",
  "172.31.255.255",
  "192.168.0.1",
  "169.254.169.254",
  "127.0.0.1",
  "0.0.0.0",
  "100.64.0.1",
  "100.127.255.255",
  "::",
  "::1",
  "0:0:0:0:0:0:0:1",
  "fe80::1",
  "fe90::1",
  "febf::1",
  "fe80::1%en0",
  "fc00::1",
  "fc01::1",
  "fd12:3456::1",
  "FD12::1",
  "::ffff:10.0.0.1",
  "::ffff:a00:1",
  "::10.0.0.1",
  "64:ff9b::a00:1",
];

const PUBLIC = [
  "8.8.8.8",
  "172.15.0.1",
  "172.32.0.1",
  "100.63.255.255",
  "100.128.0.1",
  "2001:4860:4860::8888",
  "fec0::1",
  "::ffff:8.8.8.8",
  "::ffff:808:808",
  "64:ff9b::808:808",
];

const NOT_IP = ["", "10.example.com", "fd.example.com", "1::2::3", "::g"];

describe("ToolIpAddress.isPrivate", () => {
  for (const ip of PRIVATE) {
    it(`flags ${ip}`, () => {
      assert.equal(ToolIpAddress.isPrivate(ip), true);
      assert.equal(ToolNetworkSecurity.isPrivateIp(ip), true);
    });
  }

  for (const ip of [...PUBLIC, ...NOT_IP]) {
    it(`does not flag "${ip}"`, () => {
      assert.equal(ToolIpAddress.isPrivate(ip), false);
      assert.equal(ToolNetworkSecurity.isPrivateIp(ip), false);
    });
  }
});
