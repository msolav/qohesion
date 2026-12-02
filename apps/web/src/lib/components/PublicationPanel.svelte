<script lang="ts">
  import { consoleMessages } from "#lib/i18n/console.js";
  import type { Locale } from "#lib/i18n/negotiate.js";
  import { answerText } from "#lib/answer-text.js";

  /** The published count of a poll: the key, and every ballot with its receipt code and its choice, to add up and to check. */
  let {
    locale,
    publication,
    options,
    questions = undefined,
    pollId,
    token = null,
  }: {
    locale: Locale;
    publication: { countingKey: string | null; ballots: readonly { receipt: string; choice: string; answers: Readonly<Record<string, string>>; replaced: boolean }[] };
    options: readonly { id: string; label: string | null }[];
    /** Every question as the reader sees it, with its type. Absent: one question made of `options`. */
    questions?: readonly { id: string; type: string; prompt: string; options: readonly { id: string; label: string | null }[] }[] | undefined;
    pollId: string;
    token?: string | null;
  } = $props();
  const m = $derived(consoleMessages[locale]);
  const asked = $derived(questions && questions.length > 0 ? questions : [{ id: "q1", type: "single", prompt: "", options }]);
  const many = $derived(asked.length > 1);
</script>

<section class="cx-section" aria-labelledby="pub-h">
  <h2 id="pub-h">{m.results.publicationTitle}</h2>
  <p>{m.results.publicationText}</p>
  {#if publication.countingKey}
    <h3 class="gap">{m.results.publicationKey}</h3>
    <p class="cx-help">{m.results.publicationKeyText}</p>
    <code class="cx-key gap">{publication.countingKey}</code>
  {/if}
  <div class="cx-wrap gap">
    <table>
      <thead><tr><th scope="col">{m.results.receiptColumn}</th><th scope="col">{m.results.choiceColumn}</th></tr></thead>
      <tbody>
        {#each publication.ballots as b (b.receipt)}
          <tr><td class="mono">{b.receipt}</td><td>{#each asked as q, i (q.id)}{#if many}<span class="cx-help">{i + 1}. </span>{/if}{answerText(locale, q, b.answers[q.id] ?? (q.id === "q1" ? b.choice : undefined), m.voter.noneChosen)}{#if many}<br />{/if}{/each}{#if b.replaced} <span class="cx-help">({m.results.replaced})</span>{/if}</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="gap"><a class="cx-btn ghost small" href={`/api/ledger/${pollId}${token ? `?t=${encodeURIComponent(token)}` : ""}`}>{m.results.downloadLedger}</a></p>
</section>
