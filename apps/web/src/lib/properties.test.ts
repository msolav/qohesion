// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from "vitest";
import { guideMessages, TOPIC_IDS } from "./i18n/guide.js";
import { METHODS, METHOD_IDS, methodOfType } from "./methods.js";
import { learnHref, propertiesOf, typeOfOptions, type PropertyInput } from "./properties.js";

const base: PropertyInput = {
  questionTypes: ["yes-no"],
  anonymity: "secret",
  encrypted: true,
  timing: "close",
  audience: "voters",
  allowChange: false,
  lateRoll: false,
  publishCount: false,
  lockCancel: false,
  emailReceipt: false,
  showVoted: true,
  disclosure: null,
  rules: { afterVotes: null, turnoutPercent: null, threshold: null },
  closes: "Dec. 1, 12:00",
};

describe("propertiesOf", () => {
  it("gives every property an icon, a label, a badge and a description, in both languages", () => {
    for (const locale of ["fr", "en"] as const) {
      const rows = propertiesOf(locale, { ...base, anonymity: "named", disclosure: { name: "masked", email: "masked" }, publishCount: true, lockCancel: true, allowChange: true, approval: { badge: "Approved", lines: ["Approved"] } });
      expect(rows.map((r) => r.id)).toEqual(["method", "closing", "roll", "ballot", "list", "seal", "change", "receipt", "identity", "results", "publication", "cancel", "approval"]);
      for (const r of rows) {
        expect(r.icon, r.id).not.toBe("");
        expect(r.label, r.id).not.toBe("");
        expect(r.badges.length, r.id).toBeGreaterThan(0);
        expect(r.text.length, r.id).toBeGreaterThan(0);
      }
    }
  });
  it("says when anyone can join, and under which conditions", () => {
    const row = (e: PropertyInput["enrollment"]) => propertiesOf("en", { ...base, lateRoll: true, ...(e ? { enrollment: e } : {}) }).find((r) => r.id === "roll");
    expect(row(undefined)?.badges).toEqual(["List can grow"]);
    const open = row({ open: true, code: "x", domains: ["example.org", "coop.example"] });
    expect(open?.badges).toEqual(["Open to join"]);
    expect(open?.text.join(" ")).toContain("access code");
    expect(open?.text.join(" ")).toContain("example.org, coop.example");
    // The access code itself is never part of a rule shown to participants.
    expect(open?.text.join(" ")).not.toContain("\"x\"");
  });
  it("says what participants are asked to enter, and says so when nothing is", () => {
    expect(propertiesOf("en", base).find((r) => r.id === "identity")?.badges).toEqual(["Nothing asked"]);
    const asked = propertiesOf("en", { ...base, anonymity: "named", collect: { name: "required", reference: "optional" }, referenceLabel: "Unit" }).find((r) => r.id === "identity");
    expect(asked?.badges).toEqual(["Name (required)", "Unit (optional)"]);
  });
  it("says whether the receipt can be emailed, and warns where that ties an address to a published ballot", () => {
    const off = propertiesOf("en", base).find((r) => r.id === "receipt");
    expect(off?.badges).toEqual(["Copy or file only"]);
    expect(off?.tone).toBe("neutral");
    const on = propertiesOf("en", { ...base, emailReceipt: true }).find((r) => r.id === "receipt");
    expect(on?.tone).toBe("open");
    expect(on?.text.join(" ")).not.toContain("ties the address");
    const ties = propertiesOf("fr", { ...base, emailReceipt: true, publishCount: true }).find((r) => r.id === "receipt");
    expect(ties?.text.join(" ")).toContain("associe l’adresse au code");
    expect(propertiesOf("en", { ...base, emailReceipt: true, anonymity: "named", publishCount: true, disclosure: { name: "full", email: "full" } }).find((r) => r.id === "receipt")?.text.join(" ")).not.toContain("ties the address");
  });
  it("opens no description with a pronoun that points back to the badge, in any setting", () => {
    const pronoun = /^(It|They|This|These|Il|Elle|Ils|Elles|Ce|Cela|Ceci)\b/;
    for (const locale of ["fr", "en"] as const) {
      for (const anonymity of ["secret", "named"] as const) {
        for (const flag of [true, false]) {
          const rows = propertiesOf(locale, { ...base, anonymity, encrypted: flag, allowChange: flag, lateRoll: flag, publishCount: flag, lockCancel: flag, emailReceipt: flag, disclosure: { name: "masked", email: "masked" }, closes: flag ? "Dec. 1" : null, roll: { count: 3, code: "ABCD-1234" } });
          for (const row of rows) for (const line of row.text) expect(pronoun.test(line), `${locale} ${row.id}: ${line}`).toBe(false);
        }
      }
    }
  });
  it("tells the three states of who can tell who voted what apart, with their own icons", () => {
    const row = (over: Partial<PropertyInput>) => propertiesOf("en", { ...base, ...over }).find((r) => r.id === "ballot");
    expect(row({ showVoted: false })).toMatchObject({ icon: "mask", badges: ["Anonymous"] });
    expect(row({ showVoted: true })).toMatchObject({ icon: "ballot", badges: ["Identity known, answers secret"] });
    expect(row({ anonymity: "named", disclosure: { name: "full", email: "full" } })).toMatchObject({ icon: "users" });
    expect(row({ showVoted: false })?.text.join(" ")).toContain("does not show who has voted");
    expect(propertiesOf("en", { ...base, encrypted: false }).find((r) => r.id === "seal")?.icon).toBe("unlock");
    expect(propertiesOf("en", base).find((r) => r.id === "seal")?.icon).toBe("lock");
  });
  it("marks a secret, encrypted poll as private and a named, plain one as open", () => {
    const secret = propertiesOf("en", base);
    expect(secret.find((r) => r.id === "ballot")?.tone).toBe("private");
    expect(secret.find((r) => r.id === "seal")?.tone).toBe("private");
    const named = propertiesOf("en", { ...base, anonymity: "named", encrypted: false, disclosure: { name: "full", email: "full" } });
    expect(named.find((r) => r.id === "ballot")?.tone).toBe("open");
    expect(named.find((r) => r.id === "seal")?.tone).toBe("open");
  });
  it("lists the signatories only for a named poll, and says so when nobody is shown", () => {
    expect(propertiesOf("en", base).some((r) => r.id === "list")).toBe(false);
    const nobody = propertiesOf("en", { ...base, anonymity: "named", disclosure: { name: "none", email: "none" } }).find((r) => r.id === "list");
    expect(nobody?.badges).toEqual(["Not shown"]);
    expect(nobody?.text[0]).toMatch(/only the totals/i);
    const masked = propertiesOf("en", { ...base, anonymity: "named", disclosure: { name: "masked", email: "masked" } }).find((r) => r.id === "list");
    expect(masked?.badges).toEqual(["Marie T*** <m***y@e***e.org>"]);
  });
  it("describes a poll of several questions by their number", () => {
    const rows = propertiesOf("en", { ...base, questionTypes: ["yes-no", "single", "single"] });
    expect(rows[0]?.badges).toEqual(["3 questions"]);
  });
  it("names approval voting for a question of that type, with its own icon and a link to its method", () => {
    for (const locale of ["fr", "en"] as const) {
      const row = propertiesOf(locale, { ...base, questionTypes: ["multiple"] })[0];
      expect(row?.icon).toBe("tickList");
      expect(row?.badges[0]).toBe(locale === "en" ? "Approval voting" : "Vote par approbation");
      expect(row?.learn).toEqual({ page: "methods", anchor: "approval" });
    }
    expect(propertiesOf("en", { ...base, questionTypes: ["single"] })[0]?.icon).toBe("flag");
    expect(propertiesOf("en", { ...base, questionTypes: ["yes-no"] })[0]?.icon).toBe("check");
  });
  it("lists approval among the built methods, and the guide says so", () => {
    expect(METHODS.find((m) => m.id === "approval")?.state).toBe("built");
    expect(METHODS.filter((m) => m.state === "built").map((m) => m.id)).toEqual(["yes-no", "single", "approval"]);
    expect(methodOfType("multiple")).toBe("approval");
    expect(methodOfType("single")).toBe("single");
  });
  it("links each property to a page that exists", () => {
    const rows = propertiesOf("en", { ...base, anonymity: "named", disclosure: { name: "full", email: "full" }, publishCount: true, approval: { badge: "x", lines: ["x"] } });
    for (const r of rows) {
      if (!r.learn) continue;
      if (r.learn.page === "how") expect(TOPIC_IDS as readonly string[], r.id).toContain(r.learn.anchor);
      else expect(METHOD_IDS as readonly string[], r.id).toContain(r.learn.anchor);
    }
    expect(learnHref("fr", { page: "how", anchor: "sealed" })).toBe("/how?lang=fr#sealed");
  });
  it("tells a yes-no question from a choice by its options", () => {
    expect(typeOfOptions([{ id: "for" }, { id: "against" }, { id: "abstain" }])).toBe("yes-no");
    expect(typeOfOptions([{ id: "o1" }, { id: "o2" }])).toBe("single");
  });
});

describe("the information texts", () => {
  it("cover every topic and every method, with steps and limits, in both languages", () => {
    for (const locale of ["fr", "en"] as const) {
      const g = guideMessages[locale];
      for (const id of TOPIC_IDS) {
        const t = g.how.topics[id];
        expect([t.title, t.summary].every((x) => x.length > 0), `${locale} ${id}`).toBe(true);
        expect(t.body.length, `${locale} ${id}`).toBeGreaterThan(0);
        expect(t.steps.length, `${locale} ${id}`).toBeGreaterThan(0);
        expect(t.limits.length, `${locale} ${id}`).toBeGreaterThan(0);
      }
      for (const id of METHOD_IDS) {
        const t = g.methods.list[id];
        expect([t.name, t.summary].every((x) => x.length > 0), `${locale} ${id}`).toBe(true);
        expect(t.how.length, `${locale} ${id}`).toBeGreaterThan(0);
        expect(t.limits.length, `${locale} ${id}`).toBeGreaterThan(0);
      }
    }
    expect(METHODS.map((m) => m.id).sort()).toEqual([...METHOD_IDS].sort());
  });
  it("keep to the house rules: no space before a colon, semicolon, question or exclamation mark in French (docs/content-style.md), and no dash used as a pause", () => {
    const texts = (value: unknown): string[] => (typeof value === "string" ? [value] : Array.isArray(value) ? value.flatMap(texts) : value && typeof value === "object" ? Object.values(value).flatMap(texts) : []);
    for (const t of texts(guideMessages.fr)) {
      expect(t, t).not.toMatch(/ [:;!?]/);
    }
    for (const locale of ["fr", "en"] as const) for (const t of texts(guideMessages[locale])) expect(t, t).not.toMatch(/ — | – /);
  });
});
