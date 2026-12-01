// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { resultsUrlFor, run, type Io } from "../src/cli.js";
import { buildFixture, clone } from "./fixtures.js";

function io(routes: Record<string, unknown> = {}): { io: Io; out: string[]; err: string[]; requested: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const requested: string[] = [];
  return {
    out, err, requested,
    io: {
      out: (t) => out.push(t),
      err: (t) => err.push(t),
      fetch: (async (url: string) => {
        requested.push(String(url));
        return url in routes ? new Response(JSON.stringify(routes[url]), { status: 200 }) : new Response("no", { status: 404 });
      }) as unknown as typeof fetch,
    },
  };
}

async function write(name: string, value: unknown): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "qohesion-verify-"));
  const file = join(dir, name);
  await writeFile(file, JSON.stringify(value));
  return file;
}

describe("command line", () => {
  it("exits 0 and prints PASS for a valid transcript file", async () => {
    const { ledger, results } = buildFixture(["yes", "no", "yes"]);
    const t = io();
    const code = await run([await write("ledger.json", ledger), "--results", await write("results.json", results), "--receipt", ledger.entries[1]!.receipt], t.io);
    const text = t.out.join("");
    expect(code).toBe(0);
    expect(text).toContain("[PASS] Merkle root recomputed from the entries");
    expect(text).toContain("[PASS] Receipt is in the ledger");
    expect(text).toContain("[PASS] Recount equals the published results");
    expect(text).toContain("Result: PASS");
    expect(t.requested).toEqual([]);
  });

  it("uses embedded results, excludes replaced ballots and prints the approval", async () => {
    const { ledger } = buildFixture(["yes", "no", "yes", "yes"], { replaced: [3] });
    const t = io();
    const code = await run([await write("ledger.json", ledger)], t.io);
    const text = t.out.join("");
    expect(code).toBe(0);
    expect(text).toContain("[PASS] Recount equals the published results");
    expect(text).toContain("1 replaced ones excluded");
    expect(text).toContain("rule majority, 2 of 3, 2026-11-27T15:00:00.000Z");
    expect(text).toContain(`digest ${"a".repeat(64)}`);
  });

  it("exits 1 and prints FAIL for a tampered transcript", async () => {
    const { ledger, results } = buildFixture(["yes", "no", "yes"]);
    const bad = clone(ledger);
    bad.root = "f".repeat(64);
    const t = io();
    const code = await run([await write("ledger.json", bad), "--results", await write("results.json", results)], t.io);
    expect(code).toBe(1);
    expect(t.out.join("")).toContain("[FAIL] Merkle root recomputed from the entries");
    expect(t.out.join("")).toContain("Result: FAIL");
  });

  it("fetches a URL and the results beside it, and nothing else", async () => {
    const { ledger: full, results } = buildFixture(["yes", "no", "yes"]);
    const ledger = { ...full, results: null };
    const base = "https://vote.example.org";
    const t = io({ [`${base}/api/ledger/poll-123?t=abc`]: ledger, [`${base}/api/results/poll-123?t=abc`]: results });
    const code = await run([`${base}/api/ledger/poll-123?t=abc`], t.io);
    expect(code).toBe(0);
    expect(t.requested).toEqual([`${base}/api/ledger/poll-123?t=abc`, `${base}/api/results/poll-123?t=abc`]);
    expect(t.out.join("")).toContain("[PASS] Recount equals the published results");
  });

  it("skips the totals when the results cannot be fetched, and --strict then fails", async () => {
    const ledger = { ...buildFixture(["yes", "no"]).ledger, results: null };
    const url = "https://vote.example.org/api/ledger/p";
    const a = io({ [url]: ledger });
    expect(await run([url], a.io)).toBe(0);
    expect(a.out.join("")).toContain("[SKIP] Recount equals the published results");
    const b = io({ [url]: ledger });
    expect(await run([url, "--strict"], b.io)).toBe(1);
  });

  it("exits 1 when the input cannot be read, 2 on wrong usage, 0 for help", async () => {
    const a = io();
    expect(await run(["/nonexistent/ledger.json"], a.io)).toBe(1);
    expect(a.err.join("")).toContain("Could not read the transcript");
    const b = io();
    expect(await run(["https://vote.example.org/api/ledger/p"], b.io)).toBe(1);
    const c = io();
    expect(await run([], c.io)).toBe(2);
    expect(await run(["x", "--nope"], io().io)).toBe(2);
    expect(await run(["x", "--receipt"], io().io)).toBe(2);
    const d = io();
    expect(await run(["--help"], d.io)).toBe(0);
    expect(d.out.join("")).toContain("Usage: qohesion-verify");
  });

  it("derives the results address only for the application's ledger path", () => {
    expect(resultsUrlFor("https://h.example/api/ledger/abc?t=1")).toBe("https://h.example/api/results/abc?t=1");
    expect(resultsUrlFor("https://h.example/files/ledger.json")).toBeNull();
  });
});
