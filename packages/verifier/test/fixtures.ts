// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Fixtures are built with the real ledger package and the real sealing code of the web application, so that the
 * verifier is checked against what the server writes, not against its own reading of the format.
 */

import { MerkleLog, hashLeaf, receiptCode, toHex } from "@qohesion/ledger";
import { generateCountingKeys, seal } from "../../../apps/web/src/lib/server/seal.js";

export interface Ledger {
  formatVersion: number;
  poll: string;
  root: string;
  size: number;
  countingKey: string | null;
  approval: { rule: string; approvals: number; eligible: number; at: string; digest: string } | null;
  replaced: string[];
  results: Fixture["results"] | null;
  entries: { receipt: string; entry: string }[];
}

export interface Fixture {
  ledger: Ledger;
  results: { status: string; turnout: number; ballots?: number; counts: Record<string, number>; questions: { id: string; counts: Record<string, number>; blank?: number }[] };
}

/**
 * `choices` are option ids (one question) or records from question id to answer (several). An approval question (named in
 * `approval`) answers with the approved ids joined by commas, empty for none, and its results carry the ballots that approve
 * none and the ballots counted, as the application publishes them. `block` is the size of the sealed block of the poll.
 */
export function buildFixture(choices: (string | Record<string, string>)[], options: { sealed?: boolean; publishKey?: boolean; poll?: string; replaced?: number[]; approval?: string[]; block?: number } = {}): Fixture {
  const poll = options.poll ?? "poll-123";
  const sealed = options.sealed ?? true;
  const keys = generateCountingKeys();
  const raw = choices.map((choice, seq) => {
    const multi = typeof choice !== "string";
    const plain = multi ? JSON.stringify(choice) : choice;
    const entry = sealed
      ? JSON.stringify({ v: multi ? 2 : 1, poll, seq, sealed: seal(keys.publicKey, plain, options.block) })
      : multi
        ? JSON.stringify({ v: 2, poll, seq, answers: choice, nonce: `n${seq}` })
        : JSON.stringify({ v: 1, poll, seq, choice, nonce: `n${seq}` });
    const bytes = new TextEncoder().encode(entry);
    const hash = toHex(hashLeaf(bytes));
    return { entry, bytes, hash, receipt: receiptCode(hash), index: seq };
  });
  const replacedSet = new Set(options.replaced ?? []);
  // The application publishes entries ordered by leaf hash.
  raw.sort((a, b) => (a.hash < b.hash ? -1 : 1));
  const log = new MerkleLog();
  for (const r of raw) log.append(r.bytes);

  const questions: Record<string, Record<string, number>> = {};
  const approval = new Set(options.approval ?? []);
  const blanks: Record<string, number> = {};
  for (const [i, choice] of choices.entries()) {
    if (replacedSet.has(i)) continue;
    for (const [q, o] of Object.entries(typeof choice === "string" ? { q1: choice } : choice)) {
      questions[q] ??= {};
      if (!approval.has(q)) {
        questions[q][o] = (questions[q][o] ?? 0) + 1;
        continue;
      }
      const approved = o === "" ? [] : o.split(",");
      if (approved.length === 0) blanks[q] = (blanks[q] ?? 0) + 1;
      for (const option of approved) questions[q][option] = (questions[q][option] ?? 0) + 1;
    }
  }
  const results: Fixture["results"] = {
    status: "closed",
    turnout: choices.length - replacedSet.size,
    ...(approval.size > 0 ? { ballots: choices.length - replacedSet.size } : {}),
    counts: questions["q1"] ?? {},
    questions: Object.entries(questions).map(([id, counts]) => ({ id, counts, ...(approval.has(id) ? { blank: blanks[id] ?? 0 } : {}) })),
  };
  return {
    ledger: {
      formatVersion: 1,
      poll,
      root: log.root(),
      size: raw.length,
      countingKey: sealed && options.publishKey !== false ? keys.countingKey : null,
      approval: { rule: "majority", approvals: 2, eligible: 3, at: "2026-11-27T15:00:00.000Z", digest: "a".repeat(64) },
      replaced: raw.filter((r) => replacedSet.has(r.index)).map((r) => r.receipt).sort(),
      results,
      entries: raw.map((r) => ({ receipt: r.receipt, entry: r.entry })),
    },
    results,
  };
}

/** A copy that can be changed without touching the original. */
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
