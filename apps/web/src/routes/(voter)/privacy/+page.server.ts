import type { PageServerLoad } from "./$types";
import { service } from "#lib/server/runtime.js";

export const load: PageServerLoad = () => {
  const space = service().publicSpace();
  return { organization: space?.name ?? null, officer: space ? service().privacyOfficer(space.id) : { name: "", email: "" } };
};
