// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import { beforeEach, describe, expect, it } from "vitest";
import type { MailResolver } from "@qohesion/roll";
import { forgetDomains, isReservedDomain, refusedDomains } from "./domain-mail.js";

const missing = Object.assign(new Error("nx"), { code: "ENOTFOUND" });
const resolver = (calls: string[]): MailResolver => ({
  async resolveMx(domain) {
    calls.push(domain);
    if (domain === "gone.nowhere.com") throw missing;
    if (domain === "flaky.nowhere.com") throw Object.assign(new Error("timeout"), { code: "ETIMEOUT" });
    if (domain === "nullmx.nowhere.com") return [{ exchange: "", priority: 0 }];
    return [{ exchange: "mx.good.nowhere.com", priority: 10 }];
  },
  async resolveAddress() {
    throw missing;
  },
});

describe("refusedDomains", () => {
  beforeEach(() => forgetDomains());

  it("names the domains that accept no email, and only those", async () => {
    const out = await refusedDomains(["a@good.nowhere.com", "b@gone.nowhere.com", "c@nullmx.nowhere.com", "d@flaky.nowhere.com", "not an address"], resolver([]));
    expect([...out]).toEqual([["gone.nowhere.com", "no_such_domain"], ["nullmx.nowhere.com", "null_mx"]]);
  });

  it("does not look up the names reserved for examples and tests", async () => {
    const calls: string[] = [];
    const nullMx: MailResolver = { async resolveMx(d) { calls.push(d); return [{ exchange: "", priority: 0 }]; }, async resolveAddress() { throw missing; } };
    const out = await refusedDomains(["a@example.org", "b@sub.example.com", "c@mail.test", "d@x.invalid", "e@host.example"], nullMx);
    expect(out.size).toBe(0);
    expect(calls).toEqual([]);
    expect(isReservedDomain("example.org")).toBe(true);
    expect(isReservedDomain("notexample.org")).toBe(false);
    expect(isReservedDomain("example.org.evil.com")).toBe(false);
  });

  it("looks a domain up once and remembers the answer", async () => {
    const calls: string[] = [];
    const r = resolver(calls);
    await refusedDomains(["a@gone.nowhere.com", "b@gone.nowhere.com"], r);
    await refusedDomains(["c@gone.nowhere.com"], r);
    expect(calls).toEqual(["gone.nowhere.com"]);
  });

  it("does not remember a failed lookup", async () => {
    const calls: string[] = [];
    const r = resolver(calls);
    await refusedDomains(["a@flaky.nowhere.com"], r);
    await refusedDomains(["a@flaky.nowhere.com"], r);
    expect(calls).toEqual(["flaky.nowhere.com", "flaky.nowhere.com"]);
  });
});
