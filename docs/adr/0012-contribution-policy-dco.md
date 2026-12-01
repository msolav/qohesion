# ADR 0012: Contribution policy, DCO now and CLA only if needed

- Status: proposed on 2026-12-01.
- Date: 2026-12-01
- Extends: [ADR 0002](0002-editions-hosting-and-trust.md) (editions and trust)
- Related: [CONTRIBUTING.md](../../CONTRIBUTING.md), [LICENSING.md](../../LICENSING.md), [legal review brief](../legal-review-brief.md) (question 11), issue #55, issue #56 (sign-off check in CI)

## Context

Outside contributions are not accepted yet. A rule is needed before the first one arrives, because the rule cannot be applied to code that was merged without it.

Two arrangements are common:

- **Developer Certificate of Origin (DCO).** Each commit carries a `Signed-off-by` line (`git commit -s`). The line certifies that the author wrote the change or has the right to submit it under the project's licence. The author keeps the copyright. No document is signed and no right is transferred.
- **Contributor License Agreement (CLA).** Each contributor signs an agreement that grants the project owner broad rights over the contribution, often including the right to relicense it. A CLA that assigns copyright goes further.

[CONTRIBUTING.md](../../CONTRIBUTING.md) and [LICENSING.md](../../LICENSING.md) already state the DCO arrangement: contributors keep their copyright and license the work under the licences listed in LICENSING.md. This ADR records the reasons and the conditions for changing course.

What each arrangement does:

| | DCO | CLA |
|---|---|---|
| Copyright | Stays with each contributor | Stays with the contributor, or moves to the owner (assignment) |
| Relicensing the code later | Needs the consent of every contributor whose code is affected | Owner can relicense alone |
| Dual licensing (a commercial licence beside the AGPL) | Not possible without that consent | Possible |
| Friction for a contributor | One flag on each commit | A document to read, sign and sometimes have an employer countersign |
| Signal to contributors | The project cannot take the code private | The owner holds rights that contributors do not |
| Checkable in CI | Yes, from the commit messages | Needs a bot and a record of signatures |

## Decision

### 1. DCO now

Contributions are accepted under the [Developer Certificate of Origin 1.1](https://developercertificate.org). Each commit of a pull request carries a `Signed-off-by` line with the author's name and email address. The name is the contributor's real or usual name.

Contributors keep their copyright. Code is licensed AGPL-3.0-or-later, documents CC BY-SA 4.0, fill-in templates CC BY 4.0, as listed in [LICENSING.md](../../LICENSING.md). A contribution grants no right over the name and logo ([trademark policy](../trademark-policy.md)).

### 2. Reasons

- The code is AGPL so that anyone running Qohesion, the official hosted service included, offers its users the source ([LICENSING.md](../../LICENSING.md)). A contributor can trust that rule because the owner cannot remove it alone. A CLA would make the rule depend on the owner's goodwill.
- The business model does not need relicensing. The hosted service is run under the same licence as everyone else's installation, and paying never unlocks features ([ADR 0006](0006-pricing-and-limits.md)). The project documents state one code base under the licences listed in LICENSING.md, and no dual licence.
- The DCO costs a contributor one flag. A CLA costs a legal read, and loses contributors who work for employers with approval processes, or who distrust the arrangement.
- The licence already allows "or later" versions of the AGPL, published by the Free Software Foundation. A move to a later AGPL version needs no contributor consent.
- A sign-off is checkable by a script from the commit messages (issue #56).

### 3. The sign-off is checked

A script and a CI job check that every commit of a pull request carries a `Signed-off-by` line ([scripts/check-dco.mjs](../../scripts/check-dco.mjs)). The check runs on pull requests only. It does not run on pushes to `main`.

A missing sign-off is fixed by `git commit --amend -s` for the last commit, or `git rebase --signoff` for several.

### 4. When a CLA would be reconsidered

A CLA is reconsidered only if one of these happens, and then only for contributions made after the change:

- The owner needs to relicense the code, for example because a later licence is not a later AGPL version, or because the code must be combined with code under an incompatible licence.
- A commercial dual licence becomes part of the business model.
- A legal review (question 11 of the [brief](../legal-review-brief.md)) finds that the DCO is not enough for the hosted service.
- A fund, a foundation or an institution that takes over stewardship requires one.

The change is made by a new ADR that supersedes this one. It does not apply to code already contributed under the DCO. That code stays under the licences it was contributed under, unless every contributor of the affected code agrees.

### 5. Employer-owned work

A contributor who works under an employment contract or a grant that gives the employer or the funder rights over the work gets that party's permission before contributing. The sign-off certifies that this permission exists where it is needed.

## Consequences

- Relicensing or dual licensing is closed in practice. If it is wanted later, it needs the consent of every affected contributor, or the affected code is rewritten. The cost grows with each contributor, which is accepted.
- Code written by the owner alone can be relicensed by the owner. Only outside contributions are covered by the limit.
- Pull requests need sign-off on every commit. A first-time contributor can be blocked by a missing flag. The documentation tells how to fix it, and the check says what is missing.
- Web-interface edits on GitHub do not add a sign-off by default. Whether to require sign-off on web-based commits in the repository settings is an owner decision (see open questions).

## Open questions

Whether the owner accepts the closed relicensing option, which is the point of this ADR and the reason it is proposed and not accepted. Whether the repository setting "Require contributors to sign off on web-based commits" is switched on. Whether the legal review changes anything. Whether a statement about employer permission belongs in the pull request template as well as here.
