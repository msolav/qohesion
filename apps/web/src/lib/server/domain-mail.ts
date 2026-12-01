// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

import { checkDomainMail, nodeMailResolver, parseAddress, type MailResolver } from "@qohesion/roll";

/** Why a domain cannot receive email. A lookup that fails or times out is not a refusal: a valid address is never turned away for a DNS problem. */
export type DomainRefusal = "no_such_domain" | "null_mx" | "no_mail_host";

const KEEP_MS = 10 * 60_000;
const WAIT_MS = 3_000;
const MOST = 100;
/**
 * Names reserved for documentation and tests (RFC 2606). They publish no mail host on purpose, and the examples, the
 * placeholders and the walkthroughs of this product use them, so they are not looked up.
 */
const RESERVED = /(^|\.)(example\.(com|org|net)|[^.]+\.example|[^.]+\.test|[^.]+\.invalid|localhost)$/;
export const isReservedDomain = (domain: string): boolean => RESERVED.test(domain);

const known = new Map<string, { at: number; refusal: DomainRefusal | null }>();

const withTimeout = <T,>(work: Promise<T>, fallback: T): Promise<T> => new Promise((resolve) => {
  const timer = setTimeout(() => resolve(fallback), WAIT_MS);
  work.then((value) => { clearTimeout(timer); resolve(value); }, () => { clearTimeout(timer); resolve(fallback); });
});

/** The domains among these addresses that accept no email, looked up once each and remembered for a few minutes. */
export async function refusedDomains(addresses: readonly string[], resolver: MailResolver = nodeMailResolver, now: () => number = Date.now): Promise<Map<string, DomainRefusal>> {
  const domains = [...new Set(addresses.map((a) => parseAddress(a)?.domain).filter((d): d is string => d !== undefined && !isReservedDomain(d)))].slice(0, MOST);
  const out = new Map<string, DomainRefusal>();
  await Promise.all(domains.map(async (domain) => {
    const seen = known.get(domain);
    let refusal: DomainRefusal | null;
    if (seen && now() - seen.at < KEEP_MS) refusal = seen.refusal;
    else {
      const result = await withTimeout(checkDomainMail(domain, resolver), { accepts: false, reason: "lookup_failed" } as const);
      refusal = result.accepts || result.reason === "lookup_failed" ? null : result.reason;
      if (!(!result.accepts && result.reason === "lookup_failed")) known.set(domain, { at: now(), refusal });
    }
    if (refusal) out.set(domain, refusal);
  }));
  return out;
}

/** For tests: forget what was looked up. */
export function forgetDomains(): void {
  known.clear();
}
