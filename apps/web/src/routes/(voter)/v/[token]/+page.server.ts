import { error, fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { accessTo } from "#lib/results-rules.js";
import { localize } from "#lib/poll-i18n.js";
import { isTestEdition, service } from "#lib/server/runtime.js";
import { mailConfigured, sendReceipt } from "#lib/server/mail.js";

export const load: PageServerLoad = ({ params, locals, url }) => {
  if (!isTestEdition()) error(404, "Not found");
  const link = service().byToken(params.token);
  if (!link) return { state: "unknown" as const, organization: null };
  const { poll, status } = link;
  const space = service().getSpace(poll.spaceId);
  // The poll as the member reads it: in their language when it is offered, else in the default one.
  const text = localize(poll, locals.locale);
  const base = {
    organization: poll.organization,
    poll: { id: poll.id, title: text.title, question: text.question, description: text.description, options: text.options, questions: text.questions, timing: poll.timing, audience: poll.audience, closesAt: poll.closesAt, rollCount: poll.rollCount, rollCode: poll.rollCode, encrypted: poll.encrypted, markFill: poll.markFill, anonymity: poll.anonymity, allowChange: poll.allowChange, lateRoll: poll.lateRoll, enrollment: { ...poll.enrollment, code: poll.enrollment.code === "" ? "" : "set" }, publishCount: poll.publishCount, lockCancel: poll.lockCancel, holdResults: poll.holdResults, hideCount: poll.hideCount, disclosure: poll.disclosure, collect: poll.collect, referenceLabel: poll.referenceLabel, emailReceipt: poll.emailReceipt && mailConfigured(), showVoted: poll.showVoted, receiptListed: poll.publishCount, approval: poll.approval, paged: poll.paged && url.searchParams.get("view") !== "all", rules: poll.rules, cancelled: poll.cancelled, closedAt: poll.closedAt, timeZone: space?.timeZone ?? "America/Toronto", opensAt: poll.opensAt },
    canSeeResults: accessTo(poll, "voter").totals || poll.status === "closed",
  };
  if (poll.status === "cancelled") return { state: "cancelled" as const, ...base };
  if (poll.status === "draft" || poll.status === "scheduled") return { state: "not_open" as const, ...base };
  if (poll.status === "closed") return { state: "closed" as const, ...base };
  // Where a vote can be changed, a member who has voted sees the ballot again, with a reminder.
  if (status === "voted" && poll.allowChange) return { state: "ballot" as const, alreadyVoted: true, ...base };
  return { state: status === "voted" ? ("voted" as const) : ("ballot" as const), alreadyVoted: false, ...base };
};

export const actions: Actions = {
  // One action, since a page loaded before the receipt form existed posts to it too: a field named intent tells the two apart.
  default: async ({ request, params, locals, url }) => {
    if (!isTestEdition()) error(404, "Not found");
    const data = await request.formData().catch(() => undefined);
    if (data?.get("intent") === "receipt") return receiptMail(params.token, String(data.get("receipt") ?? ""), locals.locale, url.origin);
    // One value for each question, in a field named a_<question id>. Several values for one question are refused for it, except
    // for an approval question, where each value is an option ticked. "None of these" is the field n_<question id>: approving no
    // option is an answer, and it is not sent together with an option.
    const types = new Map(service().byToken(params.token)?.poll.questions.map((q) => [q.id, q.type]) ?? []);
    const answers: Record<string, string | string[]> = {};
    for (const key of new Set(data ? [...data.keys()] : [])) {
      if (!key.startsWith("a_")) continue;
      const values = data?.getAll(key) ?? [];
      const id = key.slice(2);
      if (types.get(id) === "multiple") {
        if (values.some((v) => typeof v !== "string")) return fail(400, { error: "invalid_type", question: id });
        answers[id] = (values as string[]).filter((v) => v !== "");
        continue;
      }
      if (values.length !== 1 || typeof values[0] !== "string") return fail(400, { error: "invalid_type", question: id });
      answers[id] = values[0];
    }
    for (const key of new Set(data ? [...data.keys()] : [])) {
      const id = key.slice(2);
      if (!key.startsWith("n_") || types.get(id) !== "multiple" || data?.get(key) !== "1") continue;
      if ((answers[id]?.length ?? 0) > 0) return fail(400, { error: "approval_none_conflict", question: id });
      answers[id] = [];
    }
    // A page loaded before the questions had their own fields posts `choice`, which is the answer of a poll of one question.
    const legacy = data?.get("choice");
    const who = { name: String(data?.get("who_name") ?? ""), reference: String(data?.get("who_reference") ?? "") };
    const result = service().castBallot(params.token, Object.keys(answers).length > 0 ? answers : typeof legacy === "string" && legacy !== "" ? legacy : {}, who);
    if (!result.ok) return fail(400, { error: result.error, ...(result.question === undefined ? {} : { question: result.question }) });
    return { receipt: result.value.receipt };
  },
};

/** The receipt of a recorded ballot, sent to the address of the link when the poll allows it. */
async function receiptMail(token: string, code: string, locale: "fr" | "en", origin: string) {
  if (!mailConfigured()) return fail(400, { receiptMail: "receipt_unavailable", receipt: code });
  const target = service().receiptMailTarget(token, code);
  if (!target.ok) return fail(400, { receiptMail: target.error, receipt: code });
  const { poll } = target.value;
  const sent = await sendReceipt(
    { locale, organization: poll.organization, poll: localize(poll, locale).title, code: target.value.code, checkLink: `${origin}/r/${poll.id}`, linksVoterToBallot: poll.anonymity === "secret" && target.value.publishesBallots },
    target.value.address,
  );
  if (!sent.ok) service().refundReceiptMail(token);
  return sent.ok ? { receiptMail: "sent", receipt: target.value.code } : fail(502, { receiptMail: "receipt_failed", receipt: target.value.code });
}
