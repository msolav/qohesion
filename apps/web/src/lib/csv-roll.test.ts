// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { csvToRollText, parseCsv } from "./csv-roll.js";
import { parseRollText } from "./roll-line.js";

describe("a CSV read as roll text", () => {
  it("joins the name cells of a row with the address, and skips a header row", () => {
    const csv = "First name,Last name,Email\nMarie,Tremblay,marie@example.org\nAnn,,ann@example.org\n";
    expect(csvToRollText(csv)).toBe("Marie Tremblay <marie@example.org>\nAnn <ann@example.org>");
  });

  it("reads quoted cells with a comma, doubled quotes and a semicolon or tab delimiter", () => {
    expect(csvToRollText('"Tremblay, Marie","marie@example.org"')).toBe('"Tremblay, Marie" <marie@example.org>');
    expect(csvToRollText("Marie;marie@example.org\nJean;jean@example.org")).toBe("Marie <marie@example.org>\nJean <jean@example.org>");
    expect(csvToRollText("Marie\tmarie@example.org")).toBe("Marie <marie@example.org>");
    expect(parseCsv('a,"he said ""hi""",c')).toEqual([["a", 'he said "hi"', "c"]]);
  });

  it("gives text that the roll reads back as the same entries", () => {
    const entries = parseRollText(csvToRollText('Name,Email\n"Tremblay, Marie",marie@example.org\n,solo@example.org\r\n'));
    expect(entries.map((e) => [e.name, e.address])).toEqual([["Tremblay, Marie", "marie@example.org"], [null, "solo@example.org"]]);
  });

  it("keeps a byte order mark and blank lines from becoming entries", () => {
    expect(csvToRollText("﻿Email\n\na@example.org\n\n")).toBe("a@example.org");
    expect(csvToRollText("")).toBe("");
  });
});
