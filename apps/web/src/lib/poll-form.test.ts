// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { parsePollForm } from "./poll-form.js";

function form(entries: [string, string][]): FormData {
  const data = new FormData();
  for (const [k, v] of entries) data.append(k, v);
  return data;
}

describe("poll form", () => {
  it("reads a choice poll with live results", () => {
    const input = parsePollForm(form([["title", "Colour"], ["kind", "choice"], ["option", "Red"], ["option", "Blue"], ["timing", "live"], ["audience", "anyone"], ["theme", "seed-packet"], ["closes_at", "2026-12-12T20:00"], ["encryption", "none"]]));
    expect(input).toMatchObject({ title: "Colour", kind: "choice", options: [{ label: "Red", icon: null, color: null }, { label: "Blue", icon: null, color: null }], timing: "live", audience: "anyone", theme: "seed-packet", closesAt: "2026-12-13T01:00:00.000Z", encrypted: false });
  });

  it("pairs each option with its icon and colour by position, and drops what the lists do not allow", () => {
    const input = parsePollForm(form([["kind", "choice"], ["option", "Garden"], ["option_icon", "tree"], ["option_color", "green"], ["option", ""], ["option_icon", "star"], ["option_color", "red"], ["option", "Roof"], ["option_icon", "<script>"], ["option_color", "#ff0000"]]));
    expect(input.options).toEqual([{ label: "Garden", icon: "tree", color: "green" }, { label: "Roof", icon: null, color: null }]);
  });

  it("reads questions after the first, in the order given, and drops an empty card", () => {
    const input = parsePollForm(form([
      ["languages", "fr"], ["languages", "en"], ["default_language", "fr"],
      ["title_fr", "T"], ["title_en", "T"], ["question_fr", "Q1"], ["question_en", "Q1"], ["kind", "yes-no"],
      ["question_order", "5"], ["question_order", "3"], ["question_order", "9"],
      ["q5_kind", "choice"], ["q5_question_fr", "Qui?"], ["q5_question_en", "Who?"], ["q5_option_fr", "Ana"], ["q5_option_en", "Ana"], ["q5_option_fr", "Ben"], ["q5_option_en", "Ben"], ["q5_option_icon", ""], ["q5_option_color", ""], ["q5_option_icon", ""], ["q5_option_color", ""],
      ["q3_kind", "yes-no"], ["q3_question_fr", "Adopter?"], ["q3_question_en", "Adopt?"],
      ["q9_kind", "yes-no"], ["q9_question_fr", ""], ["q9_question_en", ""],
    ]));
    expect(input.extraQuestions?.map((q) => [q.type, q.prompt, q.options.map((o) => o.label)])).toEqual([["single", "Qui?", ["Ana", "Ben"]], ["yes-no", "Adopter?", []]]);
    expect(input.translations.questions?.["q2"]?.question).toEqual({ fr: "Qui?", en: "Who?" });
    expect(input.translations.questions?.["q2"]?.options).toEqual([{ fr: "Ana", en: "Ana" }, { fr: "Ben", en: "Ben" }]);
    expect(input.translations.questions?.["q3"]?.question).toEqual({ fr: "Adopter?", en: "Adopt?" });
  });

  it("reads an approval poll: the kind multiple, with its options and their texts", () => {
    const input = parsePollForm(form([
      ["languages", "en"], ["languages", "fr"], ["default_language", "en"], ["title_en", "T"], ["title_fr", "T"], ["question_en", "Days?"], ["question_fr", "Jours?"], ["kind", "multiple"],
      ["option_en", "Monday"], ["option_fr", "Lundi"], ["option_icon", ""], ["option_color", ""], ["option_en", "Tuesday"], ["option_fr", "Mardi"], ["option_icon", "star"], ["option_color", "green"],
    ]));
    expect(input.kind).toBe("multiple");
    expect(input.options).toEqual([{ label: "Monday", icon: null, color: null }, { label: "Tuesday", icon: "star", color: "green" }]);
    expect(input.translations.options).toEqual([{ en: "Monday", fr: "Lundi" }, { en: "Tuesday", fr: "Mardi" }]);
  });

  it("reads an approval question after the first, and drops an empty card of that kind", () => {
    const input = parsePollForm(form([
      ["languages", "fr"], ["title_fr", "T"], ["question_fr", "Q1"], ["kind", "yes-no"],
      ["question_order", "4"], ["question_order", "6"],
      ["q4_kind", "multiple"], ["q4_question_fr", "Salles?"], ["q4_option_fr", "Hall"], ["q4_option_fr", "Jardin"], ["q4_option_icon", ""], ["q4_option_color", ""], ["q4_option_icon", ""], ["q4_option_color", ""],
      ["q6_kind", "multiple"], ["q6_question_fr", ""], ["q6_option_fr", ""],
    ]));
    expect(input.extraQuestions?.map((q) => [q.type, q.prompt, q.options.map((o) => o.label)])).toEqual([["multiple", "Salles?", ["Hall", "Jardin"]]]);
    expect(input.translations.questions?.["q2"]?.options).toEqual([{ fr: "Hall" }, { fr: "Jardin" }]);
  });

  it("takes an unknown kind for a yes-no question", () => {
    expect(parsePollForm(form([["kind", "approval"]])).kind).toBe("yes-no");
  });

  it("has no extra questions without a question order", () => {
    expect(parsePollForm(form([["title", "x"]])).extraQuestions).toBeUndefined();
  });

  it("falls back to the secret-ballot defaults for unknown values", () => {
    const input = parsePollForm(form([["title", "x"], ["timing", "now"], ["audience", "world"], ["theme", "neon"]]));
    expect(input).toMatchObject({ kind: "yes-no", timing: "close", audience: "voters", theme: "standard", opensAt: null, closesAt: "", encrypted: false });
  });

  it("reads how the colours are drawn", () => {
    expect(parsePollForm(form([["marks", "fill"]])).markFill).toBe(true);
    expect(parsePollForm(form([["marks", "outline"]])).markFill).toBe(false);
    expect(parsePollForm(form([])).markFill).toBe(false);
  });

  it("reads a sealed poll", () => {
    expect(parsePollForm(form([["title", "x"], ["encryption", "sealed"]])).encrypted).toBe(true);
  });

  it("reads the dates in the time zone of the organization", () => {
    const input = parsePollForm(form([["opens_mode", "date"], ["opens_at", "2026-12-10T09:00"], ["closes_at", "2026-12-12T20:00"]]), "America/Toronto");
    expect(input.opensAt).toBe("2026-12-10T14:00:00.000Z");
    expect(input.closesAt).toBe("2026-12-13T01:00:00.000Z");
    expect(parsePollForm(form([["closes_at", "2026-12-12T20:00"]])).opensAt).toBeNull();
    expect(parsePollForm(form([["opens_mode", "date"], ["opens_at", "soon"]])).opensAt).toBe("invalid");
    expect(parsePollForm(form([["closes_at", "whenever"]])).closesAt).toBe("");
  });

  it("reads the closing rules and a bad number becomes NaN so that the service refuses it", () => {
    const rules = parsePollForm(form([["rule_votes", "yes"], ["rule_votes_n", "12"], ["rule_turnout", "yes"], ["rule_turnout_p", "soon"], ["rule_threshold", "percent"], ["rule_threshold_p", "60"]])).rules;
    expect(rules.afterVotes).toBe(12);
    expect(Number.isNaN(rules.turnoutPercent)).toBe(true);
    expect(rules.threshold).toBe(60);
    expect(parsePollForm(form([["rule_threshold", "majority"]])).rules).toEqual({ afterVotes: null, turnoutPercent: null, threshold: "majority" });
    expect(parsePollForm(form([["rule_votes_n", "12"]])).rules).toEqual({ afterVotes: null, turnoutPercent: null, threshold: null });
  });

  it("reads a poll offered in two languages, the default first, with every option in each", () => {
    const input = parsePollForm(form([
      ["languages", "fr"], ["languages", "en"], ["default_language", "en"], ["kind", "choice"],
      ["title_fr", "Porte du hall"], ["title_en", "Lobby door"], ["question_fr", "Quelle couleur?"], ["question_en", "Which colour?"], ["description_fr", "Consultatif"], ["description_en", ""],
      ["option_fr", "Vert"], ["option_en", "Green"], ["option_icon", "leaf"], ["option_color", "green"],
      ["option_fr", "Bleu"], ["option_en", "Blue"], ["option_icon", ""], ["option_color", ""],
      ["option_fr", "dropped with its row"], ["option_en", ""], ["option_icon", ""], ["option_color", ""],
    ]));
    expect(input.title).toBe("Lobby door");
    expect(input.question).toBe("Which colour?");
    expect(input.options.map((o) => o.label)).toEqual(["Green", "Blue"]);
    expect(input.options[0]).toMatchObject({ icon: "leaf", color: "green" });
    expect(input.translations.languages).toEqual(["en", "fr"]);
    expect(input.translations.title).toEqual({ en: "Lobby door", fr: "Porte du hall" });
    expect(input.translations.question).toEqual({ en: "Which colour?", fr: "Quelle couleur?" });
    expect(input.translations.options).toEqual([{ en: "Green", fr: "Vert" }, { en: "Blue", fr: "Bleu" }]);
  });

  it("keeps working with a form that carries one language and no list of languages", () => {
    const input = parsePollForm(form([["title", "Hello"], ["kind", "choice"], ["option", "A"], ["option", "B"]]));
    expect(input.title).toBe("Hello");
    expect(input.options.map((o) => o.label)).toEqual(["A", "B"]);
    expect(input.translations.languages).toEqual([]);
  });

  it("reads whether a vote can be changed", () => {
    expect(parsePollForm(form([["allow_change", "yes"]])).allowChange).toBe(true);
    expect(parsePollForm(form([])).allowChange).toBe(false);
  });
});
