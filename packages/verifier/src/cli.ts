#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

import { realpathSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { verifyTranscript, type Report } from "./verify.js";

export const USAGE = `Usage: qohesion-verify <transcript.json | URL> [options]

Re-checks a published Qohesion ledger: Merkle root and size, receipt codes, a receipt's
inclusion, sealed ballots (when the counting key is published) and the recount.

Options:
  --receipt CODE      Check that this receipt code (XXXX-XXXX-XXXX) is in the ledger.
  --results SRC       Published results (file or URL) to compare the recount with. Used
                      before the results embedded in the transcript. For a URL
                      like https://host/api/ledger/ID the results are read from
                      https://host/api/results/ID (same host) when the transcript has none.
  --checkpoint VALUE  Checkpoint digest (hex) or text you hold from another source.
  --strict            A skipped check counts as a failure.
  --json              Print the report as JSON.
  -h, --help          Show this text.

Exit code: 0 all checks passed, 1 a check failed or the input could not be read, 2 wrong usage.
`;

export interface Io {
  readonly out: (text: string) => void;
  readonly err: (text: string) => void;
  readonly fetch: typeof fetch;
}

const defaultIo: Io = { out: (t) => process.stdout.write(t), err: (t) => process.stderr.write(t), fetch: (...a) => fetch(...a) };

interface Args {
  source: string;
  receipt?: string;
  results?: string;
  checkpoint?: string;
  strict: boolean;
  json: boolean;
}

function parseArgs(argv: readonly string[]): Args | "help" | string {
  const out: Args = { source: "", strict: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string;
    const value = (): string | undefined => argv[++i];
    if (a === "-h" || a === "--help") return "help";
    else if (a === "--strict") out.strict = true;
    else if (a === "--json") out.json = true;
    else if (a === "--receipt" || a === "--results" || a === "--checkpoint") {
      const v = value();
      if (v === undefined) return `${a} needs a value.`;
      out[a.slice(2) as "receipt" | "results" | "checkpoint"] = v;
    } else if (a.startsWith("--receipt=") || a.startsWith("--results=") || a.startsWith("--checkpoint=")) {
      const eq = a.indexOf("=");
      out[a.slice(2, eq) as "receipt" | "results" | "checkpoint"] = a.slice(eq + 1);
    } else if (a.startsWith("-")) return `Unknown option ${a}.`;
    else if (out.source === "") out.source = a;
    else return "Only one transcript can be given.";
  }
  return out.source === "" ? "Give a transcript file or URL." : out;
}

const isUrl = (s: string): boolean => /^https?:\/\//i.test(s);

async function load(source: string, io: Io): Promise<unknown> {
  let text: string;
  if (isUrl(source)) {
    const response = await io.fetch(source, { headers: { accept: "application/json" } });
    if (!response.ok) throw new Error(`${source} answered ${response.status}.`);
    text = await response.text();
  } else {
    text = await readFile(source, "utf8");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${source} is not JSON.`);
  }
}

/** The results address next to a ledger address of the application: /api/ledger/ID to /api/results/ID. */
export function resultsUrlFor(ledgerUrl: string): string | null {
  try {
    const url = new URL(ledgerUrl);
    if (!/\/api\/ledger\/[^/]+$/.test(url.pathname)) return null;
    url.pathname = url.pathname.replace(/\/api\/ledger\/([^/]+)$/, "/api/results/$1");
    return url.toString();
  } catch {
    return null;
  }
}

const LABEL = { pass: "PASS", fail: "FAIL", skip: "SKIP" } as const;

export function format(report: Report, source: string): string {
  const lines = [`Qohesion verifier`, `Transcript: ${source}`];
  if (report.poll !== null) lines.push(`Poll: ${report.poll}, ${report.size} ballots`);
  lines.push("");
  for (const c of report.checks) lines.push(`[${LABEL[c.status]}] ${c.title}`, `       ${c.detail}`);
  const n = (s: string) => report.checks.filter((c) => c.status === s).length;
  lines.push("");
  if (report.approval) {
    const a = report.approval;
    lines.push("Approval of the poll (informational):", `  rule ${a.rule}, ${a.approvals} of ${a.eligible}, ${a.at}`, `  digest ${a.digest}`, "");
  }
  if (report.checkpoint) lines.push("Checkpoint (compare with a copy you hold, or timestamp it):", ...report.checkpoint.text.trimEnd().split("\n").map((l) => `  ${l}`), `  digest ${report.checkpoint.digest}`, "");
  lines.push(`Result: ${report.ok ? "PASS" : "FAIL"} (${n("pass")} passed, ${n("fail")} failed, ${n("skip")} skipped)`);
  if (report.ok) lines.push("A pass shows the list is consistent with its root and the count follows from it. It does not show that other people were shown the same list: compare checkpoints.");
  return lines.join("\n") + "\n";
}

export async function run(argv: readonly string[], io: Io = defaultIo): Promise<number> {
  const args = parseArgs(argv);
  if (args === "help") { io.out(USAGE); return 0; }
  if (typeof args === "string") { io.err(`${args}\n\n${USAGE}`); return 2; }
  try {
    const transcript = await load(args.source, io);
    let results: unknown;
    if (args.results !== undefined) {
      results = await load(args.results, io);
    } else if (isRecord(transcript) && isRecord(transcript["results"])) {
      results = transcript["results"]; // the transcript carries its results
    } else {
      const derived = isUrl(args.source) ? resultsUrlFor(args.source) : null;
      if (derived) {
        try { results = await load(derived, io); } catch { /* the check reports that no results were given */ }
      }
    }
    const report = verifyTranscript(transcript, { receipt: args.receipt, results, checkpoint: args.checkpoint, strict: args.strict });
    io.out(args.json ? JSON.stringify(report, null, 2) + "\n" : format(report, args.source));
    return report.ok ? 0 : 1;
  } catch (e) {
    io.err(`Could not read the transcript: ${e instanceof Error ? e.message : String(e)}\n`);
    return 1;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

// Run when started as a program, not when imported by the tests.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  run(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
