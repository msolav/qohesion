# Privacy impact assessment: template for an organization using Qohesion

Draft template, not yet reviewed by counsel. It is not legal advice. Version in French: [privacy-impact-assessment.fr.md](privacy-impact-assessment.fr.md).

Quebec's private-sector privacy law (as amended by Law 25) calls this document an *évaluation des facteurs relatifs à la vie privée* (EFVP). The GDPR calls it a data protection impact assessment (DPIA, article 35). Whether and when either is required for a given organization is a question for counsel **[verify]**. The structure below suits both.

## How to use

1. Copy this file. Replace each `[bracket]` with the organization's own answer.
2. Rows marked "pre-filled" describe what Qohesion stores in the test edition at the time of writing. Check each against the installed version (`/version`) and against the poll settings in use. Delete what does not apply, add what does.
3. Keep the completed copy with the organization's records. Review it when the version, the hosting, the email provider or the kind of polls changes.

The organization that installs Qohesion is the controller. The Qohesion project does not receive the data of an installation ([privacy.md](../privacy.md)).

## 1. Project

| Item | Answer |
|---|---|
| Organization | [legal name] |
| Person in charge of personal information protection | [name, role, contact] |
| Author of this assessment and date | [name, date] |
| Qohesion version and edition | [for example 0.1.0, test edition] |
| Hosting | [own server or provider, city and country] |
| Email provider | [name, country of processing; "none" if links are copied by hand] |
| Purposes | [for example: binding votes of the general assembly, consultations of members, elections of the board] |
| People concerned | [members, voters, administrators; approximate number] |
| Polls planned in the next 12 months | [number and kinds] |
| Legal framework of the votes | [statute, by-laws, rules of assembly; whether an electronic vote is allowed for each decision] |

## 2. Personal information (pre-filled)

| Information | Held in the application | Needed for | Kept until |
|---|---|---|---|
| Email address of each person on a roll | Roll entry, in clear text | Sending the personal voting link, recognizing the voter | [until the organization is deleted, or as decided] |
| Keyed fingerprint of the address | Roll entry | Counting each person once without comparing clear addresses | Same as the entry |
| Name and reference (door number, member number) | Roll entry, only when the poll asks for them (not asked, optional or required) | [stated purpose, for example verifying membership] | Same as the entry |
| Status, date added, day of voting, number and time of invitations and reminders | Roll entry | Showing who has voted (never the choice), avoiding repeated messages | Same as the entry |
| Ballot (choice, or encrypted ballot) | Ballots of the poll | The count | Until the poll or the organization is deleted |
| Link between a ballot and a roll entry | Present only in a poll that names voters | Showing who gave which answer, where the poll is configured that way | Same as the ballot |
| Receipt code | Ledger | Checking later that a ballot is in the count | Same as the ballot |
| Poll history: time, acting key label, action, detail | History of the poll | Accountability of administrators | Until the poll or the organization is deleted |
| Governance record and approvals: time, key label, answer | Organization | Accountability between administrators | Until the organization is deleted |
| Key labels, roles, creation and revocation dates | Keys | Access of owners and administrators. The label may name a person | Until the organization is deleted |
| Session: hash of a token, key, expiry | Sessions | Keeping an administrator signed in | 14 days, removed at the next sign-in after expiry |
| Language choice | Functional cookie | Displaying the chosen language | Browser setting |

Information that Qohesion does not store: IP addresses with ballots (see [threat-model.md](../threat-model.md)), analytics, advertising identifiers. Server and proxy logs belong to the organization's hosting: [describe what they record and for how long].

Add any information collected outside the application (spreadsheets, mailing lists, minutes): [list].

## 3. Flows

| Step | Description | Pre-filled facts |
|---|---|---|
| Collection | How addresses reach the roll | An administrator enters them, or a person adds an address on a join page (optional access code, optional list of allowed domains). |
| Use | What is done with them | Personal voting links are sent. The roll shows a status for each address. |
| Disclosure | Who else receives information | The email provider receives the recipient address and the message (which holds a personal link). Nobody else, as no external service is called other than email. |
| Location | Where the data sits and travels | Database file and server secret on the organization's server. Email provider: [location]. |
| Outside Quebec | Transfers | [yes or no; if yes, the assessment of the destination] |
| Backups | Copies | [where, how long, who can read them; see the operations guide] |
| End | Deletion | A draft poll can be deleted. A roll only grows after opening. Cancelling a poll deletes its ballots. Deleting the organization deletes every poll, roll, ballot and history. There is no automatic deletion except sessions. |

## 4. Necessity and proportion

For each item of section 2, answer:

- Why is it needed for the stated purpose? [answer]
- Could the purpose be met with less (a roll without names, a secret poll with no identity asked, fewer days of retention)? [answer]
- Is each optional item (name, reference, receipt by email, published ballot list) switched on only where needed? [answer]
- Are the people informed, before collection, of the purposes, the recipients and their rights? Where? [privacy policy, ballot rules page, invitation]

## 5. Risks

Rate each risk before and after measures: likelihood (low, medium, high), severity for the person (low, medium, high). "Measures in Qohesion" are pre-filled; check them against the installed version and the settings of each poll.

| Risk | Measures in Qohesion | Measures by the organization | Likelihood | Severity | Residual |
|---|---|---|---|---|---|
| An administrator learns how a member voted | A poll can be fully anonymous (no record of who voted), or secret with answers kept apart from the roll. A poll can be sealed: ballots are encrypted on receipt and read only with the counting key | [who is administrator, how many, whether approvals are on] | [ ] | [ ] | [ ] |
| A named poll or a published ballot list reveals a choice | The ballot states the setting before voting. Ranked or graded ballots published one by one can identify a voter ([ADR 0011](../adr/0011-voting-methods.md)) | [choice of setting for each poll] | [ ] | [ ] | [ ] |
| Live results reveal a choice in a small group | Live results are a poll setting, fixed at opening and stated on the ballot. The builder warns for a small roll | [minimum roll size accepted] | [ ] | [ ] | [ ] |
| The operator of the server reads the database | Sealed polls keep ballots unreadable without the counting key. Keys are stored as hashes | [who has server access, how it is logged] | [ ] | [ ] | [ ] |
| A personal voting link is passed on or stolen | A link belongs to one roll entry and one poll, and is derived from the server secret | [how links are sent, reminders to members] | [ ] | [ ] | [ ] |
| A member's mailbox is compromised | None beyond the link. Email is the identity of the member | [second check, if any] | [ ] | [ ] | [ ] |
| The email provider mishandles messages | Messages hold no image and no tracking. Provider settings must keep open and click tracking off | [provider, contract, location] | [ ] | [ ] | [ ] |
| An administrator key is lost or leaked | Keys are shown once and stored as hashes. An owner can revoke a key. Sessions end after 14 days | [key custody, minimum of two owners] | [ ] | [ ] | [ ] |
| The server secret or the database is lost | None in the application | [backup of both, tested restore; see the operations guide] | [ ] | [ ] | [ ] |
| Addresses are added late or without right | Late additions are marked and recorded in the history. The roll is part of the content that other administrators approve before a poll is published, where the organization turned approvals on | [rule chosen] | [ ] | [ ] | [ ] |
| Information is kept longer than needed | No automatic deletion beyond sessions | [retention schedule and who applies it] | [ ] | [ ] | [ ] |
| Unauthorized people are added through a join page | Access code and allowed domains can narrow joining. Joining is rate-limited | [settings used] | [ ] | [ ] | [ ] |
| [Other risk] | | | | | |

## 6. Rights and requests

The organization answers requests to access, correct or withdraw information. For each right, record the procedure and who handles it.

| Right | Procedure of the organization |
|---|---|
| Access to information held | [how a member asks, within what time, how the answer is produced] |
| Correction | [procedure] |
| Withdrawal of an address or consent | [procedure. After a poll opens, the roll only grows in the application: state how a withdrawal is handled] |
| Erasure or de-indexing | [procedure, and how it interacts with a verifiable count; see [privacy.md](../privacy.md)] |
| Complaint | [contact of the person in charge; the Commission d'accès à l'information du Québec] |

Check which of these the installed version supports. [privacy.md](../privacy.md) lists design intentions, not delivered features.

## 7. Incidents

- Register of confidentiality incidents: [where kept].
- When an incident presents a risk of serious injury, the organization notifies the Commission d'accès à l'information and the people concerned **[verify the rule and delays]**. Under the GDPR, the authority is notified within 72 hours when required (article 33).
- Contact for the hosting provider and the email provider: [contacts].

## 8. Conclusion

| Item | Answer |
|---|---|
| Residual risks accepted | [list] |
| Measures still to put in place, with owner and date | [list] |
| Decision | [proceed, proceed with conditions, do not proceed] |
| Approved by | [name, role, date] |
| Next review | [date, or event that triggers it] |

## Annexes

- Record of processing: [record-of-processing.en.md](record-of-processing.en.md).
- Privacy policy of the organization: [link or file].
- Threat model of the software: [threat-model.md](../threat-model.md).

---

Licence: CC BY 4.0. Copy and adapt with credit ([LICENSING.md](../../LICENSING.md)).
