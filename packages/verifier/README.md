# @qohesion/verifier

A standalone command-line tool that re-checks the transcript of a Qohesion poll. It needs no server: it reads one JSON file (or fetches one URL), recomputes everything from the entries, and prints PASS or FAIL for each check. Node 22 or later, no runtime dependencies, only `node:crypto`.

It does not import the server's code. The constructions of [ADR 0005](../../docs/adr/0005-verification-formats.md) (Merkle tree of RFC 9162, receipt code, checkpoint) and of the sealed ballot ([ADR 0007](../../docs/adr/0007-test-edition-and-results-visibility.md)) are written again here, and the tests compare them with the ledger package and the sealing code of the web application.

## Usage

```sh
npm ci
npm run build
node dist/cli.js <transcript.json | URL> [--receipt CODE] [--results FILE|URL] [--checkpoint DIGEST] [--strict] [--json]
# or, after npm link / install:
qohesion-verify https://vote.example.org/api/ledger/POLL_ID --receipt ABCD-EFGH-JKMN
```

| Option | Meaning |
|---|---|
| `--receipt CODE` | Check that this receipt code is in the ledger, with an inclusion proof to the published root. Case, spaces and look-alike letters do not matter. |
| `--results SRC` | Published results (the JSON of `/api/results/POLL_ID`), as a file or URL, to compare with the recount. Without it, the `results` embedded in the transcript are used. If the transcript has none and its URL has the form `https://host/api/ledger/ID`, the results are fetched from `https://host/api/results/ID` (same host, same query). |
| `--checkpoint V` | A checkpoint digest (hexadecimal) or checkpoint text that you got from somewhere other than the server being checked. |
| `--strict` | A skipped check counts as a failure. |
| `--json` | Print the report as JSON. |

Exit code: `0` all checks passed (skipped checks do not fail unless `--strict`), `1` a check failed or the input could not be read, `2` wrong usage.

The only network access is the fetch of the URL you give and, for an application ledger URL that embeds no results, the results address on the same host. A file path makes no network access at all.

## Checks

| Check | What it does |
|---|---|
| Transcript format | `formatVersion` is 1 and the fields are present. Other versions are refused. |
| Published size | `size` equals the number of entries. |
| Entries | Each entry is a ballot of this poll (`poll` matches), none is repeated. |
| Receipt codes | Each listed `receipt` is the code of its entry's leaf hash. |
| Order | Entries are sorted by leaf hash, the published order. |
| Sequence numbers | Only when every entry carries `seq` (older ledgers; new entries do not): they run from 0 with no gap. SKIP otherwise. |
| Merkle root | The root recomputed from the entries equals the published root. |
| Checkpoint | With `--checkpoint`, the digest of `qohesion-checkpoint-v1 / poll / size / root` equals yours. The checkpoint is always printed. |
| Receipt | With `--receipt`, the entry is found and its inclusion proof reaches the published root. |
| Sealed ballots | When the counting key is published, every sealed entry opens (X25519, HKDF-SHA-256, AES-256-GCM). A ballot that was altered, or sealed to another key, fails the authentication tag. |
| Replaced ballots | `replaced` lists receipt codes that are entries of the ledger, each once, and not all of them. SKIP when the transcript has no `replaced` list. |
| Recount | Ballots are counted per question and option, leaving out the `replaced` ones (the number excluded is reported). An answer to an approval-voting question lists the approved options, joined by commas (empty for none): each option listed gets one count, and the ballots that list none are counted apart. |
| Totals | The recount equals the published results, option by option. When the results also give `blank` (ballots that approve no option, for approval-voting questions) and `ballots` (ballots counted), these are compared too. |

The report also prints the approval block when the transcript has one (rule, approvals of eligible, date, full digest of what was approved). It is information, not a check: the tool does not know what the digest should be.

A check that cannot run is reported as SKIP with the reason, for example no counting key published, no results given, no receipt given.

## What a PASS proves

- The entries listed are exactly the ones the published root commits to, in that order, and the size is right.
- Your receipt, if you gave it, is one of those entries.
- If the key is published: every sealed entry decrypts, so the published key is the key the ballots were sealed to, and none was altered after sealing.
- The totals shown by the application are what those ballots add up to, leaving out the ballots listed as replaced.

## What a PASS does not prove

- **The same transcript was shown to everyone.** A server can give different lists to different people. A root is only a commitment once somebody else holds a copy: compare the printed checkpoint (poll, size, root) and its digest with those of other voters, officers or an outside timestamp, or pass `--checkpoint`. Without that, a PASS shows internal consistency only.
- **Every ballot cast is in the list.** A ballot that never reached the ledger leaves no trace. A voter is protected by checking their own receipt (`--receipt`) against a checkpoint they trust.
- **The ballots come from eligible voters, once each.** The tool does not see the roll or the voter links. The roll code (ADR 0005, section 2) is a separate check.
- **Voters were not coerced, and the server did not see choices.** In this edition the server encrypts each ballot as it arrives, so it sees the choice at that moment (see the limits in ADR 0007).
- **Sealed ballots without a published key.** The root, receipts and order are checked, the count is not: the tool prints SKIP.
- **Which ballots are replaced.** For a poll where members can change their vote, the `replaced` list comes from the server. The tool checks that the list is consistent and that the totals follow from it. It cannot check that a replaced ballot really was replaced by a ballot of the same person: ballots are not tied to people. A server that listed extra ballots as replaced would shift the count, and the tool would pass it.
- **The approval digest.** It is shown, not verified against the poll's content.
- **Software.** It checks data, not the code that produced it. Read the tool (it is short) or write your own from ADR 0005.

## Transcript format (version 1)

```json
{
  "formatVersion": 1,
  "poll": "POLL_ID",
  "root": "<64 hex>",
  "size": 3,
  "countingKey": "QC-XXXX-...",
  "approval": { "rule": "majority", "approvals": 2, "eligible": 3, "at": "2026-11-27T15:00:00.000Z", "digest": "<64 hex>" },
  "replaced": ["WXYZ-WXYZ-WXYZ"],
  "results": { "status": "closed", "turnout": 3, "counts": {}, "questions": [] },
  "entries": [{ "receipt": "ABCD-EFGH-JKMN", "entry": "{\"v\":1,\"poll\":\"POLL_ID\",\"seq\":0,\"sealed\":\"...\"}" }]
}
```

`entry` is the exact text that was hashed (leaf hash `SHA-256(0x00 || UTF-8 text)`). `countingKey` is `null` when the poll is not sealed or does not publish it. `approval` is `null` when none is recorded. `replaced` is the sorted list of receipt codes of ballots replaced by a later ballot of the same person. `results` has the layout of `/api/results/POLL_ID` (`questions: [{ "id": "q1", "counts": { "option": n } }]`, or `counts` for the first question; an approval-voting question adds `"blank": n`, and `ballots` gives the ballots counted), or is `null` when the viewer may not see totals. Entries of older ledgers carry a `seq` number; new ones do not. The answers of an entry are `{"q1": "o2"}` for a choice and `{"q1": "o1,o3"}` for an approval-voting question, in the order of the options, with the empty text for no option approved ([ADR 0011](../../docs/adr/0011-voting-methods.md) section 8). A sealed entry holds the same JSON, padded to a block of 256 bytes or, for a poll whose ballots are longer, a multiple of 256 bytes.

## Development

```sh
npm ci
npm run typecheck
npm test
```

The tests build small transcripts with the ledger package and the web application's `seal.ts`, and cover a valid transcript, a tampered entry, a wrong root, a missing receipt, wrong totals, replaced ballots, embedded results and the approval block.
