import { expect, test } from "@playwright/test";
import { isBlockedAddress } from "../../src/lib/website-audit";

test.describe("public website scanner address policy", () => {
  test("blocks IPv4 private, loopback, link-local and reserved ranges", () => {
    for (const address of [
      "0.0.0.1", "10.0.0.1", "100.64.0.1", "127.0.0.1",
      "169.254.169.254", "172.16.0.1", "192.168.1.1",
      "192.0.2.10", "198.18.0.1", "198.51.100.2",
      "203.0.113.9", "224.0.0.1", "240.0.0.1",
    ]) expect(isBlockedAddress(address), address).toBeTruthy();
  });

  test("allows ordinary public IPv4 addresses", () => {
    for (const address of ["1.1.1.1", "8.8.8.8", "93.184.216.34"]) {
      expect(isBlockedAddress(address), address).toBeFalsy();
    }
  });

  test("blocks IPv6 loopback, unique-local, link-local, multicast and documentation ranges", () => {
    for (const address of [
      "::", "::1", "fc00::1", "fd12:3456::1", "fe80::1",
      "ff02::1", "2001:db8::1", "2001:2::1", "2002::1",
      "2001:100::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1",
      "::ffff:192.168.1.1",
    ]) expect(isBlockedAddress(address), address).toBeTruthy();
  });

  test("allows ordinary global-unicast IPv6 addresses", () => {
    for (const address of ["2606:4700:4700::1111", "2001:4860:4860::8888"]) {
      expect(isBlockedAddress(address), address).toBeFalsy();
    }
  });

  test("fails closed for malformed or non-IP input", () => {
    for (const address of ["localhost", "not-an-ip", "999.1.1.1"]) {
      expect(isBlockedAddress(address), address).toBeTruthy();
    }
  });
});
