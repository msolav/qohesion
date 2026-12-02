// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * What the results of one question show, as plain numbers. A question with one answer per ballot (yes-no, one choice)
 * shows each option as a share of the answers, which are the ballots. An approval question shows each option as a share
 * of the ballots that approve it: a ballot approves several options, so the shares are of the ballots cast and not of
 * the sum of approvals, and together they can pass the whole.
 */

import type { QuestionType } from "./methods.js";

export interface Summary {
  /** What the shares are of: ballots cast (the sum of the counts for a question with one answer per ballot). */
  readonly base: number;
  /** The highest count. */
  readonly best: number;
  /** How many options hold the highest count. Zero when no option has any. */
  readonly leaders: number;
  /** The sum of the counts: for approval, the approvals given. */
  readonly sum: number;
}

export function summarize(type: QuestionType, counts: Readonly<Record<string, number>>, ballots: number | null): Summary {
  const values = Object.values(counts);
  const sum = values.reduce((a, b) => a + b, 0);
  const best = Math.max(0, ...values);
  return { base: type === "multiple" ? (ballots ?? 0) : sum, best, leaders: best > 0 ? values.filter((n) => n === best).length : 0, sum };
}

/** A share in whole percent, of the base. Never above 100. */
export const percentOf = (n: number, base: number): number => (base > 0 ? Math.min(100, Math.round((n / base) * 100)) : 0);

/** What the line under the bars says. */
export type Verdict = "no_ballots" | "no_approval" | "tie" | "lead";

export function verdict(type: QuestionType, s: Summary): Verdict {
  if (s.base === 0) return "no_ballots";
  if (type === "multiple" && s.best === 0) return "no_approval";
  return s.leaders > 1 ? "tie" : "lead";
}
