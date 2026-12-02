// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { NO_RULES } from "#lib/close-rules.js";
import { NO_TRANSLATIONS } from "#lib/poll-i18n.js";
import { Service, type PollInput, type Session } from "#lib/server/service.js";

const held = vi.hoisted(() => ({ service: null as unknown }));
vi.mock("#lib/server/runtime.js", () => ({ isTestEdition: () => true, service: () => held.service }));

const { actions } = await import("./+page.server");

type Outcome = { status?: number; data?: { error?: string; question?: string; receipt?: string }; receipt?: string; error?: string; question?: string };

let svc: Service;
let session: Session;

const opts = (...labels: string[]) => labels.map((label) => ({ label, icon: null, color: null }));
const input = (over: Partial<PollInput>): PollInput => ({
  title: "Meeting", question: "Which days?", description: "", kind: "multiple", options: opts("Monday", "Tuesday", "Wednesday"), timing: "live", audience: "voters", theme: "ballot-paper",
  opensAt: null, closesAt: "2027-01-01T00:00:00.000Z", rules: NO_RULES, allowChange: false, autoReminder: "none", reminderPermission: false, publishCount: false, keyThreshold: 1,
  lockCancel: false, paged: true, lateRoll: true, encrypted: false, markFill: false, anonymity: "secret", translations: NO_TRANSLATIONS, ...over,
});

function open(over: Partial<PollInput> = {}) {
  const made = svc.createPoll(session, input(over));
  if (!made.ok) throw new Error(made.error);
  svc.addToRoll(session, made.value.id, "a@example.com\nb@example.com\nc@example.com\nd@example.com");
  svc.openPoll(session, made.value.id);
  return { id: made.value.id, tokens: [...svc.voterTokens(session, made.value.id).values()] };
}

async function submit(token: string, entries: [string, string][]): Promise<Outcome> {
  const body = new FormData();
  for (const [k, v] of entries) body.append(k, v);
  const request = new Request(`http://localhost/v/${token}`, { method: "POST", body });
  const run = actions.default as unknown as (event: { request: Request; params: { token: string }; locals: { locale: string }; url: URL }) => Promise<Outcome>;
  return run({ request, params: { token }, locals: { locale: "en" }, url: new URL(`http://localhost/v/${token}`) });
}
const data = (o: Outcome) => o.data ?? o;
const counts = (id: string) => svc.resultsFor(id, "administrator")?.questions;

beforeEach(() => {
  svc = new Service(new DatabaseSync(":memory:"), { secret: new Uint8Array(32).fill(7), now: () => new Date("2026-12-01T15:00:00Z") });
  held.service = svc;
  const created = svc.createSpace({ name: "Org", locale: "en" });
  if (!created.ok) throw new Error(created.error);
  session = svc.session(svc.signIn(created.value.key) ?? "") as Session;
});

describe("the ballot form of an approval question", () => {
  it("takes every ticked option as one answer", async () => {
    const { id, tokens } = open();
    const o = await submit(tokens[0] ?? "", [["a_q1", "o3"], ["a_q1", "o1"]]);
    expect(data(o).receipt).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){2}$/);
    expect(counts(id)).toEqual([{ id: "q1", counts: { o1: 1, o2: 0, o3: 1 }, blank: 0 }]);
  });

  it("takes None of these as an answer, and counts it as a ballot that approves nothing", async () => {
    const { id, tokens } = open();
    expect(data(await submit(tokens[0] ?? "", [["n_q1", "1"]])).receipt).toBeDefined();
    expect(counts(id)).toEqual([{ id: "q1", counts: { o1: 0, o2: 0, o3: 0 }, blank: 1 }]);
    expect(svc.resultsFor(id, "administrator")?.ballots).toBe(1);
  });

  it("refuses a form where nothing is ticked, so that approving nothing is always on purpose", async () => {
    const { id, tokens } = open();
    for (const entries of [[], [["who_name", ""]], [["n_q1", "0"]]] as [string, string][][]) {
      const o = await submit(tokens[0] ?? "", entries);
      expect(o.status).toBe(400);
      expect(data(o).error).toBe("approval_unanswered");
    }
    expect(svc.resultsFor(id, "administrator")?.turnout).toBe(0);
  });

  it("refuses None of these together with an option", async () => {
    const { id, tokens } = open();
    const o = await submit(tokens[0] ?? "", [["a_q1", "o1"], ["n_q1", "1"]]);
    expect(o.status).toBe(400);
    expect(data(o)).toMatchObject({ error: "approval_none_conflict", question: "q1" });
    expect(svc.resultsFor(id, "administrator")?.turnout).toBe(0);
  });

  it("refuses an option that does not exist or is sent twice", async () => {
    const { tokens } = open();
    expect(data(await submit(tokens[0] ?? "", [["a_q1", "o1"], ["a_q1", "o9"]])).error).toBe("unknown_option");
    expect(data(await submit(tokens[0] ?? "", [["a_q1", "o1"], ["a_q1", "o1"]])).error).toBe("duplicate_option");
  });

  it("leaves the rule for a question with one answer as it was: exactly one value", async () => {
    const { id, tokens } = open({ kind: "choice" });
    const o = await submit(tokens[0] ?? "", [["a_q1", "o1"], ["a_q1", "o2"]]);
    expect(o.status).toBe(400);
    expect(data(o)).toMatchObject({ error: "invalid_type", question: "q1" });
    // None of these is not a field of such a question, and is ignored there.
    expect(data(await submit(tokens[0] ?? "", [["n_q1", "1"]])).error).toBe("required");
    expect(data(await submit(tokens[0] ?? "", [["a_q1", "o2"], ["n_q1", "1"]])).receipt).toBeDefined();
    expect(counts(id)).toEqual([{ id: "q1", counts: { o1: 0, o2: 1, o3: 0 } }]);
  });

  it("reads an approval question after others, and names the question that was left out", async () => {
    const { id, tokens } = open({ kind: "yes-no", options: [], extraQuestions: [{ type: "multiple", prompt: "Which rooms?", options: opts("Hall", "Garden") }, { type: "single", prompt: "Who?", options: opts("Ana", "Ben") }] });
    const missing = await submit(tokens[0] ?? "", [["a_q1", "for"], ["a_q3", "o1"]]);
    expect(missing.status).toBe(400);
    expect(data(missing)).toMatchObject({ error: "approval_unanswered", question: "q2" });
    expect(data(await submit(tokens[0] ?? "", [["a_q1", "for"], ["a_q2", "o2"], ["a_q2", "o1"], ["a_q3", "o2"]])).receipt).toBeDefined();
    expect(counts(id)).toEqual([
      { id: "q1", counts: { for: 1, against: 0, abstain: 0 } },
      { id: "q2", counts: { o1: 1, o2: 1 }, blank: 0 },
      { id: "q3", counts: { o1: 0, o2: 1 } },
    ]);
  });
});
