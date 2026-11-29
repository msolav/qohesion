<script lang="ts">
  import { enhance } from "$app/forms";
  import { consoleMessages, errorText, fill } from "#lib/i18n/console.js";
  import { messages } from "#lib/i18n/messages.js";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();
  const m = $derived(consoleMessages[data.locale]);
  const t = $derived(messages[data.locale]);
  const sent = $derived(form && "sent" in form ? form.sent : null);
  const failure = $derived(form && "error" in form ? form.error : null);
  const open = $derived(data.poll.status === "open");
  let busy = $state(false);
</script>

<svelte:head>
  <title>{m.voter.joinTitle} · {data.poll.title} · {t.brand.name}</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<div class="voter">
  {#if sent}
    <section class="done" aria-labelledby="t">
      <h2 id="t">{m.voter.joinSentTitle}</h2>
      <p class="done__text">{fill(m.voter.joinSentText, { address: sent })}</p>
    </section>
  {:else}
    <div class="slip">
      <div class="ballot__head">
        <p class="eyebrow">{data.poll.title}</p>
        <h1 id="q-title">{m.voter.joinTitle}</h1>
        <p class="lede">{open ? m.voter.joinHelp : data.poll.status === "closed" ? m.voter.joinClosedText : m.voter.joinNotYet}</p>
      </div>
      {#if open}
        <form method="post" class="who" use:enhance={() => { busy = true; return async ({ update }) => { await update({ reset: false }); busy = false; }; }}>
          {#if failure}<p class="who__err" role="alert" id="join-error">{errorText(m, failure)}</p>{/if}
          <label class="who__f"><span>{m.voter.joinAddress}</span><input type="email" name="address" required autocomplete="email" inputmode="email" maxlength="254" value={form && "address" in form ? form.address : ""} aria-describedby={failure ? "join-error" : undefined} /></label>
          {#if data.poll.asksCode}
            <label class="who__f"><span>{m.voter.joinCode}</span><input type="text" name="code" required autocomplete="off" maxlength="40" /></label>
          {/if}
          {#if data.poll.domains.length > 0}<p class="who__help">{fill(m.voter.joinDomains, { domains: data.poll.domains.join(", ") })}</p>{/if}
          <button class="cast" type="submit" disabled={busy}>{m.voter.joinSubmit}</button>
        </form>
      {/if}
    </div>
  {/if}
</div>
