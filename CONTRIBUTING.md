# Contributing / Contribuer

Thank you for helping. Merci de votre aide.

- **Ideas and bugs**: open an issue. Describe the situation (for example "board of 5, 40-member assembly, two-thirds rule") rather than only the feature you imagine.
- **Translations**: the most valuable early contribution. Interface text lives in `apps/web/src/lib/i18n/`, with one French and one English object for each file. French (Québec) is the reference locale; use inclusive, plain language and follow OQLF usage. See [docs/translating.md](docs/translating.md).
- **Accessibility**: we target WCAG 2.2 AA. Reports from screen-reader and keyboard users are priority bugs.
- **Code**: wait for the scaffold issue to close, then pick an issue labelled `good first issue`. Keep pull requests small, add tests, and never log personal information.
- **Security**: do not open public issues for vulnerabilities, see [SECURITY.md](SECURITY.md).

You keep the copyright on your work and license it under the licences in [LICENSING.md](LICENSING.md). To certify that you have the right to do so, sign your commits with `git commit -s` (this adds a `Signed-off-by` line, the [Developer Certificate of Origin](https://developercertificate.org)).

Be kind. Assume good faith. Behaviour in the community follows the [Code of Conduct](CODE_OF_CONDUCT.md), and [GOVERNANCE.md](GOVERNANCE.md) says who decides and how decisions are recorded.

Pull requests carry a checklist (tests, changelog, sign-off, text style, REUSE). Every commit needs a sign-off: a check runs on pull requests ([ADR 0012](docs/adr/0012-contribution-policy-dco.md)). To fix a missing one, run `git commit --amend -s --no-edit` for the last commit, or `git rebase --signoff <base>` for several.
