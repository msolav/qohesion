<script lang="ts">
  import { consoleMessages, fill } from "#lib/i18n/console.js";
  import { messages } from "#lib/i18n/messages.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const m = $derived(consoleMessages[data.locale].privacy);
  const t = $derived(messages[data.locale]);
</script>

<svelte:head>
  <title>{m.title} · {t.brand.name}</title>
  <meta name="description" content={m.lede} />
</svelte:head>

<div class="page">
  <article class="log" aria-labelledby="privacy-title">
    <h1 id="privacy-title">{m.title}</h1>
    <p class="log__note">{m.lede}</p>

    <section class="log__release" aria-labelledby="p-contact">
      <h2 id="p-contact">{m.contactTitle}</h2>
      <p>{data.officer.email !== "" ? fill(m.contact, { name: data.officer.name, email: data.officer.email }) : m.noContact}</p>
    </section>
    <section class="log__release" aria-labelledby="p-kept">
      <h2 id="p-kept">{m.keptTitle}</h2>
      <ul>{#each m.kept as line (line)}<li>{line}</li>{/each}</ul>
    </section>
    <section class="log__release" aria-labelledby="p-mail">
      <h2 id="p-mail">{m.mailTitle}</h2>
      <p>{m.mail}</p>
    </section>
    <section class="log__release" aria-labelledby="p-keep">
      <h2 id="p-keep">{m.retentionTitle}</h2>
      <p>{m.retention}</p>
    </section>
    <section class="log__release" aria-labelledby="p-rights">
      <h2 id="p-rights">{m.rightsTitle}</h2>
      <p>{m.rights}</p>
    </section>
  </article>
</div>
