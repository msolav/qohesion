# Governance

> **Draft.** The project is pre-alpha and has one decision-maker. This page states what is true today and lists what is **not decided yet**. It changes by pull request, with the owner's approval.

## Who decides

The project owner, the owner of the GitHub repository, decides. That covers the roadmap, what is merged, releases, the name and logo, and the hosted service. Contributors propose through issues and pull requests, and discussion happens in the open on those.

No other maintainer exists yet. **Undecided:** how a person becomes a maintainer, what a maintainer can merge alone, and how disagreements among maintainers are settled.

## How decisions are recorded

- **Significant decisions are written as an Architecture Decision Record (ADR)** in [docs/adr/](docs/adr/). An ADR states the context, the decision, the consequences and the open questions. Its status is `proposed` until the owner accepts it, then `accepted`, with the date.
- **A decision is changed by a new ADR** that names the one it replaces. An old ADR is not rewritten to hide what was decided.
- **Smaller decisions** are made in issues and pull requests, and show in the commit history and [CHANGELOG.md](CHANGELOG.md).
- **Open questions** stay listed at the end of the ADR that raised them.

Current ADRs cover the stack, editions and hosting, the three modes, versioning and updates, verification formats, pricing, the test edition, the verifiable count, organization governance, several questions per poll, voting methods, and the contribution policy.

## Contributions

Contributions follow [CONTRIBUTING.md](CONTRIBUTING.md): the author keeps the copyright, licenses the work under the licences in [LICENSING.md](LICENSING.md), and signs each commit under the Developer Certificate of Origin. The reasoning is in [ADR 0012](docs/adr/0012-contribution-policy-dco.md) (proposed).

Behaviour in the community follows the [Code of Conduct](CODE_OF_CONDUCT.md). Vulnerabilities are reported privately, see [SECURITY.md](SECURITY.md).

## Name and logo

The name and logo are not under an open licence. Use is described in the [name and logo policy](docs/trademark-policy.md) (draft, not yet reviewed by counsel) and in the [brand notice](LICENSES/LicenseRef-Qohesion-Brand.txt). The name has no trademark registration at this time.

## The hosted service

The project plans an official hosted service, run under its own [terms of use](docs/terms-of-use.md) (draft). The software is the same code base under the same licences as a self-hosted installation, and payment never unlocks features. See [ADR 0002](docs/adr/0002-editions-hosting-and-trust.md) and [ADR 0006](docs/adr/0006-pricing-and-limits.md).

## Not decided yet

| Point | State |
|---|---|
| Additional maintainers: how chosen, what they can merge | **Undecided** |
| Decision rule when there are several maintainers | **Undecided** |
| Continuity if the owner is unavailable (access to the repository, the domain, the registry and the hosted service) | **Undecided** |
| Funding: how money from the hosted service is used, and whether the project accepts donations or grants | **Undecided** |
| Legal form of the operator of the hosted service | Pending, see [ADR 0002](docs/adr/0002-editions-hosting-and-trust.md) |
| Owner of the trademark, and registration | Pending, see [legal review brief](docs/legal-review-brief.md) |
| Contribution policy (DCO) | Proposed, [ADR 0012](docs/adr/0012-contribution-policy-dco.md) |
| Code of Conduct: contact for reports, and handling of a report about the owner | **Undecided**, see [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) |
| Registry name of the container image | To be confirmed by the owner, see [ADR 0004](docs/adr/0004-versioning-and-updates.md) |

## Licence

This page is published under CC BY-SA 4.0 (see [LICENSING.md](LICENSING.md)).
