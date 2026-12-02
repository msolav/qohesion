# Verifying a poll

Anyone can re-check a poll that publishes its count, without trusting the server, with the standalone verifier in [`packages/verifier`](../packages/verifier/README.md).

1. Download the ledger of the poll (`/api/ledger/POLL_ID`) or give its address to the tool.
2. Run `qohesion-verify <ledger.json | URL> --receipt YOUR-CODE`.
3. Read the report: each check is PASS, FAIL or SKIP. The exit code is 0 when nothing failed.

The tool recomputes the Merkle root from the entries, checks that your receipt is in the ledger, opens the sealed ballots with the published counting key, recounts them (leaving out ballots listed as replaced by a later ballot of the same person), and compares the result with the totals published in the same file. For an approval-voting question, each ballot lists the options it approves and each option is counted once for every ballot that lists it; the ballots that list none are counted apart. It also prints how the poll was approved. The formats are in [ADR 0005](adr/0005-verification-formats.md) and [ADR 0008](adr/0008-verifiable-count-and-paged-voting.md).

A PASS shows that the list, the root and the count agree. It does not show that other people were given the same list: compare the checkpoint the tool prints with those of other participants. It also takes the server's word on which ballots were replaced. The README of the verifier lists what a PASS proves and what it does not.
