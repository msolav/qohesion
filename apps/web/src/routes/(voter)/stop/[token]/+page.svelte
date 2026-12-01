<script lang="ts">
  import { enhance } from "$app/forms";
  import { consoleMessages } from "#lib/i18n/console.js";
  import { messages } from "#lib/i18n/messages.js";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();
  const m = $derived(consoleMessages[data.locale]);
  const t = $derived(messages[data.locale]);
  let busy = $state(false);
</script>

<svelte:head>
  <title>{m.voter.stopTitle} · {t.brand.name}</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<div class="voter">
  {#if form?.stopped}
    <section class="done" aria-labelledby="t">
      <h2 id="t">{m.voter.stopDoneTitle}</h2>
      <p class="done__text">{m.voter.stopDoneText}</p>
    </section>
  {:else}
    <div class="slip">
      <div class="ballot__head">
        <h1 id="q-title">{m.voter.stopTitle}</h1>
        <p class="lede">{m.voter.stopHelp}</p>
      </div>
      {#if form?.tooMany}<p class="who__err" role="alert">{m.voter.stopTooMany}</p>{/if}
      <form method="post" use:enhance={() => { busy = true; return async ({ update }) => { await update(); busy = false; }; }}>
        <button class="cast" type="submit" disabled={busy}>{m.voter.stopSubmit}</button>
      </form>
    </div>
  {/if}
</div>
