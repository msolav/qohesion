<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { consoleMessages, fill } from "#lib/i18n/console.js";
  import type { Locale } from "#lib/i18n/negotiate.js";
  import { optionLabel } from "#lib/option-labels.js";
  import { iconOf, iconPath } from "#lib/option-style.js";
  import type { PollStatus, ResultsAudience, ResultsTiming } from "#lib/results-rules.js";
  import { percentOf, summarize, verdict } from "#lib/results-view.js";
  import type { QuestionType } from "#lib/methods.js";
  import { answerText } from "#lib/answer-text.js";
  import type { ResultsView } from "#lib/server/service.js";

  interface ResultsOption {
    readonly id: string;
    readonly label: string | null;
    readonly icon?: string | null;
    readonly color?: string | null;
  }
  interface ResultsQuestion {
    readonly id: string;
    readonly type: QuestionType | string;
    readonly prompt: string;
    readonly options: readonly ResultsOption[];
  }

  let {
    locale,
    pollId,
    options,
    questions = undefined,
    timing,
    audience,
    initial,
    token = null,
    markFill = false,
  }: {
    locale: Locale;
    pollId: string;
    options: readonly ResultsOption[];
    /** Every question as the reader sees it, with its type. Absent: one question made of `options`. */
    questions?: readonly ResultsQuestion[] | undefined;
    timing: ResultsTiming;
    audience: ResultsAudience;
    initial: ResultsView;
    token?: string | null;
    markFill?: boolean;
  } = $props();

  const m = $derived(consoleMessages[locale]);
  // The panel starts from what the server rendered and then follows the address that applies the same rules.
  const start = (() => initial)();
  let view = $state<ResultsView>(start);
  let updatedAt = $state(new Date());
  let busy = $state(false);

  const status = $derived<PollStatus>(view.status);
  const asked = $derived<readonly ResultsQuestion[]>(questions && questions.length > 0 ? questions : [{ id: "q1", type: "single", prompt: "", options }]);
  const many = $derived(asked.length > 1);
  const typeOf = (q: ResultsQuestion): QuestionType => (q.type === "multiple" ? "multiple" : q.type === "yes-no" ? "yes-no" : "single");
  /** The counts of every question, for those who see the totals: question 1 alone for a result that came without the list. */
  const counted = $derived(view.counts ? (view.questions ?? [{ id: "q1", counts: view.counts }]) : []);
  const ballots = $derived(view.ballots ?? view.turnout);
  const rows = $derived(
    asked.map((q) => {
      const own = counted.find((c) => c.id === q.id);
      const type = typeOf(q);
      return { q, type, own, summary: own ? summarize(type, own.counts, ballots) : null };
    }),
  );
  const blank = (own: { blank?: number } | undefined): number => own?.blank ?? 0;
  const blocked = $derived<"timing" | "audience" | null>(view.access.totals ? null : status === "open" && timing === "close" ? "timing" : "audience");
  const clock = $derived(new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", { timeStyle: "medium" }).format(updatedAt));

  async function refresh(): Promise<void> {
    busy = true;
    try {
      const response = await fetch(`/api/results/${pollId}${token ? `?t=${encodeURIComponent(token)}` : ""}`, { headers: { accept: "application/json" } });
      if (response.ok) {
        const next = (await response.json()) as ResultsView;
        const closedNow = view.status === "open" && next.status === "closed";
        view = next;
        updatedAt = new Date();
        // The ledger and the final wording come with the page, so it is loaded again once the poll has closed.
        if (closedNow) await invalidateAll();
      }
    } catch {
      // A failed request leaves the last numbers on screen; the next tick tries again.
    } finally {
      busy = false;
    }
  }

  $effect(() => {
    if (status !== "open") return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 4000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  });

</script>

<section aria-labelledby="results-title">
  <div class="cx-title">
    <h2 id="results-title">{status === "closed" ? m.results.finalTitle : m.results.title}</h2>
    {#if status === "open" && (view.access.totals || view.access.turnout)}
      <p class="cx-live" role="status"><span>{m.results.live}</span> <span class="cx-help">{busy ? m.results.updating : `${m.results.updated} ${clock}`}</span></p>
    {/if}
  </div>

  {#if view.access.turnout && view.turnout !== null}
    <dl class="cx-stats cx-stats-2">
      <div class="cx-stat"><dt>{m.results.turnout}</dt><dd>{view.turnout}{#if view.rollCount}<small> {m.results.of} {view.rollCount}</small>{/if}</dd></div>
    </dl>
  {/if}

  {#if view.counts}
    {#each rows as { q, type, own, summary } (q.id)}
      {@const shown = own?.counts ?? {}}
      {#if many}<h3 class="gap">{q.prompt}</h3>{/if}
      {#if summary && verdict(type, summary) === "no_ballots"}
        <p class="cx-notice gap">{m.results.noBallots}</p>
      {:else if summary}
        <ul class="cx-bars gap" data-fill={markFill ? "" : undefined} aria-label={type === "multiple" ? m.results.shareApproval : m.results.share}>
          {#each q.options as option (option.id)}
            {@const n = shown[option.id] ?? 0}
            {@const glyph = iconPath(iconOf(option))}
            <li class="cx-bar {option.id}" data-color={option.color ?? undefined} class:lead={n === summary.best && summary.best > 0 && summary.leaders === 1}>
              <div class="row">
                {#if glyph}
                  <span class="glyph" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><path d={glyph} fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
                {/if}
                <span class="name">{optionLabel(locale, option)}</span>
                <span class="count">{n}{#if type === "multiple"}<span class="sr-only"> {m.results.approvals}</span>{/if}</span>
                <span class="pct">{percentOf(n, summary.base)} %</span>
              </div>
              <div class="track" aria-hidden="true"><span class="fill w{percentOf(n, summary.base)}"></span></div>
            </li>
          {/each}
        </ul>
        {#if type === "multiple"}
          <p class="cx-help gap">{m.results.ballots}: {summary.base} · {m.results.blank}: {blank(own)}{#if verdict(type, summary) === "tie"} · {m.results.tieApproval}{:else if verdict(type, summary) === "no_approval"} · {m.results.noApproval}{/if}</p>
        {:else}
          <p class="cx-help gap">{m.results.total}: {summary.base}{#if verdict(type, summary) === "tie"} · {m.results.tie}{/if}</p>
        {/if}
      {/if}
    {/each}
  {:else if view.held}
    <div class="cx-notice gap"><div><b>{m.results.heldTitle}</b><p>{m.results.heldText}</p></div></div>
  {:else if view.pending}
    <div class="cx-notice gap"><div><b>{m.seal.pendingTitle}</b><p>{m.seal.pendingText}</p></div></div>
  {:else if blocked === "timing"}
    <div class="cx-notice gap"><div><b>{m.results.hiddenTitle}</b><p>{view.access.turnout ? m.results.hiddenAdminText : m.results.hiddenText}</p></div></div>
  {:else}
    <div class="cx-notice warn gap"><div><b>{m.results.notAllowedTitle}</b><p>{m.results.notAllowedText}</p></div></div>
  {/if}
  {#if view.answers && view.answers.length > 0}
    <h3 class="gap">{m.results.answersTitle}</h3>
    <div class="cx-wrap gap">
      <table class="stack">
        <thead><tr><th scope="col">{m.results.answersWho}</th><th scope="col">{m.results.answersChoice}</th></tr></thead>
        <tbody>
          {#each view.answers as a, i (i)}
            <tr>
              <td class="addr">{a.who}</td>
              <td>
                {#each asked as q, qi (q.id)}
                  {#if many}<span class="cx-help">{qi + 1}. </span>{/if}{answerText(locale, q, a.answers[q.id] ?? (q.id === "q1" ? a.choice : undefined), m.voter.noneChosen)}{#if many}<br />{/if}
                {/each}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
  <p class="cx-help gap">{m.resultsStatement[timing][audience]}</p>
</section>
