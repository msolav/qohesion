import { error, fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { consoleMessages } from "#lib/i18n/console.js";
import { createLimiter } from "#lib/limiter.js";
import { localize } from "#lib/poll-i18n.js";
import { isTestEdition, service } from "#lib/server/runtime.js";
import { mailConfigured, sendInvitations } from "#lib/server/mail.js";
import { refusedDomains } from "#lib/server/domain-mail.js";

/** Joining sends an email, so it is limited three ways: by visitor, by address (nobody's inbox is filled), and by poll (the daily budget of messages is shared). */
const byVisitor = createLimiter({ max: 10, windowMs: 10 * 60_000 });
const byAddress = createLimiter({ max: 3, windowMs: 60 * 60_000 });
const byPoll = createLimiter({ max: 100, windowMs: 60 * 60_000 });

export const load: PageServerLoad = ({ params, locals }) => {
  if (!isTestEdition()) error(404, "Not found");
  const poll = service().getPoll(params.pollId);
  if (!poll || poll.status === "draft" || !poll.enrollment.open) error(404, "Not found");
  const text = localize(poll, locals.locale);
  return {
    organization: poll.organization,
    poll: { id: poll.id, title: text.title, status: poll.status, asksCode: poll.enrollment.code !== "", domains: poll.enrollment.domains },
  };
};

export const actions: Actions = {
  default: async ({ request, params, locals, url, getClientAddress }) => {
    if (!isTestEdition()) error(404, "Not found");
    const data = await request.formData().catch(() => undefined);
    const address = typeof data?.get("address") === "string" ? String(data?.get("address")).trim() : "";
    const code = typeof data?.get("code") === "string" ? String(data?.get("code")) : "";
    if (!byVisitor.hit(getClientAddress()) || !byAddress.hit(`${params.pollId}\n${address.toLowerCase()}`) || !byPoll.hit(params.pollId)) return fail(429, { error: "enroll_too_many", address });
    if (!mailConfigured()) return fail(503, { error: "enroll_mail_failed", address });
    // A domain that accepts no email is the same as an address that is not valid.
    if ((await refusedDomains([address])).size > 0) return fail(400, { error: "enroll_address_invalid", address });
    const joined = service().enroll(params.pollId, address, code);
    if (!joined.ok) return fail(400, { error: joined.error, address });
    const { poll, token, id } = joined.value;
    // Held before sending, like the console does: an address already written to today gets no second message, and the entry shows as invited.
    const held = service().reserveInvites(params.pollId, [id]);
    if (held.length === 0) return { sent: joined.value.address };
    const space = service().getSpace(poll.spaceId);
    const m = consoleMessages[locals.locale];
    const report = await sendInvitations(
      [{ id: 0, address: joined.value.address, link: `${url.origin}/v/${token}` }],
      {
        locale: locals.locale,
        organization: poll.organization,
        poll: localize(poll, locals.locale).title,
        closesAt: poll.closesAt,
        timeZone: space?.timeZone ?? "America/Toronto",
        ballotStatement: poll.encrypted ? m.seal.ballotSealed : m.seal.ballotPlain,
        resultsStatement: m.resultsStatement[poll.timing][poll.audience],
      },
    );
    if (report.failed > 0) {
      service().releaseInvites(params.pollId, held);
      return fail(502, { error: "enroll_mail_failed", address });
    }
    service().recordSent(params.pollId, "join page", "links_sent", 1);
    return { sent: joined.value.address };
  },
};
