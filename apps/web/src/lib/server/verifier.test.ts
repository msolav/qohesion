// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * The standalone verifier reads what the service publishes: an approval poll goes through the real service, is exported the way
 * the ledger address exports it, and is recounted by the verifier's own code.
 */
import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { NO_RULES } from "../close-rules.js";
import { NO_TRANSLATIONS } from "../poll-i18n.js";
import { verifyTranscript } from "../../../../../packages/verifier/src/verify.js";
import { Service, type PollInput, type Session } from "./service.js";

const opts = (...labels: string[]) => labels.map((label) => ({ label, icon: null, color: null }));
const input = (over: Partial<PollInput>): PollInput => ({
  title: "Meeting", question: "Which days?", description: "", kind: "multiple", options: opts("Monday", "Tuesday", "Wednesday", "Thursday"), timing: "close", audience: "voters", theme: "ballot-paper",
  opensAt: null, closesAt: "2027-01-01T00:00:00.000Z", rules: NO_RULES, allowChange: false, autoReminder: "none", reminderPermission: false, publishCount: true, keyThreshold: 1,
  lockCancel: false, paged: true, lateRoll: true, encrypted: true, markFill: false, anonymity: "secret", translations: NO_TRANSLATIONS, ...over,
});

function run(over: Partial<PollInput>, ballots: (Record<string, string | string[]>)[], replace = false) {
  const svc = new Service(new DatabaseSync(":memory:"), { secret: new Uint8Array(32).fill(7), now: () => new Date("2026-12-01T15:00:00Z") });
  const created = svc.createSpace({ name: "Org", locale: "en" });
  if (!created.ok) throw new Error(created.error);
  const session = svc.session(svc.signIn(created.value.key) ?? "") as Session;
  const made = svc.createPoll(session, input(over));
  if (!made.ok) throw new Error(made.error);
  const id = made.value.id;
  svc.addToRoll(session, id, ballots.map((_, i) => `v${i}@example.com`).join("\n"));
  const opened = svc.openPoll(session, id);
  if (!opened.ok) throw new Error(opened.error);
  const tokens = [...svc.voterTokens(session, id).values()];
  ballots.forEach((b, i) => {
    const cast = svc.castBallot(tokens[i] ?? "", b);
    if (!cast.ok) throw new Error(cast.error);
  });
  if (replace) {
    const again = svc.castBallot(tokens[0] ?? "", { q1: ["o4"] });
    if (!again.ok) throw new Error(again.error);
  }
  const closed = svc.closePoll(session, id, opened.value.countingKey ?? undefined);
  if (!closed.ok) throw new Error(closed.error);
  const publication = svc.publication(id, "administrator");
  const entries = svc.ledgerEntries(id, "administrator");
  if (!publication || !entries) throw new Error("nothing published");
  return {
    formatVersion: 1, poll: id, approval: null, root: publication.root, size: entries.length, countingKey: publication.countingKey,
    replaced: publication.ballots.filter((b) => b.replaced).map((b) => b.receipt).sort(), results: svc.resultsFor(id, "administrator"), entries,
  };
}

describe("the verifier reads an approval poll as the service publishes it", () => {
  const ballots = [{ q1: ["o1", "o2"] }, { q1: ["o2"] }, { q1: [] }, { q1: ["o4", "o1", "o3", "o2"] }];

  for (const encrypted of [true, false]) {
    it(`recounts every option, the ballots that approve none and the ballots counted (${encrypted ? "sealed" : "readable"})`, () => {
      const ledger = run({ encrypted }, ballots);
      const report = verifyTranscript(ledger);
      expect(report.checks.filter((c) => c.status === "fail")).toEqual([]);
      expect(report.tally).toEqual({ q1: { o1: 2, o2: 3, o3: 1, o4: 1 } });
      expect(report.checks.find((c) => c.id === "totals")?.status).toBe("pass");
      expect(ledger.results).toMatchObject({ ballots: 4, questions: [{ id: "q1", counts: { o1: 2, o2: 3, o3: 1, o4: 1 }, blank: 1 }] });
      expect(report.checks.find((c) => c.id === "sequence")?.status).toBe("skip");
    });
  }

  it("recounts a poll whose ballots need a larger block", () => {
    const twelve = opts(...Array.from({ length: 12 }, (_, i) => `Option ${i + 1}`));
    const extraQuestions = Array.from({ length: 7 }, (_, i) => ({ type: "multiple" as const, prompt: `More ${i + 2}?`, options: twelve }));
    const all = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`q${i + 1}`, Array.from({ length: 12 }, (_, j) => `o${j + 1}`)]));
    const none = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`q${i + 1}`, [] as string[]]));
    const ledger = run({ options: twelve, extraQuestions }, [all, none, all]);
    const report = verifyTranscript(ledger);
    expect(report.checks.filter((c) => c.status === "fail")).toEqual([]);
    expect(report.tally?.["q8"]?.["o12"]).toBe(2);
  });

  it("leaves out the ballot a later one replaced", () => {
    const ledger = run({ allowChange: true }, ballots, true);
    expect(ledger.replaced).toHaveLength(1);
    const report = verifyTranscript(ledger);
    expect(report.checks.filter((c) => c.status === "fail")).toEqual([]);
    expect(report.tally).toEqual({ q1: { o1: 1, o2: 2, o3: 1, o4: 2 } });
    expect(report.replaced).toBe(1);
  });
});
