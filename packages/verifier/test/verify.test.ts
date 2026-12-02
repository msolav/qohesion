// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from "vitest";
import { MerkleLog, hashLeaf, receiptCode, toHex, verifyInclusion as ledgerVerifyInclusion } from "@qohesion/ledger";
import { generateCountingKeys, seal } from "../../../apps/web/src/lib/server/seal.js";
import { inclusionPath, leafHash, merkleRoot, receiptCode as ownReceiptCode, verifyInclusion } from "../src/primitives.js";
import { verifyTranscript, type Report } from "../src/verify.js";
import { buildFixture, clone } from "./fixtures.js";

const CHOICES = ["yes", "yes", "no", "yes", "abstain", "no", "yes"];
const status = (r: Report, id: string) => r.checks.find((c) => c.id === id)?.status;
const failed = (r: Report) => r.checks.filter((c) => c.status === "fail").map((c) => c.id);

describe("primitives agree with the ledger package", () => {
  it("computes the same root, receipt codes and inclusion proofs for every size up to 20", () => {
    for (let n = 0; n <= 20; n++) {
      const log = new MerkleLog();
      const leaves: Buffer[] = [];
      for (let i = 0; i < n; i++) {
        const bytes = new TextEncoder().encode(`ballot-${i}`);
        log.append(bytes);
        leaves.push(leafHash(bytes));
        expect(toHex(leaves[i] as Buffer)).toBe(toHex(hashLeaf(bytes)));
        expect(ownReceiptCode(leaves[i] as Buffer)).toBe(receiptCode(log.leafHash(i)));
      }
      expect(toHex(merkleRoot(leaves))).toBe(log.root());
      for (let i = 0; i < n; i++) {
        const path = inclusionPath(leaves, i);
        expect(path.map(toHex)).toEqual(log.inclusionProof(i));
        const root = Buffer.from(log.root(), "hex");
        expect(verifyInclusion(leaves[i] as Buffer, i, n, path, root)).toBe(true);
        expect(ledgerVerifyInclusion({ leafHash: log.leafHash(i), index: i, size: n, path: log.inclusionProof(i), root: log.root() })).toBe(true);
        expect(verifyInclusion(leaves[i] as Buffer, (i + 1) % n === i ? i : (i + 1) % n, n, path, root)).toBe(n === 1);
      }
    }
  });

  it("opens ballots sealed by the web application, padded or not", async () => {
    const { openSealed, privateKeyFromCountingKey } = await import("../src/primitives.js");
    const keys = generateCountingKeys();
    const key = privateKeyFromCountingKey(keys.countingKey.toLowerCase().replace(/-/g, " "));
    expect(key).not.toBeNull();
    expect(openSealed(key!, seal(keys.publicKey, "option-a"))).toBe("option-a");
    expect(openSealed(key!, seal(keys.publicKey, JSON.stringify({ q1: "a", q2: "b" })))).toBe('{"q1":"a","q2":"b"}');
    const other = privateKeyFromCountingKey(generateCountingKeys().countingKey);
    expect(openSealed(other!, seal(keys.publicKey, "x"))).toBeNull();
  });
});

describe("verifyTranscript", () => {
  it("passes a valid sealed transcript and recounts it", () => {
    const { ledger, results } = buildFixture(CHOICES);
    const code = ledger.entries[3]!.receipt;
    const report = verifyTranscript(ledger, { receipt: code.toLowerCase(), results });
    expect(failed(report)).toEqual([]);
    expect(report.ok).toBe(true);
    for (const id of ["format", "size", "entries", "receipts", "order", "sequence", "root", "inclusion", "open", "recount", "totals"]) expect(status(report, id)).toBe("pass");
    expect(report.tally).toEqual({ q1: { yes: 4, no: 2, abstain: 1 } });
    expect(report.checkpoint?.text).toBe(`qohesion-checkpoint-v1\npoll-123\n7\n${ledger.root}\n`);
  });

  it("passes a poll of several questions and a poll of readable ballots", () => {
    const multi = buildFixture([{ q1: "a", q2: "x" }, { q1: "b", q2: "x" }, { q1: "a", q2: "y" }]);
    const r1 = verifyTranscript(multi.ledger, { results: multi.results });
    expect(r1.ok).toBe(true);
    expect(r1.tally).toEqual({ q1: { a: 2, b: 1 }, q2: { x: 2, y: 1 } });
    const open = buildFixture(["yes", "no", "yes"], { sealed: false });
    const r2 = verifyTranscript(open.ledger, { results: open.results });
    expect(r2.ok).toBe(true);
    expect(status(r2, "open")).toBe("skip");
    expect(r2.tally).toEqual({ q1: { yes: 2, no: 1 } });
  });

  it("recounts an approval question: one count for each option a ballot lists, and the ballots that list none", () => {
    for (const sealed of [true, false]) {
      const choices = [{ q1: "o1,o3" }, { q1: "o2" }, { q1: "" }, { q1: "o1,o2,o3" }, { q1: "o3" }];
      const { ledger, results } = buildFixture(choices, { sealed, approval: ["q1"] });
      const report = verifyTranscript(ledger, { results });
      expect(failed(report)).toEqual([]);
      expect(report.ok).toBe(true);
      expect(report.tally).toEqual({ q1: { o1: 2, o2: 2, o3: 3 } });
      expect(report.checks.find((c) => c.id === "recount")?.detail).toMatch(/\(none=1\)/);
      expect(status(report, "totals")).toBe("pass");
      expect(results.ballots).toBe(5);
    }
  });

  it("keeps a question that every ballot leaves empty in the recount, with zero for each option", () => {
    const { ledger, results } = buildFixture([{ q1: "" }, { q1: "" }], { sealed: false, approval: ["q1"] });
    const report = verifyTranscript(ledger, { results });
    expect(report.tally).toEqual({ q1: {} });
    expect(report.ok).toBe(true);
  });

  it("fails when the published approvals, the ballots with none, or the ballots counted differ from the recount", () => {
    const { ledger, results } = buildFixture([{ q1: "o1,o2" }, { q1: "" }, { q1: "o1" }], { sealed: false, approval: ["q1"] });
    const wrongCount = clone(results);
    wrongCount.questions[0]!.counts["o1"] = 3;
    expect(verifyTranscript(ledger, { results: wrongCount }).checks.find((c) => c.id === "totals")?.detail).toContain("q1/o1: recount 2, published 3");
    const wrongBlank = clone(results);
    wrongBlank.questions[0]!.blank = 0;
    expect(verifyTranscript(ledger, { results: wrongBlank }).checks.find((c) => c.id === "totals")?.detail).toContain("q1/(no option): recount 1, published 0");
    const wrongBallots = clone(results);
    wrongBallots.ballots = 4;
    expect(verifyTranscript(ledger, { results: wrongBallots }).checks.find((c) => c.id === "totals")?.detail).toContain("ballots: recount 3, published 4");
    expect(verifyTranscript(ledger, { results }).ok).toBe(true);
  });

  it("leaves replaced ballots out of an approval recount", () => {
    const { ledger, results } = buildFixture([{ q1: "o1" }, { q1: "o1,o2" }, { q1: "" }], { sealed: false, approval: ["q1"], replaced: [0] });
    const report = verifyTranscript(ledger, { results });
    expect(failed(report)).toEqual([]);
    expect(report.tally).toEqual({ q1: { o1: 1, o2: 1 } });
    expect(results.ballots).toBe(2);
  });

  it("opens ballots of a large block, with approval questions beside others", () => {
    const wide = Array.from({ length: 12 }, (_, i) => `o${i + 1}`).join(",");
    const choices = Array.from({ length: 8 }, (_, i) => ({ q1: i % 2 === 0 ? wide : "", q2: "for", ...Object.fromEntries(Array.from({ length: 6 }, (_, j) => [`q${j + 3}`, wide])) }));
    const { ledger, results } = buildFixture(choices, { sealed: true, approval: ["q1", "q3", "q4", "q5", "q6", "q7", "q8"], block: 768 });
    const report = verifyTranscript(ledger, { results });
    expect(failed(report)).toEqual([]);
    expect(status(report, "open")).toBe("pass");
    expect(report.tally?.["q1"]?.["o12"]).toBe(4);
    expect(report.tally?.["q2"]).toEqual({ for: 8 });
  });

  it("fails a tampered entry", () => {
    const { ledger, results } = buildFixture(CHOICES);
    const bad = clone(ledger);
    const row = bad.entries[2]!;
    const entry = JSON.parse(row.entry) as { sealed: string };
    // Flip one bit in the ciphertext: the entry changes, so its hash and the root no longer match, and the tag fails.
    const data = Buffer.from(entry.sealed, "base64url");
    data[data.length - 1] = (data[data.length - 1] ?? 0) ^ 1;
    row.entry = JSON.stringify({ ...entry, sealed: data.toString("base64url") });
    const report = verifyTranscript(bad, { results });
    expect(report.ok).toBe(false);
    expect(failed(report)).toEqual(expect.arrayContaining(["root", "receipts", "open"]));
    expect(status(report, "totals")).toBe("skip");
  });

  it("fails a tampered entry even when its listed receipt and the order are repaired", () => {
    const { ledger } = buildFixture(["yes", "no", "yes", "no"], { sealed: false });
    const bad = clone(ledger);
    const row = bad.entries[0]!;
    row.entry = row.entry.replace(/"(yes|no)"/, (_m, c: string) => (c === "yes" ? '"no"' : '"yes"'));
    row.receipt = receiptCode(toHex(hashLeaf(new TextEncoder().encode(row.entry))));
    const report = verifyTranscript(bad);
    expect(status(report, "root")).toBe("fail");
    expect(report.ok).toBe(false);
  });

  it("fails a removed ballot, a wrong size and a wrong root", () => {
    const { ledger, results } = buildFixture(CHOICES);
    const removed = clone(ledger);
    removed.results = null;
    // Remove the ballot with sequence number 0: removing the last one would leave no gap (an undetectable case).
    removed.entries.splice(removed.entries.findIndex((e) => (JSON.parse(e.entry) as { seq: number }).seq === 0), 1);
    const r1 = verifyTranscript(removed, { results });
    expect(r1.ok).toBe(false);
    expect(failed(r1)).toEqual(expect.arrayContaining(["size", "root", "sequence"]));
    expect(status(r1, "totals")).toBe("fail");

    const wrongRoot = clone(ledger);
    wrongRoot.root = "0".repeat(64);
    const r2 = verifyTranscript(wrongRoot, { results });
    expect(r2.ok).toBe(false);
    expect(failed(r2)).toEqual(["root"]);

    const wrongSize = clone(ledger);
    wrongSize.size = 8;
    expect(failed(verifyTranscript(wrongSize, { results }))).toEqual(["size"]);
  });

  it("fails a receipt that is not in the ledger, and one that is not a code", () => {
    const { ledger } = buildFixture(CHOICES);
    const missing = verifyTranscript(ledger, { receipt: "ZZZZ-ZZZZ-ZZZZ" });
    expect(status(missing, "inclusion")).toBe("fail");
    expect(missing.ok).toBe(false);
    expect(missing.checks.find((c) => c.id === "inclusion")?.detail).toContain("No entry has receipt ZZZZ-ZZZZ-ZZZZ");
    const garbage = verifyTranscript(ledger, { receipt: "hello" });
    expect(status(garbage, "inclusion")).toBe("fail");
    // A receipt of another poll's ballot is not in this one either.
    const other = buildFixture(["yes", "no"], { poll: "other" });
    expect(status(verifyTranscript(ledger, { receipt: other.ledger.entries[0]!.receipt }), "inclusion")).toBe("fail");
  });

  it("fails when the published totals differ from the recount", () => {
    const { ledger, results } = buildFixture(CHOICES);
    const wrong = clone(results);
    wrong.counts["no"] = 3;
    wrong.questions[0]!.counts["no"] = 3;
    wrong.questions[0]!.counts["yes"] = 3;
    const report = verifyTranscript(ledger, { results: wrong });
    expect(failed(report)).toEqual(["totals"]);
    expect(report.ok).toBe(false);
    const detail = report.checks.find((c) => c.id === "totals")!.detail;
    expect(detail).toContain("q1/no: recount 2, published 3");
    expect(detail).toContain("q1/yes: recount 4, published 3");
  });

  it("reads totals from `counts` when `questions` is absent, and skips withheld totals", () => {
    const { ledger, results } = buildFixture(CHOICES);
    expect(verifyTranscript(ledger, { results: { counts: results.counts } }).ok).toBe(true);
    const withheld = verifyTranscript(ledger, { results: { counts: null, questions: null, turnout: 7 } });
    expect(status(withheld, "totals")).toBe("skip");
    expect(withheld.ok).toBe(true);
    expect(verifyTranscript(ledger, { results: { counts: null }, strict: true }).ok).toBe(false);
  });

  it("skips the recount when a sealed poll has no published key, and fails a wrong key", () => {
    const hidden = buildFixture(CHOICES, { publishKey: false });
    const r1 = verifyTranscript(hidden.ledger, { results: hidden.results });
    expect(status(r1, "root")).toBe("pass");
    expect(status(r1, "open")).toBe("skip");
    expect(status(r1, "recount")).toBe("skip");
    expect(r1.ok).toBe(true);
    const wrongKey = clone(hidden.ledger);
    wrongKey.countingKey = generateCountingKeys().countingKey;
    const r2 = verifyTranscript(wrongKey, { results: hidden.results });
    expect(status(r2, "open")).toBe("fail");
    expect(r2.ok).toBe(false);
    wrongKey.countingKey = "not a key";
    expect(status(verifyTranscript(wrongKey), "open")).toBe("fail");
  });

  it("compares a checkpoint held elsewhere", () => {
    const { ledger } = buildFixture(CHOICES);
    const report = verifyTranscript(ledger);
    const digest = report.checkpoint!.digest;
    expect(status(verifyTranscript(ledger, { checkpoint: digest }), "checkpoint")).toBe("pass");
    expect(status(verifyTranscript(ledger, { checkpoint: report.checkpoint!.text }), "checkpoint")).toBe("pass");
    expect(status(verifyTranscript(ledger, { checkpoint: "00".repeat(32) }), "checkpoint")).toBe("fail");
    expect(status(report, "checkpoint")).toBe("skip");
  });

  it("refuses a file that is not a version 1 ledger", () => {
    expect(verifyTranscript(null).ok).toBe(false);
    expect(verifyTranscript({ formatVersion: 2 }).ok).toBe(false);
    const { ledger } = buildFixture(CHOICES);
    expect(verifyTranscript({ ...ledger, entries: "nope" }).ok).toBe(false);
    expect(verifyTranscript({ ...ledger, root: "abc" }).ok).toBe(false);
  });

  it("fails an entry that belongs to another poll", () => {
    const { ledger } = buildFixture(["yes", "no"], { sealed: false });
    const foreign = buildFixture(["yes", "no"], { sealed: false, poll: "elsewhere" });
    const mixed = clone(ledger);
    mixed.entries[0] = foreign.ledger.entries[0]!;
    expect(status(verifyTranscript(mixed), "entries")).toBe("fail");
  });

  it("leaves replaced ballots out of the recount and the totals, and says how many", () => {
    // Ballots 0 and 2 were replaced by later ones of the same people: only 5 count.
    const { ledger } = buildFixture(CHOICES, { replaced: [0, 2] });
    expect(ledger.replaced).toHaveLength(2);
    const report = verifyTranscript(ledger);
    expect(failed(report)).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.replaced).toBe(2);
    expect(status(report, "replaced")).toBe("pass");
    expect(report.tally).toEqual({ q1: { yes: 3, no: 1, abstain: 1 } });
    expect(report.checks.find((c) => c.id === "recount")!.detail).toContain("5 ballots counted, 2 replaced ones excluded");
  });

  it("fails the totals when replaced ballots are counted anyway, or when the list is wrong", () => {
    const { ledger } = buildFixture(CHOICES, { replaced: [0, 2] });
    const stripped = clone(ledger);
    stripped.replaced = [];
    const r1 = verifyTranscript(stripped);
    expect(failed(r1)).toEqual(["totals"]);
    const unknown = clone(ledger);
    unknown.replaced = ["ZZZZ-ZZZZ-ZZZZ"];
    expect(status(verifyTranscript(unknown), "replaced")).toBe("fail");
    const twice = clone(ledger);
    twice.replaced = [ledger.replaced[0]!, ledger.replaced[0]!];
    expect(status(verifyTranscript(twice), "replaced")).toBe("fail");
    const all = clone(ledger);
    all.replaced = ledger.entries.map((e) => e.receipt);
    expect(status(verifyTranscript(all), "replaced")).toBe("fail");
    const hidden = clone(ledger) as Partial<typeof ledger>;
    delete hidden.replaced;
    const r2 = verifyTranscript(hidden);
    expect(status(r2, "replaced")).toBe("skip");
    expect(status(r2, "totals")).toBe("fail");
    expect(r2.checks.find((c) => c.id === "totals")!.detail).toContain("does not say which ballots were replaced");
  });

  it("uses the results embedded in the transcript, and prefers an explicit one", () => {
    const { ledger, results } = buildFixture(CHOICES);
    expect(status(verifyTranscript(ledger), "totals")).toBe("pass");
    const wrong = clone(ledger);
    wrong.results!.questions[0]!.counts["yes"] = 1;
    wrong.results!.counts["yes"] = 1;
    expect(failed(verifyTranscript(wrong))).toEqual(["totals"]);
    // An explicit results argument wins over the embedded ones.
    expect(status(verifyTranscript(wrong, { results }), "totals")).toBe("pass");
    // Embedded results withheld from this viewer: skipped.
    const none = clone(ledger);
    none.results = null;
    expect(status(verifyTranscript(none), "totals")).toBe("skip");
  });

  it("reads the approval block and entries without sequence numbers", () => {
    const { ledger } = buildFixture(CHOICES, { sealed: false });
    expect(verifyTranscript(ledger).approval).toEqual(ledger.approval);
    const noApproval = clone(ledger);
    noApproval.approval = null;
    expect(verifyTranscript(noApproval).approval).toBeNull();
    // New entries carry no `seq`: the entries are rebuilt without it, and the check is skipped.
    const entries = ledger.entries.map(({ entry }) => {
      const { seq: _seq, ...rest } = JSON.parse(entry) as { seq: number };
      return JSON.stringify(rest);
    });
    const bytesOf = (t: string) => new TextEncoder().encode(t);
    const hashed = entries.map((entry) => ({ entry, hash: toHex(hashLeaf(bytesOf(entry))) })).sort((a, b) => (a.hash < b.hash ? -1 : 1));
    const log = new MerkleLog();
    for (const h of hashed) log.append(bytesOf(h.entry));
    const noSeq = { ...clone(ledger), root: log.root(), entries: hashed.map((h) => ({ receipt: receiptCode(h.hash), entry: h.entry })), replaced: [] as string[] };
    const report = verifyTranscript(noSeq, { results: buildFixture(CHOICES).results });
    expect(status(report, "sequence")).toBe("skip");
    expect(failed(report)).toEqual([]);
  });
});
