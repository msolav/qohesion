// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import { beforeEach, describe, expect, it } from "vitest";
import type { MailResolver } from "@qohesion/roll";
import { forgetDomains, refusedDomains } from "./domain-mail.js";

const missing = Object.assign(new Error("nx"), { code: "ENOTFOUND" });
const resolver = (calls: string[]): MailResolver => ({
  async resolveMx(domain) {
    calls.push(domain);
    if (domain === "gone.example") throw missing;
    if (domain === "flaky.example") throw Object.assign(new Error("timeout"), { code: "ETIMEOUT" });
    if (domain === "nullmx.example") return [{ exchange: "", priority: 0 }];
    return [{ exchange: "mx.good.example", priority: 10 }];
  },
  async resolveAddress() {
    throw missing;
  },
});

describe("refusedDomains", () => {
  beforeEach(() => forgetDomains());

  it("names the domains that accept no email, and only those", async () => {
    const out = await refusedDomains(["a@good.example", "b@gone.example", "c@nullmx.example", "d@flaky.example", "not an address"], resolver([]));
    expect([...out]).toEqual([["gone.example", "no_such_domain"], ["nullmx.example", "null_mx"]]);
  });

  it("looks a domain up once and remembers the answer", async () => {
    const calls: string[] = [];
    const r = resolver(calls);
    await refusedDomains(["a@gone.example", "b@gone.example"], r);
    await refusedDomains(["c@gone.example"], r);
    expect(calls).toEqual(["gone.example"]);
  });

  it("does not remember a failed lookup", async () => {
    const calls: string[] = [];
    const r = resolver(calls);
    await refusedDomains(["a@flaky.example"], r);
    await refusedDomains(["a@flaky.example"], r);
    expect(calls).toEqual(["flaky.example", "flaky.example"]);
  });
});
