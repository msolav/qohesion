// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { percentOf, summarize, verdict } from "./results-view.js";

describe("results of a question with one answer per ballot", () => {
  it("shares the answers, which are the ballots", () => {
    const s = summarize("single", { o1: 3, o2: 1 }, 4);
    expect(s).toEqual({ base: 4, best: 3, leaders: 1, sum: 4 });
    expect(percentOf(3, s.base)).toBe(75);
    expect(percentOf(1, s.base)).toBe(25);
    expect(verdict("single", s)).toBe("lead");
  });
  it("reports a tie, and no ballots", () => {
    expect(verdict("yes-no", summarize("yes-no", { for: 2, against: 2, abstain: 0 }, 4))).toBe("tie");
    expect(verdict("yes-no", summarize("yes-no", { for: 0, against: 0, abstain: 0 }, 0))).toBe("no_ballots");
  });
});

describe("results of an approval question", () => {
  it("shares the ballots cast, not the sum of the approvals, so the shares can pass the whole", () => {
    // 4 ballots: three approve o1 and o2, one approves o2 alone.
    const s = summarize("multiple", { o1: 3, o2: 4, o3: 0 }, 4);
    expect(s).toEqual({ base: 4, best: 4, leaders: 1, sum: 7 });
    expect([3, 4, 0].map((n) => percentOf(n, s.base))).toEqual([75, 100, 0]);
    expect(verdict("multiple", s)).toBe("lead");
  });
  it("reports a tie for the most approvals", () => {
    expect(verdict("multiple", summarize("multiple", { o1: 2, o2: 2, o3: 1 }, 3))).toBe("tie");
  });
  it("tells ballots with no approval at all from no ballots", () => {
    expect(verdict("multiple", summarize("multiple", { o1: 0, o2: 0 }, 5))).toBe("no_approval");
    expect(verdict("multiple", summarize("multiple", { o1: 0, o2: 0 }, 0))).toBe("no_ballots");
  });
  it("keeps a share at 100 at most and at 0 without ballots", () => {
    expect(percentOf(5, 3)).toBe(100);
    expect(percentOf(1, 0)).toBe(0);
  });
  it("has no base without the number of ballots", () => {
    expect(summarize("multiple", { o1: 2 }, null).base).toBe(0);
  });
});
