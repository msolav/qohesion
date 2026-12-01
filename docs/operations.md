# Operations guide

For the people who run a Qohesion installation: install, domain, email, backups, updates. French version: [operations.fr.md](operations.fr.md).

Status: alpha. This guide describes what exists today. Planned features are named as planned, with their issue. Nothing here replaces the [install guide](install.md), which holds the server, firewall and DNS steps.

## What is running

| Part | What it is | Data |
|---|---|---|
| `web` | The application: one Node.js process | None in the standard build. In the test edition ([ADR 0007](adr/0007-test-edition-and-results-visibility.md)), a SQLite file and a server secret in the `/data` volume |
| `caddy` (optional) | HTTPS in front of `web`, certificates by itself | Certificates in the `caddy-data` volume |

The standard build shows the ballot screen preview and records nothing. The test edition holds organizations, polls, rolls and ballots. Its ballots are stored without encryption unless a poll is sealed, and it is not for decisions that need an audited secret ballot. [ADR 0001](adr/0001-stack-and-deployment.md) names PostgreSQL as the datastore. The current build does not use it.

Commands below assume the test edition with Caddy. Drop `-f compose.test-edition.yml` for the standard build and `--profile https` when Caddy is not used. Every command runs in the folder that holds `compose.yml`.

## Install

1. Prepare the server, firewall and DNS as in [install.md, "Fresh server"](install.md).
2. Write `.env` with `ORIGIN`, `QOHESION_DOMAIN` and, for email, the variables of the "Email" section below.
3. Start:

   ```sh
   QOHESION_COMMIT=$(git rev-parse HEAD) docker compose -f compose.yml -f compose.test-edition.yml --profile https up -d --build
   ```

4. Check `https://<domain>/version`.
5. Create the organization at `https://<domain>/start`. The first key is shown once. Keep it.
6. Create a second owner key and keep it elsewhere. A lost key cannot be recovered.

## Domain

- The domain is set in two variables of `.env`: `QOHESION_DOMAIN` (the name alone, read by Caddy) and `ORIGIN` (the same name with `https://`, read by the application). Form submissions are refused when `ORIGIN` does not match the address the browser uses.
- DNS: an `A` record (and `AAAA` if the server has IPv6) from the name to the server. Caddy requests the certificate at its first start and renews it by itself. Ports 80 and 443 must stay open, since both certificate issuance and renewal use them.
- To change the domain: update both variables, point DNS at the server, then run the start command again. Personal voting links already sent contain the old domain. The old name must keep reaching the installation until the polls that use those links have closed.
- A certificate failure shows in `docker compose --profile https logs caddy`. The usual cause is DNS that does not yet point at the server, or a closed port 80.

## Email

### What the application does

- Email is optional. Without a provider key, no message is sent, and administrators copy personal voting links by hand.
- The application sends through Brevo's API. The key is the variable `QOHESION_BREVO_API_KEY`, and the sender address is `QOHESION_MAIL_FROM`. Both go in `.env`. The key is never shown on a screen and never stored in the database.
- The sender address must belong to a domain that is authenticated at the provider. The default (`noreply@qohesion.app`) is the project's own address. An installation sets its own.
- The SMTP adapter described in [ADR 0003](adr/0003-three-modes-one-engine.md) for self-hosted installations is not built. A Resend transport exists in the email package, and the application does not use it.
- A daily budget guard limits sending to 300 messages a day and keeps 50 of them for service messages, as on Brevo's free plan.
- Messages carry no image and no tracking. Open and click tracking must stay switched off at the provider. Some providers add a tracking image or wrap links when it is on.
- Some mailbox providers file the messages as junk (the roll marks Outlook.com, Hotmail, Yahoo, AOL, GMX, iCloud and others). The administrator then asks the person to check junk, or sends the link another way.

### DNS records for the sending domain

Records go at the DNS provider of the sender's domain (`example.org` below). The provider's account shows the exact names and values. No secret is involved: all are public DNS records.

| Record | Type and name | What it does |
|---|---|---|
| Domain verification | `TXT` at the domain, with the value the provider shows | Proves that the domain belongs to the account |
| DKIM | Two `CNAME` records under `_domainkey`, with the names and values the provider shows. The project's test message was signed with selector `brevo1` | Signs each message so that receivers can tell it was not altered and comes from the domain |
| DMARC | `TXT` at `_dmarc.example.org`, for example `v=DMARC1; p=none; rua=mailto:<address for reports>` | Tells receivers what to do with a message that fails the checks, and where to send aggregate reports |
| SPF | `TXT` at the domain, only if the provider's instructions for the account show one | Lists the servers allowed to send for the domain |

Notes from the project's own tests ([ADR 0003](adr/0003-three-modes-one-engine.md), section 9):

- DKIM passed with the sending domain as signing domain, and DMARC passed.
- SPF passed for the provider's own bounce domain. That domain is not the From domain, which DMARC allows when DKIM passes and aligns. A message therefore passes DMARC through DKIM.
- A name can carry one SPF `TXT` record only. When the domain already has one (for example for a mailbox provider), merge the entries into that record. Two SPF records break SPF.
- The DMARC policy starts at `p=none`: reports are collected and nothing is rejected. A stricter policy (`quarantine`, `reject`) comes only after the reports show that every legitimate sender of the domain passes.
- Aggregate reports are sent to the `rua` address. The provider can receive them. An address at the organization works as well.

### Checking the setup

1. Send one test message to an address that the organization controls, with `scripts/send-test-email.mjs`. The key is read from the environment, never typed in a chat. The top of the script lists the variables.
2. Download the received message as an `.eml` file.
3. Run `python3 -I scripts/inspect-eml.py message.eml`. The script prints the authentication results and the signing domain. It exits with an error on a failed DKIM or DMARC check, a tracking image, a provider footer or a wrapped link.
4. Test inbox placement with Gmail and Outlook addresses before a real poll.

## Backups

What to keep, and why:

| Item | Where | Why |
|---|---|---|
| `qohesion.sqlite` and `secret` | `/data` of the `test-edition-data` volume | The database holds organizations, polls, rolls, ballots, ledger, history and sessions. The secret derives personal voting links and address fingerprints. Without the secret, links stop working |
| `.env` | The install folder | Domain and email key |
| Administrator keys | Held by each person | Shown once. The server keeps only a hash |
| Counting key or shares of a sealed poll | Held by administrators | Shown once. The server does not keep it. A lost key means the ballots of that poll cannot be counted |

The last two are not in any backup, by design.

### Make a backup

The application is stopped for a few seconds, so that the SQLite file and its journal are copied in a consistent state. Voters cannot reach the application meanwhile. Choose a time when no poll closes.

```sh
umask 077
mkdir -p backups
docker compose -f compose.yml -f compose.test-edition.yml stop web
docker compose -f compose.yml -f compose.test-edition.yml run --rm --no-deps -T --entrypoint tar web czf - -C /data . > backups/qohesion-$(date +%F).tgz
docker compose -f compose.yml -f compose.test-edition.yml start web
```

Then check the file: `tar tzf backups/qohesion-<date>.tgz` lists `./qohesion.sqlite` and `./secret`.

When to back up: before each update, before a poll opens, after it closes, and on a regular schedule chosen by the organization (a daily copy is a common choice). No scheduled backup exists in the application. A scheduler such as `cron` on the server runs the commands above.

The file contains voters' email addresses and the server secret. Copy it off the server, encrypted with a tool the organization already uses (for example `gpg` or `age`), and limit who can read it as for the member list. A backup that was never restored is not known to work: restore one on a spare machine at least once.

### Restore

1. Stop the application:

   ```sh
   docker compose -f compose.yml -f compose.test-edition.yml stop web
   ```

2. Replace the data with the backup. The command deletes the current database and secret first, including the journal files, so that a database is never paired with a journal that does not belong to it:

   ```sh
   docker compose -f compose.yml -f compose.test-edition.yml run --rm --no-deps -T --entrypoint sh web -c 'rm -f /data/qohesion.sqlite /data/qohesion.sqlite-wal /data/qohesion.sqlite-shm /data/secret && tar xzf - -C /data' < backups/qohesion-<date>.tgz
   ```

3. Start it: `docker compose -f compose.yml -f compose.test-edition.yml start web`.
4. Check `/version` and sign in with an administrator key.

To move to another server, install as above, restore the same way, copy `.env`, and point DNS at the new server.

## Updates

The `update` command (`qohesion update --to X.Y.Z`) is planned and does not exist yet ([ADR 0004](adr/0004-versioning-and-updates.md), issue #78). Planned: assess the move, refuse a downgrade, back up, apply ordered migrations, check the new version starts, restore on failure.

What exists today, by hand:

1. Read [CHANGELOG.md](../CHANGELOG.md), including the "Upgrade notes" of every version between the installed one and the target. While the major version is 0, any minor version can change behaviour or stored data. Only the latest minor version receives fixes.
2. Back up (section above). Do not skip it: no automatic backup exists.
3. Download the target version (a Git tag such as `v0.2.0`) and enter its folder, or check out the tag in the existing clone: `git fetch --tags && git checkout v0.2.0`.
4. Build and start:

   ```sh
   QOHESION_VERSION=$(cat VERSION) QOHESION_COMMIT=$(git rev-parse HEAD) docker compose -f compose.yml -f compose.test-edition.yml --profile https up -d --build
   ```

5. Check `/version`: the version and commit are the target's.

What the application does by itself at start: the test edition adds missing columns to its SQLite file. It does not take a backup, assess the move, refuse a downgrade or restore on failure.

The way back is to restore the backup taken in step 2 and start the previous version. Database changes are not reversed, and an older build can fail on a database that a newer build changed. The order is therefore:

1. Stop the application and restore the backup (steps 1 and 2 of "Restore").
2. Check out the previous tag: `git checkout v0.1.0`.
3. Run the command of step 4 again, with `QOHESION_VERSION=$(cat VERSION)` read from that tag.

There is no `latest` tag. Published images for each release are planned (issue #76, registry name to be confirmed). Until then, the image is built from the tagged source, as in step 4.

## Routine checks

- `docker compose -f compose.yml -f compose.test-edition.yml --profile https ps` shows each service. `web` reports `healthy` when `/version` answers.
- `docker compose ... logs web` and `docker compose ... logs caddy` show recent output.
- Disk space: the SQLite file and the `backups/` folder grow with use.
- Certificates: Caddy renews by itself. Check the expiry date shown by a browser once a quarter.
- Email: send a test message (see "Checking the setup") after any DNS or provider change.

## Not available yet

| Missing | Reference |
|---|---|
| `qohesion update` command | [ADR 0004](adr/0004-versioning-and-updates.md), issue #78 |
| Published container images | Issue #76 |
| SMTP sending for self-hosted installations | [ADR 0003](adr/0003-three-modes-one-engine.md), issue #8 |
| Scheduled backups and a backup command | Issue #35 (backups, restore and upgrade procedure) |
| Automatic deletion of old data (retention) | Sessions only. See the [templates](templates/README.md) for the organization's own schedule |
| A database service (PostgreSQL) | [ADR 0001](adr/0001-stack-and-deployment.md) |

## Licence

This guide is published under CC BY-SA 4.0 (see [LICENSING.md](../LICENSING.md)).
