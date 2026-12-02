// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { NONE, approvalText, approvedIds, isAnswered, storedApproval, ticked, toggled } from "./ticks.js";

const options = [{ id: "o1" }, { id: "o2" }, { id: "o3" }, { id: "o10" }];

describe("the answer to an approval question", () => {
  it("is the approved ids in the order of the options, joined by commas, and empty for none", () => {
    expect(storedApproval(["o3", "o1"], options)).toBe("o1,o3");
    expect(storedApproval(["o10", "o2", "o1", "o3"], options)).toBe("o1,o2,o3,o10");
    expect(storedApproval([], options)).toBe("");
    expect(approvedIds("o1,o3")).toEqual(["o1", "o3"]);
    expect(approvedIds("")).toEqual([]);
  });

  it("refuses an id that is not an option and an id given twice", () => {
    expect(storedApproval(["o1", "o9"], options)).toBeNull();
    expect(storedApproval(["o1", "o1"], options)).toBeNull();
    expect(storedApproval([" o1"], options)).toBeNull();
  });

  it("gives one text to one subset, so that two ballots with the same approvals are equal", () => {
    expect(storedApproval(["o2", "o1"], options)).toBe(storedApproval(["o1", "o2"], options));
    expect(approvedIds(storedApproval(["o2", "o1"], options) ?? "x")).toEqual(["o1", "o2"]);
  });
});

describe("the ballot page's state for an approval question", () => {
  it("starts unanswered, takes ticks in the order of the options, and untick leaves the rest", () => {
    expect(isAnswered(undefined)).toBe(false);
    expect(isAnswered("")).toBe(false);
    let state = toggled(undefined, options, "o3", true);
    state = toggled(state, options, "o1", true);
    expect(state).toBe("o1,o3");
    expect(isAnswered(state)).toBe(true);
    expect(toggled(state, options, "o1", false)).toBe("o3");
  });

  it("goes back to unanswered when the last tick is cleared, and None of these counts as an answer", () => {
    const state = toggled(toggled(undefined, options, "o2", true), options, "o2", false);
    expect(state).toBe("");
    expect(isAnswered(state)).toBe(false);
    expect(isAnswered(NONE)).toBe(true);
    expect(ticked(NONE)).toEqual([]);
    expect(ticked(undefined)).toEqual([]);
    expect(ticked("o1,o2")).toEqual(["o1", "o2"]);
  });

  it("ticking an option clears None of these", () => {
    expect(toggled(NONE, options, "o2", true)).toBe("o2");
  });
});

describe("the text of an answer", () => {
  const label = (o: { id: string }) => o.id.toUpperCase();
  it("lists the labels of the approved options in the order of the options, or says none", () => {
    expect(approvalText("o1,o3", options, label, "None")).toBe("O1, O3");
    expect(approvalText("", options, label, "None")).toBe("None");
    expect(approvalText("o10,o2", options, label, "None")).toBe("O2, O10");
  });
});
