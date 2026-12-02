# ADR 0011: Voting methods and polling modes

- Status: proposed on 2026-11-27. Step 1 is built in the test edition: the catalogue below as data, a public page that describes each method and its state, and a short description of the method on the builder and on the ballot. Step 2, approval voting, is built (section 8): the `multiple` question type, as the first question or as a later one, with sealed ballots, the count, the results, the recount by the verifier and the refusal of a threshold closing rule. No other counting method is built yet.
- Date: 2026-11-27
- Extends: [ADR 0003](0003-three-modes-one-engine.md) (modes), [ADR 0008](0008-verifiable-count-and-paged-voting.md) (verifiable count), [ADR 0010](0010-several-questions-per-poll.md) (question types and `config`)

## Context

A poll today has two question types: yes, no or abstain, and one choice among several. Both are counted the same way, by plurality: the answer with the most ballots leads. Closing rules (quorum, threshold) are set on top of that count.

The owner wants Qohesion to offer the methods studied in voting theory and used in political and opinion polling: first past the post, two rounds, grading and others. Each method is a different ballot shape and a different count. A method also changes what can be published, since some ballots identify their voter when shown one by one.

This ADR lists the methods in scope, says which parts of the engine each one touches, and sets the order of work. It also fixes how a method is described to voters, so that the same text appears when the poll is built, on the ballot and on the information page.

## Decision

### 1. A method is a ballot shape, a count, and a description

For each question, the method states:

| Part | Content |
|---|---|
| Ballot | What a voter fills in: one option, several options, a rank for each option, a grade for each option, points. |
| Count | A pure function from the list of ballots to a result, with its tie rule. It is tested without a database and can be re-run by anyone from the published ballots. |
| Result | What is shown: totals, rounds, a pairwise table, grade distributions. |
| Description | A name, a one-line summary, a plain explanation of how the winner is found, and its known limits. In French and English. |

A method has an identifier and a version. The poll stores the identifier and the version it was published with, as it stores the format of the ballot (ADR 0005). A method whose rules change gets a new version. A recount reads the version of the poll.

### 2. Catalogue

#### Decisions between options (one winner)

| Method | Ballot | Count | Notes |
|---|---|---|---|
| Yes, no, abstain | One of three answers | Totals; closing rules apply | Built. Default for a motion. |
| Plurality, first past the post | One option | The option with the most ballots leads. No majority is needed | Built, as one choice among several. Simple. A split among similar options can elect an option most voters rank low. |
| Majority threshold | One option | An option wins only if it has more than half of the ballots cast, or another set share. Otherwise the result is none | Not built as a result rule. Closing rules can already close a poll early when an option reaches a share of the roll. |
| Two rounds | One option in each round | If no option passes a share in round one, a second round opposes the two leading options, or those above a set share | Not built. A second poll linked to the first, with the roll carried over. |
| Approval | Any number of options, none included | The option approved by the most voters | Built, as the `multiple` question type (section 8). A threshold closing rule is refused. |
| Ranked choice, instant runoff | A rank for each option | The option with the fewest first choices is dropped and its ballots pass to their next choice, until one option has a majority | Not built. Result shown round by round. |
| Condorcet methods (Schulze, ranked pairs) | A rank for each option | Options are compared in pairs. An option that beats every other wins. Where no such option exists, a stated rule picks one | Not built. Result shown as a table of pairs. |
| Borda count | A rank for each option | Points by rank are added | Not built. Sensitive to the addition of similar options. |
| Score voting | A score for each option, on a numeric scale | The scores are added | Not built. |
| Grading, majority judgment | A grade for each option, on a verbal scale (for example Excellent to Reject) | The option with the best median grade wins. Ties are broken by removing the median grade and comparing again | Not built. The result is shown as a distribution of grades for each option. |
| STAR (score, then automatic runoff) | A score for each option | The two options with the highest total go to a runoff decided by the ballots that prefer one to the other | Not built. |
| Consent | Consent, objection or abstention | A proposal passes when no objection stands after discussion | Not built. Needs a discussion step. Part of the sociocratic mode of ADR 0003. |

#### Several winners

| Method | Ballot | Count | Notes |
|---|---|---|---|
| Block voting | N options | The N options with the most ballots win | Not built. Plurality with N seats. |
| Limited voting | Fewer options than seats | The options with the most ballots win | Not built. |
| Single transferable vote | A rank for each option | Quota, then transfers of surplus and of dropped options | Not built. For councils and boards. Count is long and needs a tested reference. |
| Proportional lists (D'Hondt, Sainte-Laguë) | One list | Seats by divisor | Not built. |

#### Allocation and opinion polling

| Mode | Ballot | Result | Notes |
|---|---|---|---|
| Points allocation, cumulative voting | A budget of points shared among options | Points added | Not built. Participatory budgeting. |
| Quadratic voting | Points with a cost that rises by the square | Points added | Not built. Needs a policy on identity (ADR 0003, assurance levels). |
| Rating scale (agreement scale) | One grade on a scale for each statement | Distribution for each statement | Not built. Opinion poll, no winner. |
| Free text, number | Text or a number | List or summary | Not built. The engine has both types. |

A poll that only measures opinion has no decision to take. Such a poll shows its distribution and does not name a winner.

### 3. What each method changes in the engine

1. **Question types.** `type` takes the values of the table: `single`, `yes-no` and `multiple` (approval) today, then `ranking`, `grades`, `points`. `config` holds the parameters (minimum and maximum selections, the grade scale, the number of seats, the points budget). No column is added (ADR 0010 section 1). Approval has no `config` yet: a ballot may approve any subset (section 8).
2. **Ballot content.** A ballot answer is a string today. It becomes a string, a list of ids, an ordered list or a map from option to grade. The canonical form is JSON with fixed key order, so that the same answers give the same bytes.
3. **Sealed length.** The plaintext is padded to a block of 256 bytes for the methods that fit. A ranking, a grade map or an approval ballot over many options can pass this. The block size is set for the poll from its maximum possible answer, so every ballot of a poll still has the same length. Built for approval (section 8).
4. **Count.** One pure function for each method in a package of its own, with the reference cases of the published literature as tests. `#totals` calls it by method identifier and version.
5. **Results.** Each method names the parts it displays. The results page and the published record show these parts and the description of the method.
6. **Closing rules.** A threshold of ballots for one option means something only for methods where an option past the threshold cannot be passed by another. With one answer per ballot, an option held by more than half of the roll cannot be passed. For other methods the rule is refused, as it is when a poll has several questions, and as it is for approval (section 8).

### 4. Publication and the risk of identifying a ballot

Publishing every ballot beside its receipt code lets anyone recount (ADR 0008). With a single choice, a ballot reveals one answer, and the order of the list does not tie it to a person.

With ranked or graded ballots and many options, the number of possible ballots is large. A voter who is told or paid to cast a given ranking can later find it in the published list, even without a name. This is the pattern attack.

Therefore:

- For `ranking`, `grades` and `points` questions with more than three options, publishing the list of ballots is off by default and shows this warning when turned on.
- The result is still checkable without the list: the ledger lists sealed entries and its root is published. A voter checks that their receipt code is in it.
- A count that is checkable without opening each ballot (a verifiable tally by mixing or homomorphic sums) is the audited scheme of ADR 0002. It is not part of this ADR.

### 5. Tie rules

Each method states its tie rule in its description and applies it in its count. The rule is never a draw unless the poll has chosen one. A draw is performed from a value published after the close, such as the ledger root, so that nobody can choose the outcome before the close. A tie that the rule cannot break is reported as a tie.

### 6. How a method is described

The same four items appear on the builder, the ballot and the information page:

1. **Name** and an icon.
2. **Summary**, one sentence about what a voter does.
3. **How the winner is found**, in steps.
4. **Limits**, in plain terms.

The builder offers each question type as a card with its summary. A card for a method that is not built yet is shown in the information page only, with the state "planned". The builder offers only built methods. The ballot shows the summary of the method of the question above its answers, and a link to the information page.

### 7. Order of work

1. The catalogue as data, the information page, the summaries on the builder and the ballot (built).
2. Approval voting: the `multiple` type end to end, with sealed ballots, counting, results, the closing-rule refusal. **Built** (section 8).
3. Grading (majority judgment) with a scale of 3 to 7 grades, and the grade distribution as a result.
4. Ranked choice (instant runoff) and a Condorcet method, with the table of rounds and of pairs, and the publication warning of section 4.
5. Two rounds: a poll that opens its second round from the first, with the roll carried over.
6. Several winners: block voting, then single transferable vote.
7. Opinion modes: rating scale, free text, number.

### 8. Approval voting as built

Step 2 of the order of work. The type is `multiple`, as section 3 names it. The method identifier of the catalogue and of the `/methods` page stays `approval`.

**Ballot.** A checkbox for each option, from two to twelve options, and one more checkbox, "None of these". The same question may be the first question of a poll, or any later one, next to `yes-no` and `single` questions. The options are written as for a choice question (text in each language, an icon and a colour for the first question).

**Approving no option.** Allowed, and never by omission.
- A ballot that approves no option is a ballot: it counts in the ballots cast and in the turnout, and adds to no option. The results state how many ballots approved none.
- The ballot asks for it on purpose. The paged flow does not leave a question until an option or "None of these" is ticked, the summary and the check page show "No option approved", and the one-page form posts `n_<question id>=1`. Ticking "None of these" clears the options, and ticking an option clears it. A form that carries both is refused (`approval_none_conflict`), and a form that carries neither is refused (`approval_unanswered`), so an empty form cannot be taken for a vote of none. A poll with several questions names the question that was left out.
- At the service, `castBallot` takes a list of option ids for the question. The empty list is the explicit answer of none. A question that is missing from the answers is not an answer.

**Stored answer.** One text for one subset: the ids of the approved options in the order of the options, joined by commas, and the empty text for none (`"o1,o3"`, `""`). An option id never holds a comma. Because the empty text is a legitimate answer, a poll that holds an approval question always stores its ballots as a record from question id to answer, even with one question.
- Readable entry: `{v:2, poll, answers:{q1:"o1,o3"}, nonce}`. Sealed entry: `{v:2, poll, sealed}`, the plaintext being the JSON `{"q1":"o1,o3"}`. Entries never carry the casting position `seq`: the entries are published in the order of their hashes, and a position inside each would give back the order of casting.
- The count refuses, for the whole poll, a sealed ballot whose approval answer is not written this way (an unknown id, an id twice, ids out of order). One subset has one text, so ballots and recounts compare as plain text.
- The `ballots.choice` column holds the record as JSON, as it does for a poll of several questions. A poll of one question that is not approval is unchanged: the bare option id, `v:1` entries.
- An approval question is always written to the `questions` column, even alone, and leaves the legacy `options` column empty. A build that does not know the type finds a question with no options and refuses every ballot, rather than reading it as a single choice.

**Sealed length.** The block is set from the poll. The longest possible answer of each question is computed from its type and options: the longest id for a choice, 7 bytes for yes-no, and for approval every option id with its commas. The longest ballot of the poll is the JSON of those answers. Up to 254 bytes, the block is the 256 bytes of ADR 0010 (a zero byte, a length byte, the text, zeros). Above that, the block is a multiple of 256 bytes: the byte `1`, two length bytes (big endian), the text, zeros. The size comes from the poll and never from the ballot, so an empty ballot and a ballot that approves everything have the same length. The limits of ADR 0010 (20 questions, 100 options in all) need 768 bytes at most. An earlier or shorter plaintext is read as before: a plaintext that starts with neither `0` nor `1` is an unpadded ballot of the first builds, whose option ids start with a letter. This answers open question 2 of ADR 0010.

**Count and results.** An option's count is the number of non-replaced ballots that approve it. A question holds `counts` for each option and `blank`, the ballots that approve none; the results also carry `ballots`, the ballots that count (one for each member, the last when a vote can change). The two are not a split of the ballots: one ballot adds to several options.
- Each bar is a share of the ballots cast, not of the sum of approvals, so the bars can add up to more than the whole. A share is never above 100 %.
- The line under the bars says "Ballots", not "Total", and gives the ballots that approved none.
- A tie for the most approvals is reported as a tie, as with a single choice. A poll where every ballot approved none says that no option was approved. A leader is marked only when one option holds the most approvals.
- The named list of answers and the published ballot list show the labels of the options approved, or "No option approved", for each question.
- The results pages show every question of a poll. Before this step they showed the first one.

**Closing rules.** `afterVotes` and `turnoutPercent` apply as before. `threshold` is refused for a poll whose first question is approval (`rules_not_for_approval`), and, as ADR 0010 sets, for a poll of several questions. A threshold ends the poll when one option holds more than half of the roll or a share of it. With one answer per ballot that settles the lead: an option held by more than half of the roll cannot be passed. With approval it does not: one option can pass the share early and another can still collect more approvals before the close, so the poll would end without settling who leads. The rule is refused rather than allowed with a changed meaning. `#closeIfRuleHolds` does not read counts for such a poll, as a second guard. A later step may add a rule that holds only when the lead can no longer change (the approvals of the leader against the approvals the others can still gain, counted over the roll that has not voted).

**Digest.** A poll that holds an approval question adds the `questions` field to the approved digest, as a poll of several questions does. A poll with a first question that is yes-no or single keeps its digest.

**Verifier.** The standalone verifier counts each id of an answer that lists several, and the ballots whose answer is empty. When the results carry `blank` and `ballots`, it compares them with its own recount. It opens the larger block.

**Not built.** A minimum and a maximum number of approvals (`config`, ADR 0010), which would make limited voting; icons and colours on the options of an approval question after the first (as for every later question); a rule that closes the poll once the lead is settled.

## Consequences

- A voter sees, before answering, which method decides the result and how.
- A new method is a set of data and one pure function with tests. The ballot, the sealing and the ledger are the same for every method.
- Methods with ranked or graded ballots carry a publication risk that the interface states.
- An approval ballot over n options has 2^n possible subsets. The published list of ballots can identify a voter in the way section 4 describes for ranked ballots, in a small roll or with many options. The text of the `/how` page on the list warns of rare combinations of answers; no builder warning is built for them yet (ADR 0010 section 4).

## Open questions

- Whether publishing the ballot list should be off by default for an approval question with more than three options (section 4), and the builder warning for combinations, which ADR 0010 section 4 plans and which counts `2^n` subsets for an approval question.
- A minimum and a maximum number of approvals, and whether a maximum of one option makes this a single choice with an extra "none".
- A closing rule that holds once the lead of an approval poll can no longer change.
- Which condorcet completion to offer first: Schulze or ranked pairs.
- The grade scales to ship: three, five and seven grades, with names in French and English.
- Whether the second round of a two-round poll keeps the roll of the first, or adds the people who did not vote.
- Whether a poll may mix methods between its questions. ADR 0010 allows it by type, and the closing rules would apply to the questions that support them.
- A policy on identity for quadratic voting, which needs one person to hold one budget.
