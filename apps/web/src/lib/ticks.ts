// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * The answer to an approval question (type `multiple`, ADR 0011). A ballot approves any subset of the options, none
 * included. Stored and published, the answer is the ids of the approved options in the order of the options, joined by
 * commas, and the empty text for none. One subset has one text, so that ballots and recounts compare as plain text. An
 * option id never holds a comma (`o1`..`o12`, `for`, `against`, `abstain`).
 */

/** What the ballot page holds for a question that is ticked "None of these". Never stored: the stored form of none is "". */
export const NONE = "none";

/** The ids in a stored answer. */
export function approvedIds(stored: string): string[] {
  return stored === "" ? [] : stored.split(",");
}

/**
 * The stored answer for a set of ids, or null when an id is not an option or is repeated. The order of `ids` does not
 * matter: the result follows the order of the options.
 */
export function storedApproval(ids: readonly string[], options: readonly { readonly id: string }[]): string | null {
  const wanted = new Set(ids);
  if (wanted.size !== ids.length) return null;
  const known = new Set(options.map((o) => o.id));
  if (ids.some((id) => !known.has(id))) return null;
  return options.filter((o) => wanted.has(o.id)).map((o) => o.id).join(",");
}

/** The ids ticked on the page, from the state of the question: a list of ids, `NONE` or nothing yet. */
export function ticked(state: string | undefined): string[] {
  return state === undefined || state === NONE ? [] : approvedIds(state);
}

/** The state of a question after one option is ticked or cleared. Ticking an option clears "None of these". */
export function toggled(state: string | undefined, options: readonly { readonly id: string }[], id: string, on: boolean): string {
  const now = new Set(ticked(state));
  if (on) now.add(id);
  else now.delete(id);
  return options.filter((o) => now.has(o.id)).map((o) => o.id).join(",");
}

/** Whether the question has an answer on the page: an option is ticked, or "None of these" is. */
export const isAnswered = (state: string | undefined): boolean => (state ?? "") !== "";

/** The text of an answer to an approval question: the labels of the approved options, or `none` when no option is. */
export function approvalText(stored: string, options: readonly { readonly id: string }[], label: (option: { readonly id: string }, index: number) => string, none: string): string {
  const ids = approvedIds(stored);
  if (ids.length === 0) return none;
  return options.flatMap((o, i) => (ids.includes(o.id) ? [label(o, i)] : [])).join(", ");
}
