// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from "vitest";
import { domainAllowed, isDomain, parseDomains, readEnrollment } from "./enrollment.js";

describe("enrollment domains", () => {
  it("reads domains from free text", () => {
    expect(parseDomains("Example.org, @coop.example\n coop.example ")).toEqual(["example.org", "coop.example"]);
  });
  it("accepts only well-formed domains", () => {
    expect(isDomain("example.org")).toBe(true);
    expect(isDomain("mail.example.org")).toBe(true);
    expect(isDomain("example")).toBe(false);
    expect(isDomain("exa mple.org")).toBe(false);
    expect(isDomain("-bad.org")).toBe(false);
  });
  it("matches the domain exactly, not its subdomains", () => {
    expect(domainAllowed("a@example.org", ["example.org"])).toBe(true);
    expect(domainAllowed("a@mail.example.org", ["example.org"])).toBe(false);
    expect(domainAllowed("a@EXAMPLE.org", ["example.org"])).toBe(true);
    expect(domainAllowed("a@anything.net", [])).toBe(true);
  });
  it("reads a stored value and survives garbage", () => {
    expect(readEnrollment('{"open":true,"code":"x","domains":["example.org","bad"]}')).toEqual({ open: true, code: "x", domains: ["example.org"] });
    expect(readEnrollment("nope").open).toBe(false);
    expect(readEnrollment(null).open).toBe(false);
  });
});
