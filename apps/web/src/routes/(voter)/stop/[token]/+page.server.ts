import { error } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { createLimiter } from "#lib/limiter.js";
import { isTestEdition, service } from "#lib/server/runtime.js";

const byVisitor = createLimiter({ max: 20, windowMs: 10 * 60_000 });

/**
 * Stops every message of the service to the address behind a personal link. The page reads the same for a link that is
 * known and one that is not, so it tells nothing about who is on a roll. Confirming is a button: a mail program that
 * fetches links to check them does not stop anything.
 */
export const load: PageServerLoad = () => {
  if (!isTestEdition()) error(404, "Not found");
  return {};
};

export const actions: Actions = {
  default: ({ params, getClientAddress }) => {
    if (!isTestEdition()) error(404, "Not found");
    if (!byVisitor.hit(getClientAddress())) return { stopped: false, tooMany: true };
    service().stopMessages(params.token);
    return { stopped: true, tooMany: false };
  },
};
