# Install with Docker Compose

Status: alpha. The standard build contains the ballot screen preview and the version information. It records no ballot, stores no data and sends no email, so there is nothing to back up. The test edition ([ADR 0007](adr/0007-test-edition-and-results-visibility.md)) holds organizations, polls, rolls and ballots in a SQLite file, and is not for decisions that need an audited secret ballot. The instructions below describe how the application is run, and will grow with it. Day-to-day operation (backups, updates, email) is in the [operations guide](operations.md) ([français](operations.fr.md)).

## Requirements

- A server with Docker Engine 24 or later and the Compose plugin.
- A public address for the installation (for example `https://vote.example.org`) that reaches the server through an HTTPS reverse proxy. The application itself speaks HTTP on port 3000 and listens on `127.0.0.1` only. The Compose file includes Caddy as an optional proxy with automatic HTTPS (see "Fresh server" below). Any other proxy works if it forwards to `127.0.0.1:3000`.

## Steps

1. Download the source at the version to install (a Git tag such as `v0.1.0`), or clone the repository and check out the tag.
2. Build and start the application, giving its public address:

   ```sh
   ORIGIN=https://vote.example.org QOHESION_COMMIT=$(git rev-parse HEAD) docker compose up -d --build
   ```

   `ORIGIN` is required. Form submissions are refused without it, because the application checks that they come from its own address.
3. Point the HTTPS reverse proxy at `127.0.0.1:3000`, or use the included Caddy service ("Fresh server" below).
4. Check the installation: `https://vote.example.org/version` returns the version, release channel, commit and build date as JSON.

## Fresh server (VPS with automatic HTTPS)

This path starts from an empty server and ends with the application at its own domain name, with a certificate that Caddy gets and renews by itself. It uses the `https` profile of [compose.yml](../compose.yml). Without that profile, Compose starts the application alone, as in "Steps" above.

### Size

Sizing is not measured yet, and the figures below are estimates to be replaced by measurements. The application is one Node.js process with a SQLite file, and no separate database server.

| Resource | Starting point | Reason |
|---|---|---|
| Memory | 2 GB | Building the image needs more memory than running it. With 1 GB, add swap or build elsewhere. |
| CPU | 1 vCPU | One process. |
| Disk | 20 GB | The image, the build cache, the SQLite file and local backups. |

### Firewall

Allow inbound traffic on these ports only:

| Port | Protocol | Use |
|---|---|---|
| 22 | TCP | SSH, from known addresses where possible |
| 80 | TCP | Certificate issuance and redirect to HTTPS |
| 443 | TCP and UDP | HTTPS (UDP for HTTP/3) |

The application listens on `127.0.0.1:3000` and is not reachable from outside. Docker adds its own firewall rules for published ports and these bypass tools such as `ufw`. Only the Caddy ports are published for the network, so the table above is the whole exposure. Check it from another machine after the first start.

### DNS

1. Choose a domain name for the installation, for example `vote.example.org`.
2. At the DNS provider, add an `A` record from that name to the server's IPv4 address, and an `AAAA` record to its IPv6 address if the server has one.
3. If the provider offers a proxy in front of the record (Cloudflare calls it the orange cloud), set the record to "DNS only" while the first certificate is issued.
4. Wait until `dig +short vote.example.org` returns the server's address. Caddy asks for the certificate at its first start. If DNS is not ready, the request fails and Caddy retries later.

### Steps

1. Create the server with a current Linux distribution, key-based SSH login and security updates enabled. Apply the firewall above.
2. Install Docker Engine and the Compose plugin, following [Docker's instructions](https://docs.docker.com/engine/install/) for the distribution.
3. Download the source at the version to install (a Git tag such as `v0.1.0`) and enter the folder.
4. Create a file named `.env` in that folder. Compose reads it by itself, and Git ignores it.

   ```sh
   ORIGIN=https://vote.example.org
   QOHESION_DOMAIN=vote.example.org
   ```

   `QOHESION_DOMAIN` is the domain name alone, with no `https://`. `ORIGIN` is the same name with `https://`. Without `QOHESION_DOMAIN`, Caddy serves `localhost` with a certificate that browsers do not trust.
5. Start the application with Caddy:

   ```sh
   QOHESION_COMMIT=$(git rev-parse HEAD) docker compose --profile https up -d --build
   ```

   To run the test edition, with its data volume, add the second file:

   ```sh
   QOHESION_COMMIT=$(git rev-parse HEAD) docker compose -f compose.yml -f compose.test-edition.yml --profile https up -d --build
   ```
6. Check `https://vote.example.org/version`. It returns the version as JSON, over HTTPS, with a valid certificate. If it does not, read the logs with `docker compose --profile https logs caddy`.
7. Set up backups before real use (next section).

Every later `docker compose` command on this server needs the same `--profile https` (and the same `-f` files), or Compose leaves Caddy out of the command.

### What lives in volumes

| Volume | Holds | Created by | Loss means |
|---|---|---|---|
| `test-edition-data` (test edition only) | `qohesion.sqlite` (organizations, polls, rolls, ballots, ledger, history, sessions) and `secret` (the server secret) | `compose.test-edition.yml` | Everything of the test edition is gone. Without `secret`, personal voting links stop working. |
| `caddy-data` | Certificates and the account key at the certificate authority | `compose.yml` | New certificates are requested at the next start. Certificate authorities limit how many a domain can request. |
| `caddy-config` | Caddy's saved configuration | `compose.yml` | Nothing important. It is rebuilt. |

Deleting a volume (`docker compose down -v`) erases it. `docker compose down` without `-v` keeps volumes.

### What to back up and keep apart

- The database file and the server secret, together, in a single copy of the data volume. Both are needed: the secret derives the personal voting links and the address fingerprints. Procedure in the [operations guide](operations.md).
- Administrator keys. A key is shown once at creation, and the server keeps only its hash. A lost key cannot be recovered. An owner makes a new one.
- The counting key of a sealed poll. It is shown once and the server does not keep it, so no backup holds it. A lost counting key means the ballots of that poll can never be counted. Each holder keeps their share or key in a password manager or on paper.
- The `.env` file, which holds the domain and any email key.

Backups contain voters' email addresses and the server secret. Keep them off the server, encrypted, with the access limits the organization applies to its member list.

## Choosing and changing the version

The image is tagged with the exact version (`qohesion:0.1.0`). `compose.yml` reads the tag from `QOHESION_VERSION`, with `0.1.0` as the default, so set `QOHESION_VERSION=$(cat VERSION)` when running it. There is no `latest` tag during alpha, so that an installation never moves to a new version without a decision. Published images for each release are planned, with the exact version tag and `edge` ([ADR 0004](adr/0004-versioning-and-updates.md), issue #76). The registry name is still to be confirmed, so the image is built from source for now.

To change the version: back up the data, check out the new tag, and run step 2 again. The update command (backup, ordered migrations, restore on failure) is planned and does not exist yet (issue #78). Until it exists, the test edition adds missing columns to its SQLite file when the application starts. Nothing takes a backup first, refuses a downgrade or restores on failure. The way back is to restore the backup and start the previous version. The steps are in the [operations guide](operations.md).

## What the container does

- Runs as the unprivileged user `node`, with a read-only file system, no Linux capabilities and `no-new-privileges`.
- Makes no network call other than answering requests: no external fonts, scripts or telemetry.
- Reports its health at `/version`; Docker marks it unhealthy after three failed checks.

## Licence note

The application is licensed under the AGPL-3.0-or-later. A modified version that is offered to users over a network must offer those users its source code. The footer of each page links to the source for this reason. If the code is changed, set `QOHESION_SOURCE_URL` to the address (https) where the changed source is published; the link then points there. Without it, the link points to the upstream repository.
