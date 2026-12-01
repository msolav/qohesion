import { error, json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { isTestEdition, service } from "#lib/server/runtime.js";
import { viewerFor } from "#lib/server/web.js";

/**
 * The ledger of a poll that publishes its count, for someone who recounts: every entry with its receipt code, the root, and
 * the counting key of a sealed poll, the receipts of replaced ballots, the results as this viewer may read them, and how the poll was approved (rule, count, date and the full digest of what was approved). `formatVersion` names the layout of this file, so a verifier can refuse one it does not know. It answers only to those who may see the totals, and only after the count.
 */
export const GET: RequestHandler = ({ params, url, locals }) => {
  if (!isTestEdition()) error(404, "Not found");
  const poll = service().getPoll(params.pollId);
  if (!poll) error(404, "Not found");
  const viewer = viewerFor(locals, poll, url.searchParams.get("t"));
  const publication = service().publication(poll.id, viewer);
  const entries = service().ledgerEntries(poll.id, viewer);
  if (!publication || !entries) error(404, "Not found");
  const a = poll.approval;
  // Receipts of the ballots that a later ballot of the same person replaced: the count leaves them out, and nothing ties them to a person.
  const replaced = publication.ballots.filter((b) => b.replaced).map((b) => b.receipt).sort();
  return json({ formatVersion: 1, poll: poll.id, approval: a ? { rule: a.rule, approvals: a.approvals, eligible: a.eligible, at: a.at, digest: a.digest } : null, root: publication.root, size: entries.length, countingKey: publication.countingKey, replaced, results: service().resultsFor(poll.id, viewer), entries }, { headers: { "cache-control": "no-store", "content-disposition": `attachment; filename="ledger-${poll.id}.json"` } });
};
