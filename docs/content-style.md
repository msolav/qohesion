# Content style

This guide governs all text published by the project on the website and in the interface, in every language. It also applies to emails sent by the service.

## Two registers

| Register | Where it applies | Voice |
|---|---|---|
| **Functional** | The interface (ballots, registration, status messages, errors), emails sent by the service, terms of use, privacy notices, documentation | Objective, neutral, descriptive, procedural. Rules below. |
| **Brand** | The tagline, page headlines and lead lines, social profiles | Engaging and human. Short, direct, collective or personal address allowed. Must stay truthful. |

Brand text may speak to people ("Decide together."). It must not claim anything the software does not yet do, must not use superlatives or promises about results, and must not replace the plain description of what the software is. Every page that carries a brand line also carries a functional line that states what the software is and its status.

The tagline is **Decide together** (French: **Décidons ensemble**).

## Functional register

Text is **objective, neutral, functional, descriptive and procedural.**

1. **Describe what the system does.** State actions, conditions and results. Do not state how good, easy or safe the system is.
2. **No emotional appeal.** No reassurance, enthusiasm, urgency, exclamation marks, superlatives or promises.
3. **No appeal to individuality.** Do not address the reader as an individual ("your voice", "you decide"). Use the third person and impersonal forms ("the administrator enters the list", "the ballot is recorded"). Controls are named by their action ("Submit ballot").
4. **No assumed context.** Define each term the first time it appears on a page (ballot, roll, quorum, administrator, receipt). State the organization, the decision, the dates with time zone, and what happens next.
5. **Claims must be checkable.** A statement about security, privacy or verification names the mechanism and its limit. A feature that does not exist yet is not described as existing.
   Exception: the development preview of the website, which sits behind a password, carries the copy as it will read when the offer is live. That copy is never published openly before the product matches it.
6. **Procedures use numbered steps.** One action per step, in the order performed.
7. **Few pronouns.** Name the noun again instead of "it", "they", "this" or "them" ("Settings of the Results step are preset and stay editable", not "It fills in the settings, and each of them can be changed"). A sentence never opens by pointing back at the previous one.
8. **Few words.** Short sentences, passive or noun-led. Cut connectives, hedges and repeated context. Help text under a heading adds only what the heading lacks.

## Message pattern

Every status or error message has three parts, in this order:

1. what happened;
2. what it means for the vote or the data;
3. the next action, or the fact that none is needed.

## String review

A pull request that adds or edits user-facing text is reviewed against this guide. The pull request template carries the checklist. The reviewer reads each string in both languages and checks:

1. The text sits in the functional register, unless it is a tagline, headline or lead line.
2. No exclamation mark, no second person, no superlative or promise, no pronoun that points back at the previous sentence.
3. Each status or error message has the three parts of the message pattern.
4. Each term is defined where it first appears on a page, and matches the [glossary](glossary.md).
5. English and French carry the same content, written in each language and not translated word by word.
6. French typography: no space before `:`, `;`, `!` or `?`, spaces inside « », typographic apostrophe, no dash used as a pause.
7. No statement about a feature that does not exist.

Some of these are enforced by tests (see [translating.md](translating.md)). The rest is review.

## Languages

- One language is displayed at a time. A language switcher is always available. The initial language follows the browser setting; French is used when the browser language is neither French nor English.
- All languages carry the same content and the same structure. French follows the usage recommended by the Office québécois de la langue française.
- Text is written in the target language and is not translated word by word.

## Examples

| Avoid | Use |
|---|---|
| Your vote is recorded! | The vote is recorded. A receipt code is displayed below. |
| Keep this receipt safe. | The receipt code allows checking later that the ballot is included in the count. It does not reveal the choice made. |
| Your choice is not linked to your name. | Secret ballot: the ballot is recorded without the voter's name. |
| Cast my vote | Submit ballot |
| You will get a receipt after you vote. | A receipt code is displayed after the ballot is submitted. |
| Simple and secure voting for your group | Software for holding votes and polls in groups. |

## Licence

This guide is published under CC BY-SA 4.0 (see [LICENSING.md](../LICENSING.md)).
