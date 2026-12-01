// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

// Checks that every commit in a range carries a "Signed-off-by" trailer (Developer Certificate of Origin,
// docs/adr/0012-contribution-policy-dco.md). Merge commits are skipped.
//
//   node scripts/check-dco.mjs <base> <head>
//   node scripts/check-dco.mjs <base>..<head>
//
// The range is the commits reachable from <head> and not from <base>. Run from inside the repository.
// Exit status: 0 when every commit is signed off (or the range is empty), 1 when one is not, 2 on a usage or git error.
import { execFileSync } from "node:child_process";

const SIGNED_OFF = /^Signed-off-by:[ \t]+\S[^<>\n]*<[^<>\s@]+@[^<>\s@]+>[ \t]*$/im;
const SAFE_REF = /^[0-9A-Za-z_][0-9A-Za-z._\/~^@{}-]*$/;
const SEPARATOR = "\u001e"; // between commits
const FIELD = "\u001f"; // between hash, subject and body

/** The two ends of the range from the command-line arguments, or null when they are not usable. */
export function parseRange(args) {
  let base;
  let head;
  if (args.length === 1 && args[0].includes("..") && !args[0].includes("...")) [base, head] = args[0].split("..");
  else if (args.length === 2) [base, head] = args;
  if (!base || !head || !SAFE_REF.test(base) || !SAFE_REF.test(head)) return null;
  return { base, head };
}

/** Whether a commit message holds a Signed-off-by line with a name and an email address. */
export function isSignedOff(message) {
  return SIGNED_OFF.test(message);
}

/** The commits of the range without merges, as { hash, subject, body }. */
export function commitsIn({ base, head }) {
  const out = execFileSync("git", ["log", "--no-merges", `--format=%H${FIELD}%s${FIELD}%B${SEPARATOR}`, `${base}..${head}`, "--"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return out
    .split(SEPARATOR)
    .map((chunk) => chunk.replace(/^\n+/, ""))
    .filter((chunk) => chunk !== "")
    .map((chunk) => {
      const [hash = "", subject = "", body = ""] = chunk.split(FIELD);
      return { hash, subject, body };
    });
}

function main() {
  const range = parseRange(process.argv.slice(2));
  if (!range) {
    console.error("Usage: node scripts/check-dco.mjs <base> <head>   (or <base>..<head>)");
    process.exit(2);
  }
  let commits;
  try {
    commits = commitsIn(range);
  } catch (error) {
    console.error(`Could not read the commits of ${range.base}..${range.head}: ${error instanceof Error ? error.message : error}`);
    console.error("In CI, check out with fetch-depth: 0 so that both ends of the range exist.");
    process.exit(2);
  }
  const unsigned = commits.filter((c) => !isSignedOff(c.body));
  if (unsigned.length === 0) {
    console.log(`DCO check: ${commits.length} commit${commits.length === 1 ? "" : "s"} in ${range.base}..${range.head}, all signed off.`);
    return;
  }
  const lines = unsigned.map((c) => `- ${c.hash.slice(0, 7)} ${c.subject}`);
  console.error(`DCO check failed: ${unsigned.length} of ${commits.length} commits have no "Signed-off-by" line.\n${lines.join("\n")}`);
  console.error(
    [
      "",
      "Each commit must end with: Signed-off-by: Name <email@example.org>",
      "Fix the last commit:    git commit --amend -s --no-edit",
      "Fix several commits:    git rebase --signoff <base>   then   git push --force-with-lease",
      "What the line certifies: https://developercertificate.org (see CONTRIBUTING.md).",
    ].join("\n"),
  );
  if (process.env["GITHUB_ACTIONS"] === "true") {
    for (const c of unsigned) console.error(`::error title=Missing sign-off::${c.hash.slice(0, 7)} ${c.subject.replace(/[\r\n%]/g, " ")} has no Signed-off-by line`);
  }
  process.exit(1);
}

// Only run when started as a script, so that the functions can be imported by a test.
if (process.argv[1]?.endsWith("check-dco.mjs")) main();
