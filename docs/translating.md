# Translating

How interface text is stored, how to fix or add a translation, and the rules a translation follows. French (Québec) is the reference language and English is the second. Both carry the same content and the same structure ([content-style.md](content-style.md), section "Languages").

Status: alpha. Two languages exist. Adding a third is possible but touches several files (see "Adding a language").

## Where text lives

| What | Where | Notes |
|---|---|---|
| Shell, ballot preview, validation messages | `apps/web/src/lib/i18n/messages.ts` | Footer, language switcher, changelog page, preview ballot, one text for each validation code of the engine. |
| Organization and administrator screens, voter screens of real polls | `apps/web/src/lib/i18n/console.ts` | The largest file. Statuses, roles, builder, roll, results, approvals, history. |
| Explanations beside settings, `/how` and `/methods` pages | `apps/web/src/lib/i18n/guide.ts` | Each claim names its mechanism and its limit. A method that is not built is described as planned. |
| Language list and choice | `apps/web/src/lib/i18n/negotiate.ts` | `LOCALES`, `DEFAULT_LOCALE` (French), choice from the address, the remembered choice and the browser setting. |
| Emails sent by the service | `packages/email/src/templates.ts` | One French and one English text for each message. |
| Texts of a poll (title, question, options) | Entered by administrators in the builder | Stored with the poll, in each language the poll offers (`apps/web/src/lib/poll-i18n.ts`). Not part of the translation files. |
| Website | `design/site/site.mjs` (frame, page titles) and the documents under `docs/` that are pages of the site | Website copy is published only when the product matches it. |
| Documents | `docs/` | A translation of a document follows the documentation licence ([LICENSING.md](../LICENSING.md)). |

Interface translations are part of the software and are licensed AGPL-3.0-or-later.

## How a file is built

Each of the three interface files declares one TypeScript interface that lists every key, then one object for each language, then exports both:

```ts
const en: Messages = { /* ... */ };
const fr: Messages = { /* ... */ };
export const messages: Readonly<Record<Locale, Messages>> = { fr, en };
```

A key present in one language and missing in the other is a type error. The check runs with `npm run typecheck` in `apps/web`, and in CI.

## Fixing or adding a text

1. Find the key in the English object and in the French object of the same file. Both change in the same commit.
2. For a new key, add it to the interface first, then to every language object.
3. Run, from `apps/web`:

   ```sh
   npm run typecheck
   npm test
   ```

4. Sign the commit (`git commit -s`, see [CONTRIBUTING.md](../CONTRIBUTING.md)) and open a pull request. The pull request template carries the checklist for user-facing text.

A correction can also be proposed as an issue that quotes the text and gives the replacement. Someone with the checkout then applies it.

## Tests that guard translations

| Test | File | What it checks |
|---|---|---|
| Key parity | `messages.test.ts` | French and English have the same keys, in the same order. |
| No empty text | `messages.test.ts` | Every text of every language has content. |
| Texts differ between languages | `messages.test.ts` | A French text identical to the English one fails, except a short list of names and codes. |
| Functional register | `messages.test.ts` | No exclamation mark, no second-person form (`you`, `your`, `vous`, `votre`, `tu`, `ton`), no promise word (`easy`, `secure`, `fast`, `facile`, `sécuritaire`, `rapide`). The tagline is exempt. |
| Validation messages | `messages.test.ts` | One text for each error code of the engine, each with at least two sentences. |
| Information texts | `properties.test.ts` | Every topic and method has a title, a summary, steps and limits in both languages. |
| French typography | `properties.test.ts` | In `guide.ts`, no space before `:`, `;`, `!` or `?`, and no dash used as a pause. |

Key parity of `console.ts` and `guide.ts` is enforced by the types only. The register and typography tests cover `messages.ts` and, for typography, `guide.ts`. A text in `console.ts` is checked by review.

## Register

The register is functional: objective, neutral, procedural ([content-style.md](content-style.md)). For a translator, that means:

- Write in the target language. Do not translate word by word.
- Describe actions and conditions. No reassurance, enthusiasm, urgency or promise.
- No second person. English uses impersonal forms ("The ballot is recorded."). French uses the infinitive for instructions ("Saisir un nombre pour continuer.") and the third person elsewhere.
- Name controls by their action ("Submit ballot", « Soumettre le bulletin »).
- Repeat the noun instead of using a pronoun. Never open a sentence by pointing back at the previous one.
- Keep sentences short. Cut connectives and hedges.
- A status or error message has three parts: what happened, what it means for the vote or the data, the next action (or the fact that none is needed).
- Define a term where it first appears on a page.
- The tagline ("Decide together", « Décidons ensemble ») is the only brand-register text. It stays as it is.

Terms follow the [glossary](glossary.md). A term absent from the glossary is added there in the same pull request, with its meaning.

## French

French follows the usage recommended by the Office québécois de la langue française (OQLF). Reference: the [Vitrine linguistique](https://vitrinelinguistique.oqlf.gouv.qc.ca/) and its Banque de dépannage linguistique.

### Typography

- No space before `:`, `;`, `!` or `?` (project rule).
- A space inside guillemets: « texte ».
- Typographic apostrophe: `’`, not `'`.
- No dash used as a pause (no ` — `, no ` – `). Use a full stop, a colon or a comma.
- Québec vocabulary: courriel (not « e-mail » or « mail »), téléverser.

### Inclusive writing

The interface uses épicène writing, as the OQLF describes it. Order of preference:

1. **Neutral or collective noun.** « les membres », « l’administration », « la personne titulaire du compte », « la présidence ».
2. **Rewording that avoids the gendered noun.** « Toute personne qui possède la clé peut… » instead of « Quiconque… il ».
3. **Full pair, when no neutral form exists.** « les administrateurs et les administratrices ». One order inside a text.

Do not use shortened pairs: no point médian (`administrateur·trice`), no parentheses (`administrateur(trice)`), no slash, no hyphen. Reasons: the forms read poorly in a screen reader, and they break search and sorting. The same rule applies to the glossary, which lists both forms in full.

Agreement follows the usual rules. A pronoun for a person of unknown gender is avoided by rewording.

## English

Canadian spelling: `-ize` (organization), `-our` (colour), `licence` as a noun. A single person of unknown gender is named by role ("the administrator"), without a pronoun.

## Adding a language

Adding a language is a code change. It is not yet a matter of adding one file. Open an issue first to agree on the language, who reviews it, and who keeps it current. A language is added only with a reviewer who reads it fluently.

1. Add the code to `LOCALES` in `negotiate.ts`. The `Locale` type follows.
2. Add one object for the new language in `messages.ts`, `console.ts` and `guide.ts`, and to each exported `Record<Locale, ...>`. The type checker lists every missing key.
3. Add the language name for the switcher (`shell.languageFr` and `shell.languageEn` are one key each per language) and use it in the two layout files under `apps/web/src/routes/`.
4. Add the code to `LANGS` in `apps/web/src/lib/poll-i18n.ts`, so that polls can offer it.
5. Add the language to `packages/email/src/templates.ts` for every email.
6. Extend the tests that compare French with English so that they cover the new language, and extend the register checks (the list of second-person forms and promise words belongs to each language).
7. Add the terms to the [glossary](glossary.md).
8. List the change under "Added" in [CHANGELOG.md](../CHANGELOG.md).

Language choice follows the address, then the remembered choice, then the browser setting. French is used when the browser language is not offered ([ADR 0003](adr/0003-three-modes-one-engine.md), [content-style.md](content-style.md)).

## Licence

This guide is published under CC BY-SA 4.0 (see [LICENSING.md](../LICENSING.md)).
