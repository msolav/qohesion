// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Open enrollment: a poll with a join page where anyone who holds the link can add an email address to the roll and
 * receive a personal voting link. Two optional checks narrow who may join: an access code shared with the group, and a
 * list of allowed email domains. The address is verified by the link itself, which only goes to that address.
 */

export interface Enrollment {
  /** Whether the poll has a join page. Off: only the addresses an administrator adds can vote. */
  readonly open: boolean;
  /** Shared with the group. Empty: none asked. */
  readonly code: string;
  /** Lowercase domains such as "example.org". Empty: any domain. */
  readonly domains: readonly string[];
}

export const NO_ENROLLMENT: Enrollment = { open: false, code: "", domains: [] };

export const MAX_ENROLL_DOMAINS = 20;
export const MAX_ENROLL_CODE = 40;

const DOMAIN = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** The domains of a text typed by an administrator: separated by spaces, commas or lines, "@" tolerated, lowercase, no repeats. */
export function parseDomains(text: string): string[] {
  const seen = new Set<string>();
  for (const part of text.split(/[\s,;]+/)) {
    const d = part.trim().replace(/^@/, "").toLowerCase();
    if (d !== "") seen.add(d);
  }
  return [...seen];
}

export function isDomain(value: string): boolean {
  return DOMAIN.test(value);
}

/** Whether an address belongs to one of the domains. Subdomains do not match: "example.org" is not "mail.example.org". */
export function domainAllowed(address: string, domains: readonly string[]): boolean {
  if (domains.length === 0) return true;
  const at = address.lastIndexOf("@");
  if (at < 0) return false;
  return domains.includes(address.slice(at + 1).toLowerCase());
}

/** What a stored value says, tolerant of anything that is not a well-formed enrollment. */
export function readEnrollment(raw: string | null | undefined): Enrollment {
  if (typeof raw !== "string" || raw === "") return NO_ENROLLMENT;
  try {
    const v = JSON.parse(raw) as { open?: unknown; code?: unknown; domains?: unknown };
    const domains = Array.isArray(v.domains) ? v.domains.filter((d): d is string => typeof d === "string" && isDomain(d)) : [];
    return { open: v.open === true, code: typeof v.code === "string" ? v.code : "", domains };
  } catch {
    return NO_ENROLLMENT;
  }
}
