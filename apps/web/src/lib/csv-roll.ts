// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * A spreadsheet exported as CSV, read into the text the roll accepts: one entry a line, "Name <address>" where the row
 * also holds a name. The address is the cell with an "@" in it. Any other cells of the row are the name. A header row has
 * no address and is skipped. The delimiter is a comma, a semicolon or a tab, found from the first lines.
 */

function delimiterOf(text: string): string {
  const head = text.split(/\r?\n/).slice(0, 5).join("\n");
  const counts = [",", ";", "\t"].map((d) => [d, head.split(d).length - 1] as const);
  return counts.sort((a, b) => b[1] - a[1])[0]?.[0] ?? ",";
}

/** The rows of the text with their cells. Quoted cells may hold the delimiter, doubled quotes and line breaks. */
export function parseCsv(text: string): string[][] {
  const delimiter = delimiterOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const end = (): void => {
    row.push(cell);
    cell = "";
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? "";
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) end();
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      end();
      rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    end();
    rows.push(row);
  }
  return rows;
}

/** The roll text for a CSV. Rows without an address are left out, so a header row never reaches the roll. */
export function csvToRollText(text: string): string {
  const lines: string[] = [];
  for (const row of parseCsv(text.replace(/^﻿/, ""))) {
    const cells = row.map((c) => c.trim());
    const at = cells.findIndex((c) => c.includes("@"));
    if (at < 0) continue;
    const address = cells[at] ?? "";
    const name = cells.filter((c, i) => i !== at && c !== "").join(" ").replace(/[<>"]/g, " ").replace(/\s+/g, " ").trim();
    // A name with a comma or a semicolon is quoted, as the roll expects.
    lines.push(name === "" ? address : /[,;]/.test(name) ? `"${name}" <${address}>` : `${name} <${address}>`);
  }
  return lines.join("\n");
}
