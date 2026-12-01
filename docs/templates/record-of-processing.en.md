# Record of processing: template for an organization using Qohesion

Draft template, not yet reviewed by counsel. It is not legal advice. Version in French: [record-of-processing.fr.md](record-of-processing.fr.md).

A record of processing is the organization's inventory of the personal information it holds, why, who receives it and for how long. The GDPR requires one in many cases (article 30). Quebec's private-sector privacy law requires governance rules for personal information, and an inventory is a usual part of them. Whether and how either applies is a question for counsel **[verify]**.

The records below are pre-filled with what Qohesion stores in the test edition at the time of writing. Check each against the installed version (`/version`) and against the settings of the polls in use. Replace each `[bracket]`. Delete what does not apply.

## 0. Organization

| Item | Answer |
|---|---|
| Controller (organization) | [legal name, address] |
| Person in charge of personal information protection | [name, role, contact] |
| Date of this record, and last review | [dates] |
| Qohesion version and edition | [for example 0.1.0, test edition] |
| Where the installation runs | [server or provider, city and country] |

## 1. Processors and recipients

| Party | Role | Information received | Location | Agreement |
|---|---|---|---|---|
| [hosting provider] | Hosts the server, the database file and backups | Everything on the server | [country] | [contract, terms] |
| [email provider, for example Brevo] | Delivers the emails of the application | Recipient address, message with a personal voting link, sender address | [country] | [contract, terms] |
| [backup storage] | Holds copies of the data folder | Database file and server secret | [country] | [contract, terms] |
| [other] | | | | |

The application calls no external service other than the email provider. Delete the email row if links are copied by hand.

## 2. Activity: voting and polls

| Field | Answer |
|---|---|
| Purpose | [for example: votes of the general assembly, consultations of members, elections] |
| Basis | [consent, legal obligation, legitimate interest, as counsel confirms] |
| People concerned | [members, voters] |
| Recipients | Administrators of the organization; the email provider (section 1); results audiences as set for each poll |
| Transfers outside Quebec or the European Economic Area | [none, or destination and safeguard] |
| Security measures | [see section 6] |

Information held:

| Information | Where | Who reads it | Retention |
|---|---|---|---|
| Email address | Roll entry, in clear text | Administrators. Others only as a poll's list of signatories shows it (in full, partly hidden or not shown) | [period] |
| Keyed fingerprint of the address | Roll entry | Application only | Same as the entry |
| Name, reference | Roll entry, only when the poll asks | Administrators in full. Others as the list of signatories shows it | [period] |
| Status, date added, day of voting, invitations and reminders sent | Roll entry | Administrators | [period] |
| Ballot | Ballots of the poll, plain or encrypted | Plain: the audience of the results. Encrypted: whoever holds the counting key, after the close | [period] |
| Link between ballot and roll entry | Present only in a poll that names voters | Administrators, and the audience that the poll chooses for named answers | Same as the ballot |
| Receipt code, ledger | Ledger of the poll | Anyone with the public results address, when the poll publishes it | Same as the ballot |

## 3. Activity: administration of the organization

| Field | Answer |
|---|---|
| Purpose | Access of owners and administrators; accountability between administrators |
| Basis | [legitimate interest, or as counsel confirms] |
| People concerned | Owners and administrators |
| Recipients | Owners and administrators |
| Transfers | [none, or destination] |

| Information | Where | Who reads it | Retention |
|---|---|---|---|
| Key label (may name a person), roles, creation and revocation dates | Keys | Owners | Until the organization is deleted |
| Key hash | Keys | Application only | Until the organization is deleted |
| Session: token hash, key, expiry | Sessions | Application only | 14 days, removed at the next sign-in after expiry |
| Poll history: time, key label, action, detail | History of each poll | Administrators | Until the poll or the organization is deleted |
| Governance record: time, kind, key label, detail | Governance log | Administrators | Until the organization is deleted |
| Approval requests and answers: key label, answer, time | Approvals | Administrators | Until the organization is deleted |

## 4. Activity: email delivery

| Field | Answer |
|---|---|
| Purpose | Sending each person a personal voting link and, where the poll allows it, a receipt code or a reminder |
| Basis | [as counsel confirms; anti-spam rules apply to electronic messages **[verify]**] |
| People concerned | People on a roll |
| Recipients | The email provider (section 1) |
| Retention at the provider | [period set in the provider's account] |

The messages carry no image and no tracking. Open and click tracking stay off at the provider.

## 5. Retention

| Data | Rule of the application | Rule of the organization |
|---|---|---|
| Sessions | Expire after 14 days | |
| Draft poll | Can be deleted, with its roll | [ ] |
| Poll after opening | Cannot be deleted alone. The roll only grows | [ ] |
| Cancelled poll | Ballots are deleted | [ ] |
| Organization | Deleting it deletes every poll, roll, ballot and history | [ ] |
| Backups | None made by the application | [period and place] |

The application has no automatic deletion other than sessions. The organization applies its own schedule.

## 6. Security measures

Pre-filled from the application:

- Administrator keys are shown once and stored as hashes.
- A poll can be sealed: ballots are encrypted on receipt and readable only with the counting key, which the server does not keep.
- Ballots enter an append-only ledger with a receipt code.
- The container runs without privileges, with a read-only file system.
- No external call except email, no telemetry, no external fonts or scripts.

By the organization:

- Access to the server: [who, how it is protected and logged].
- Backups of the database file and of the server secret: [where, how often, who can read them, restore tested on (date)].
- Keys of owners and administrators: [custody, at least two owners].
- Updates: [who applies them, how often].

## 7. Requests and incidents

- Requests of access, correction and withdrawal: [procedure and contact].
- Register of confidentiality incidents: [where kept]. Notification of the Commission d'accès à l'information and of the people concerned when there is a risk of serious injury **[verify the rule and delays]**.

---

Licence: CC BY 4.0. Copy and adapt with credit ([LICENSING.md](../../LICENSING.md)).
