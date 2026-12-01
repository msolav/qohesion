import { fail, redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { DEFAULT_THEME, isTheme } from "#lib/theme.js";
import { isDelay, isMeaning, isRule } from "#lib/approval.js";
import { isLocale } from "#lib/i18n/negotiate.js";
import { service } from "#lib/server/runtime.js";
import { DEFAULT_TIME_ZONE, TIME_ZONES, isTimeZone } from "#lib/zoned.js";
import { SESSION_COOKIE, askedFor, needSession } from "#lib/server/web.js";

const text = (data: FormData | undefined, name: string): string => {
  const value = data?.get(name);
  return typeof value === "string" ? value : "";
};

export const load: PageServerLoad = ({ locals }) => {
  const session = needSession(locals);
  if (!session.owner) redirect(303, "/console/polls");
  const space = service().getSpace(session.spaceId);
  return { officer: service().privacyOfficer(session.spaceId), policy: service().approvalPolicy(session.spaceId), administrators: service().administratorCount(session.spaceId), space, nameLocked: service().nameLocked(session.spaceId), keys: service().listKeys(session), currentKey: session.keyId, timeZones: TIME_ZONES };
};

export const actions: Actions = {
  save: async ({ request, locals }) => {
    const session = needSession(locals);
    const data = await request.formData().catch(() => undefined);
    const space = service().getSpace(session.spaceId);
    const locale = text(data, "language");
    const theme = text(data, "theme");
    const result = service().updateSpace(session, { name: text(data, "name"), locale: isLocale(locale) ? locale : (space?.locale ?? "fr"), theme: isTheme(theme) ? theme : (space?.theme ?? DEFAULT_THEME), timeZone: isTimeZone(text(data, "timeZone")) ? text(data, "timeZone") : (space?.timeZone ?? DEFAULT_TIME_ZONE) });
    if (!result.ok) return fail(400, { form: "save" as const, error: result.error });
    return { saved: true as const, requested: result.value.request !== null };
  },
  privacy: async ({ request, locals }) => {
    const session = needSession(locals);
    const data = await request.formData().catch(() => undefined);
    const result = service().setPrivacyOfficer(session, { name: text(data, "privacy_name"), email: text(data, "privacy_email") });
    if (!result.ok) return fail(400, { form: "privacy" as const, error: result.error });
    return { privacySaved: true as const };
  },
  policy: async ({ request, locals }) => {
    const session = needSession(locals);
    const data = await request.formData().catch(() => undefined);
    const rule = text(data, "rule");
    const abstention = text(data, "abstention");
    const hours = Number(text(data, "delay_hours"));
    if (!isRule(rule) || !isMeaning(abstention) || !isDelay(hours)) return fail(400, { form: "policy" as const, error: "invalid_policy" });
    const result = service().setApprovalPolicy(session, { rule, abstention, delayHours: hours });
    if (!result.ok) return fail(400, { form: "policy" as const, error: result.error });
    return { policySaved: true as const, policyRequested: result.value.request !== null };
  },
  addKey: async ({ request, locals }) => {
    const session = needSession(locals);
    const data = await request.formData().catch(() => undefined);
    const roles = data?.getAll("role") ?? [];
    const result = service().createKey(session, { label: text(data, "label"), owner: roles.includes("owner"), administrator: roles.includes("administrator") });
    if (!result.ok) {
      const asked = askedFor(service(), session, result.error, "add_key", "", { label: text(data, "label").trim(), owner: roles.includes("owner"), administrator: roles.includes("administrator") });
      if (asked) return { requested: asked };
      return fail(400, { form: "key" as const, error: result.error, label: text(data, "label") });
    }
    return { newKey: result.value.key, newKeyLabel: text(data, "label").trim() };
  },
  revoke: async ({ request, locals }) => {
    const session = needSession(locals);
    const data = await request.formData().catch(() => undefined);
    const result = service().revokeKey(session, text(data, "key"));
    if (!result.ok) {
      const asked = askedFor(service(), session, result.error, "revoke_key", text(data, "key"));
      if (asked) return { requested: asked };
      return fail(400, { form: "revoke" as const, error: result.error });
    }
    return { revoked: true as const };
  },
  deleteSpace: async ({ request, locals, cookies }) => {
    const session = needSession(locals);
    const data = await request.formData().catch(() => undefined);
    const result = service().deleteSpace(session, text(data, "confirm"));
    if (!result.ok) {
      const asked = askedFor(service(), session, result.error, "delete_space", session.spaceId);
      if (asked) return { requested: asked };
      return fail(400, { form: "delete" as const, error: result.error });
    }
    cookies.delete(SESSION_COOKIE, { path: "/" });
    redirect(303, "/start");
  },
};
