// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

import { checkpoint, inclusionPath, isHash, leafHash, merkleRoot, normalizeReceiptCode, openSealed, privateKeyFromCountingKey, receiptCode, sha256, toHex, verifyInclusion } from "./primitives.js";

export type Status = "pass" | "fail" | "skip";

export interface Check {
  readonly id: string;
  readonly status: Status;
  readonly title: string;
  readonly detail: string;
}

/**
 * Counts by option, for each question id. An approval question holds a list of options in one answer (the ids joined by
 * commas, empty for none): the count of an option is the number of ballots that list it.
 */
export type Tally = Record<string, Record<string, number>>;

export interface Approval {
  readonly rule: string;
  readonly approvals: number;
  readonly eligible: number;
  readonly at: string;
  readonly digest: string;
}

export interface Report {
  readonly poll: string | null;
  readonly size: number | null;
  readonly root: string | null;
  /** The checkpoint text and digest of the published ledger, to compare with a copy held elsewhere. */
  readonly checkpoint: { readonly text: string; readonly digest: string } | null;
  readonly tally: Tally | null;
  /** How the poll was approved, as published (informational, not a check). Null when none is recorded or the field is absent. */
  readonly approval: Approval | null;
  /** Ballots left out of the recount because a later ballot of the same person replaced them. */
  readonly replaced: number;
  readonly checks: readonly Check[];
  /** No check failed (and none was skipped, in strict mode). */
  readonly ok: boolean;
}

export interface Options {
  /** A receipt code as the voter has it. */
  readonly receipt?: string | undefined;
  /** The published results (the JSON of the results endpoint). Replaces the `results` field of the transcript when given. */
  readonly results?: unknown;
  /** A checkpoint digest (hexadecimal) or checkpoint text obtained somewhere other than from the server being checked. */
  readonly checkpoint?: string | undefined;
  /** Treat a skipped check as a failure. */
  readonly strict?: boolean | undefined;
}

interface Entry {
  readonly receipt: string;
  readonly entry: string;
}

interface Parsed {
  readonly raw: string;
  readonly leaf: Buffer;
  readonly seq: unknown;
  readonly sealed: string | null;
  readonly answers: Record<string, string> | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStringRecord = (v: unknown): v is Record<string, string> => isRecord(v) && Object.values(v).every((x) => typeof x === "string");
const list = (items: readonly string[], max = 5): string => items.slice(0, max).join(", ") + (items.length > max ? `, and ${items.length - max} more` : "");

export function verifyTranscript(transcript: unknown, options: Options = {}): Report {
  const checks: Check[] = [];
  const add = (id: string, status: Status, title: string, detail: string): Status => {
    checks.push({ id, status, title, detail });
    return status;
  };
  const done = (partial: Partial<Report> = {}): Report => ({
    poll: null, size: null, root: null, checkpoint: null, tally: null, approval: null, replaced: 0, ...partial, checks,
    ok: checks.every((c) => c.status === "pass" || (c.status === "skip" && !options.strict)),
  });

  // 1. Format
  if (!isRecord(transcript)) {
    add("format", "fail", "Transcript format", "The file is not a JSON object.");
    return done();
  }
  if (transcript["formatVersion"] !== 1) {
    add("format", "fail", "Transcript format", `formatVersion is ${JSON.stringify(transcript["formatVersion"])}; this verifier reads version 1 only.`);
    return done();
  }
  const { poll, root, size, countingKey, entries } = transcript as { poll?: unknown; root?: unknown; size?: unknown; countingKey?: unknown; entries?: unknown };
  if (typeof poll !== "string" || !isHash(root) || !Number.isSafeInteger(size) || !Array.isArray(entries) ||
      !(countingKey === null || countingKey === undefined || typeof countingKey === "string") ||
      !entries.every((e) => isRecord(e) && typeof e["receipt"] === "string" && typeof e["entry"] === "string")) {
    add("format", "fail", "Transcript format", "A field is missing or has the wrong type (poll, root, size, countingKey, entries of receipt and entry).");
    return done();
  }
  const replacedField = (transcript as { replaced?: unknown }).replaced;
  if (replacedField !== undefined && !(Array.isArray(replacedField) && replacedField.every((c) => typeof c === "string"))) {
    add("format", "fail", "Transcript format", "`replaced` must be a list of receipt codes.");
    return done();
  }
  add("format", "pass", "Transcript format", "formatVersion 1.");
  const approvalField = (transcript as { approval?: unknown }).approval;
  const approval: Approval | null = isRecord(approvalField) && typeof approvalField["rule"] === "string" && typeof approvalField["approvals"] === "number" && typeof approvalField["eligible"] === "number" && typeof approvalField["at"] === "string" && typeof approvalField["digest"] === "string"
    ? { rule: approvalField["rule"], approvals: approvalField["approvals"], eligible: approvalField["eligible"], at: approvalField["at"], digest: approvalField["digest"] }
    : null;
  const publishedSize = size as number;
  const rows = entries as Entry[];
  const base = { poll, size: publishedSize, root };

  // 2. Size
  add("size", rows.length === publishedSize ? "pass" : "fail", "Published size matches the entries", rows.length === publishedSize ? `${publishedSize} entries.` : `The transcript says ${publishedSize}, the list holds ${rows.length}.`);

  // 3. Entries: JSON, bound to this poll, no duplicates
  const parsed: Parsed[] = [];
  const problems: string[] = [];
  rows.forEach((row, i) => {
    const bytes = Buffer.from(row.entry, "utf8");
    let value: unknown;
    try { value = JSON.parse(row.entry); } catch { problems.push(`#${i} is not JSON`); return; }
    if (!isRecord(value) || (value["v"] !== 1 && value["v"] !== 2)) { problems.push(`#${i} has an unknown layout`); return; }
    if (value["poll"] !== poll) { problems.push(`#${i} belongs to poll ${JSON.stringify(value["poll"])}`); return; }
    const sealed = typeof value["sealed"] === "string" ? value["sealed"] : null;
    let answers: Record<string, string> | null = null;
    if (sealed === null) {
      if (value["v"] === 1 && typeof value["choice"] === "string") answers = { q1: value["choice"] };
      else if (value["v"] === 2 && isStringRecord(value["answers"])) answers = value["answers"];
      else { problems.push(`#${i} holds neither a sealed ballot nor an answer`); return; }
    }
    parsed.push({ raw: row.entry, leaf: leafHash(bytes), seq: value["seq"], sealed, answers });
  });
  const leafHexes = parsed.map((p) => toHex(p.leaf));
  if (new Set(leafHexes).size !== leafHexes.length) problems.push("two entries are identical");
  add("entries", problems.length === 0 ? "pass" : "fail", "Every entry is a well-formed ballot of this poll", problems.length === 0 ? `${parsed.length} entries, none repeated.` : list(problems) + ".");

  // 4. Receipt codes listed beside the entries
  const aligned = parsed.length === rows.length;
  const wrongCodes = aligned ? rows.flatMap((row, i) => (receiptCode(parsed[i]?.leaf ?? Buffer.alloc(32)) !== row.receipt ? [`#${i}`] : [])) : [];
  add("receipts", aligned && wrongCodes.length === 0 ? "pass" : "fail", "Each listed receipt code is the code of its entry", !aligned ? "Not checked: entries are not usable." : wrongCodes.length === 0 ? "All codes match their entries." : `Code does not match entry ${list(wrongCodes)}.`);

  // 5. Order: the published order is by leaf hash, so that it does not show the order of casting
  const sorted = leafHexes.every((h, i) => i === 0 || (leafHexes[i - 1] as string) < h);
  add("order", sorted ? "pass" : "fail", "Entries are in the canonical order (by leaf hash)", sorted ? "Sorted." : "Not sorted by leaf hash. The root may still match, but the order was chosen by someone.");

  // 6. Sequence numbers, when entries carry them: a gap would mean a removed ballot
  const seqs = parsed.map((p) => p.seq);
  if (seqs.length > 0 && seqs.every((s) => Number.isSafeInteger(s))) {
    const set = new Set(seqs as number[]);
    const complete = set.size === seqs.length && [...set].every((s) => s >= 0 && s < seqs.length);
    add("sequence", complete ? "pass" : "fail", "Sequence numbers run from 0 without a gap", complete ? `0 to ${seqs.length - 1}.` : "A number is repeated, out of range, or missing: a ballot may have been removed.");
  } else {
    add("sequence", "skip", "Sequence numbers run from 0 without a gap", "The entries carry no sequence number.");
  }

  // 7. Root
  const computed = merkleRoot(parsed.map((p) => p.leaf));
  const rootOk = problems.length === 0 && toHex(computed) === root;
  add("root", rootOk ? "pass" : "fail", "Merkle root recomputed from the entries", rootOk ? `${root}` : problems.length > 0 ? "Not computed: entries are not usable." : `Recomputed ${toHex(computed)}, published ${root}.`);

  // 8. Checkpoint
  const cp = checkpoint(poll, publishedSize, root);
  if (options.checkpoint !== undefined) {
    const given = options.checkpoint.trim();
    const wanted = given.includes("\n") ? toHex(sha256(Buffer.from(options.checkpoint, "utf8"))) : given.toLowerCase();
    const same = cp !== null && cp.digest === wanted;
    add("checkpoint", same ? "pass" : "fail", "Checkpoint equals the one you hold", same ? `Digest ${wanted}.` : `Published digest ${cp?.digest ?? "(none)"}, yours ${wanted}.`);
  } else {
    add("checkpoint", "skip", "Checkpoint equals the one you hold", "No --checkpoint given. A root published only by the server could differ for other readers.");
  }

  // 9. Receipt
  if (options.receipt !== undefined) {
    const code = normalizeReceiptCode(options.receipt);
    if (code === null) {
      add("inclusion", "fail", "Receipt is in the ledger", "The receipt code is not valid: expected XXXX-XXXX-XXXX.");
    } else {
      const leaves = parsed.map((p) => p.leaf);
      const hits = leaves.flatMap((leaf, i) => (receiptCode(leaf) === code ? [i] : []));
      const proven = hits.filter((i) => verifyInclusion(leaves[i] as Buffer, i, leaves.length, inclusionPath(leaves, i), Buffer.from(root, "hex")));
      add("inclusion", proven.length > 0 ? "pass" : "fail", "Receipt is in the ledger",
        hits.length === 0 ? `No entry has receipt ${code}.` :
        proven.length === 0 ? `Entry found for ${code}, but its inclusion proof does not reach the published root.` :
        `${code}: entry #${proven[0]} of ${leaves.length}, inclusion proof reaches the root${hits.length > 1 ? ` (${hits.length} entries share this code; the full hash settles it)` : ""}.`);
    }
  } else {
    add("inclusion", "skip", "Receipt is in the ledger", "No --receipt given.");
  }

  // 10. Open sealed ballots
  const ballots: (Record<string, string> | null)[] = parsed.map((p) => p.answers);
  const sealedCount = parsed.filter((p) => p.sealed !== null).length;
  let readable = problems.length === 0;
  if (sealedCount === 0) {
    add("open", "skip", "Sealed ballots open with the published counting key", "No ballot is sealed.");
  } else if (typeof countingKey !== "string" || countingKey === "") {
    readable = false;
    add("open", "skip", "Sealed ballots open with the published counting key", `${sealedCount} sealed ballots and no counting key published: they cannot be recounted.`);
  } else {
    const key = privateKeyFromCountingKey(countingKey);
    if (!key) {
      readable = false;
      add("open", "fail", "Sealed ballots open with the published counting key", "The published counting key is not a valid key.");
    } else {
      const failed: string[] = [];
      parsed.forEach((p, i) => {
        if (p.sealed === null) return;
        const plain = openSealed(key, p.sealed);
        let answers: Record<string, string> | null = null;
        if (plain !== null) {
          if (!plain.startsWith("{")) answers = { q1: plain };
          else { try { const v: unknown = JSON.parse(plain); if (isStringRecord(v)) answers = v; } catch { /* unreadable */ } }
        }
        ballots[i] = answers;
        if (answers === null) failed.push(`#${i}`);
      });
      if (failed.length > 0) readable = false;
      add("open", failed.length === 0 ? "pass" : "fail", "Sealed ballots open with the published counting key", failed.length === 0 ? `${sealedCount} of ${sealedCount} opened and authenticated.` : `${failed.length} of ${sealedCount} did not open (altered, or sealed to another key): ${list(failed)}.`);
    }
  }

  // 11. Replaced ballots: a later ballot of the same person stands in their place, so the count leaves them out
  const replacedCodes = new Set((replacedField as string[] | undefined ?? []).map((c) => normalizeReceiptCode(c) ?? c));
  const unknownReplaced = [...replacedCodes].filter((c) => !rows.some((r) => r.receipt === c));
  const replacedIndex = new Set(rows.flatMap((r, i) => (replacedCodes.has(r.receipt) ? [i] : [])));
  if (replacedField === undefined) {
    add("replaced", "skip", "Replaced ballots are listed in the ledger", "The transcript has no `replaced` list.");
  } else if (unknownReplaced.length > 0 || replacedCodes.size !== replacedField.length) {
    add("replaced", "fail", "Replaced ballots are listed in the ledger", unknownReplaced.length > 0 ? `Receipt ${list(unknownReplaced)} is listed as replaced and is not an entry.` : "A receipt is listed twice as replaced.");
  } else if (replacedIndex.size >= rows.length && rows.length > 0) {
    add("replaced", "fail", "Replaced ballots are listed in the ledger", "Every ballot is listed as replaced: nothing would count.");
  } else {
    add("replaced", "pass", "Replaced ballots are listed in the ledger", replacedIndex.size === 0 ? "None replaced." : `${replacedIndex.size} replaced ballots, left out of the recount.`);
  }
  const excluded = unknownReplaced.length === 0 ? replacedIndex.size : 0;

  // 12. Recount
  let tally: Tally | null = null;
  // Ballots that approve no option, by question: only an approval question has an empty answer.
  const blanks: Record<string, number> = {};
  let counted = 0;
  if (readable) {
    tally = {};
    ballots.forEach((answers, i) => {
      if (replacedIndex.has(i) && excluded > 0) return;
      counted++;
      for (const [question, answer] of Object.entries(answers ?? {})) {
        const own = (tally![question] ??= {});
        const approved = answer === "" ? [] : answer.split(",");
        if (approved.length === 0) blanks[question] = (blanks[question] ?? 0) + 1;
        for (const option of approved) own[option] = (own[option] ?? 0) + 1;
      }
    });
    const summary = Object.entries(tally).map(([q, counts]) => `${q}: ${Object.entries(counts).map(([o, n]) => `${o}=${n}`).join(" ")}${blanks[q] ? ` (none=${blanks[q]})` : ""}`).join("; ");
    add("recount", "pass", "Ballots recounted per question", `${ballots.length - excluded} ballots counted${excluded > 0 ? `, ${excluded} replaced ones excluded` : ""}. ${summary || "(none)"}.`);
  } else {
    add("recount", "skip", "Ballots recounted per question", "Not possible: some ballots are unreadable.");
  }

  // 13. Totals against the published results
  const given = options.results !== undefined ? options.results : (transcript as { results?: unknown }).results;
  const results = isRecord(given) ? given : null;
  const published = publishedTotals(results);
  if (!tally) {
    add("totals", "skip", "Recount equals the published results", "No recount to compare.");
  } else if (!published) {
    add("totals", "skip", "Recount equals the published results", results === null ? "No published results in the transcript, and none given (--results)." : "The results file holds no totals (not shown to this viewer, or not counted yet).");
  } else {
    const diffs: string[] = [];
    // An approval question also publishes the ballots that approve no option, and the results the ballots counted: both are checked when given.
    for (const [question, theirs] of Object.entries(publishedBlanks(results))) {
      const mine = blanks[question] ?? 0;
      if (mine !== theirs) diffs.push(`${question}/(no option): recount ${mine}, published ${theirs}`);
    }
    const publishedBallots = results?.["ballots"];
    if (typeof publishedBallots === "number" && publishedBallots !== counted) diffs.push(`ballots: recount ${counted}, published ${publishedBallots}`);
    for (const question of new Set([...Object.keys(published), ...Object.keys(tally)])) {
      const mine = tally[question] ?? {};
      const theirs = published[question];
      if (!theirs) { diffs.push(`${question}: not in the published results`); continue; }
      for (const option of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
        const a = mine[option] ?? 0;
        const b = theirs[option] ?? 0;
        if (a !== b) diffs.push(`${question}/${option}: recount ${a}, published ${b}`);
      }
    }
    const turnout = results?.["turnout"];
    const hint = diffs.length > 0 && replacedField === undefined && typeof turnout === "number" && turnout < rows.length
      ? ` The ledger holds ${rows.length} ballots for a turnout of ${turnout}: if the poll lets members change their vote, the transcript does not say which ballots were replaced.`
      : "";
    add("totals", diffs.length === 0 ? "pass" : "fail", "Recount equals the published results", diffs.length === 0 ? "Every option of every question has the published total." : `${list(diffs, 8)}.${hint}`);
  }

  return done({ ...base, checkpoint: cp, tally, approval, replaced: excluded });
}

/** Ballots that approve no option, by question, from the results endpoint. Only approval questions carry the field. */
export function publishedBlanks(results: Record<string, unknown> | null): Record<string, number> {
  const out: Record<string, number> = {};
  const questions = results?.["questions"];
  if (Array.isArray(questions)) {
    for (const q of questions) if (isRecord(q) && typeof q["id"] === "string" && Number.isSafeInteger(q["blank"])) out[q["id"]] = q["blank"] as number;
  }
  return out;
}

/** Totals by question from the results endpoint: `questions` when present, else `counts` as question q1. Null when withheld. */
export function publishedTotals(results: Record<string, unknown> | null): Tally | null {
  if (!results) return null;
  const toCounts = (v: unknown): Record<string, number> | null =>
    isRecord(v) && Object.values(v).every((n) => Number.isSafeInteger(n)) ? (v as Record<string, number>) : null;
  const questions = results["questions"];
  if (Array.isArray(questions)) {
    const out: Tally = {};
    for (const q of questions) {
      const counts = isRecord(q) ? toCounts(q["counts"]) : null;
      if (!isRecord(q) || typeof q["id"] !== "string" || !counts) return null;
      out[q["id"]] = counts;
    }
    return out;
  }
  const counts = toCounts(results["counts"]);
  return counts ? { q1: counts } : null;
}
