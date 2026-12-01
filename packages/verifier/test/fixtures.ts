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
  entries: { receipt: string; entry: string }[];
}

export interface Fixture {
  ledger: Ledger;
  results: { status: string; turnout: number; counts: Record<string, number>; questions: { id: string; counts: Record<string, number> }[] };
}

/** `choices` are option ids (one question) or records from question id to option id (several). */
export function buildFixture(choices: (string | Record<string, string>)[], options: { sealed?: boolean; publishKey?: boolean; poll?: string } = {}): Fixture {
  const poll = options.poll ?? "poll-123";
  const sealed = options.sealed ?? true;
  const keys = generateCountingKeys();
  const raw = choices.map((choice, seq) => {
    const multi = typeof choice !== "string";
    const plain = multi ? JSON.stringify(choice) : choice;
    const entry = sealed
      ? JSON.stringify({ v: multi ? 2 : 1, poll, seq, sealed: seal(keys.publicKey, plain) })
      : multi
        ? JSON.stringify({ v: 2, poll, seq, answers: choice, nonce: `n${seq}` })
        : JSON.stringify({ v: 1, poll, seq, choice, nonce: `n${seq}` });
    const bytes = new TextEncoder().encode(entry);
    const hash = toHex(hashLeaf(bytes));
    return { entry, bytes, hash, receipt: receiptCode(hash) };
  });
  // The application publishes entries ordered by leaf hash.
  raw.sort((a, b) => (a.hash < b.hash ? -1 : 1));
  const log = new MerkleLog();
  for (const r of raw) log.append(r.bytes);

  const questions: Record<string, Record<string, number>> = {};
  for (const choice of choices) {
    for (const [q, o] of Object.entries(typeof choice === "string" ? { q1: choice } : choice)) {
      questions[q] ??= {};
      questions[q][o] = (questions[q][o] ?? 0) + 1;
    }
  }
  return {
    ledger: {
      formatVersion: 1,
      poll,
      root: log.root(),
      size: raw.length,
      countingKey: sealed && options.publishKey !== false ? keys.countingKey : null,
      entries: raw.map((r) => ({ receipt: r.receipt, entry: r.entry })),
    },
    results: {
      status: "closed",
      turnout: choices.length,
      counts: questions["q1"] ?? {},
      questions: Object.entries(questions).map(([id, counts]) => ({ id, counts })),
    },
  };
}

/** A copy that can be changed without touching the original. */
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
