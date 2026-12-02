// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { answerText } from "./answer-text.js";

const days = { type: "multiple", options: [{ id: "o1", label: "Monday" }, { id: "o2", label: "Tuesday" }, { id: "o3", label: "Wednesday" }] };
const yesNo = { type: "yes-no", options: [{ id: "for", label: null }, { id: "against", label: null }, { id: "abstain", label: null }] };

describe("the words of an answer", () => {
  it("lists the approved options in the order of the options, or says none", () => {
    expect(answerText("en", days, "o1,o3", "No option approved")).toBe("Monday, Wednesday");
    expect(answerText("en", days, "", "No option approved")).toBe("No option approved");
    expect(answerText("fr", days, "", "Aucune option approuvée")).toBe("Aucune option approuvée");
    expect(answerText("en", days, undefined, "None")).toBe("None");
  });
  it("gives the label of the option for a question with one answer, in the language of the reader", () => {
    expect(answerText("en", yesNo, "for", "-")).toBe("In favour");
    expect(answerText("fr", yesNo, "against", "-")).toBe("Contre");
    expect(answerText("en", { type: "single", options: days.options }, "o2", "-")).toBe("Tuesday");
    expect(answerText("en", yesNo, "gone", "-")).toBe("gone");
  });
});
