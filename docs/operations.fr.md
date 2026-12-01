# Guide d’exploitation

Pour les personnes qui exploitent une installation de Qohesion: installation, domaine, courriel, copies de sauvegarde, mises à jour. Version anglaise: [operations.md](operations.md).

Statut: alpha. Ce guide décrit ce qui existe aujourd’hui. Les fonctions prévues sont nommées comme prévues, avec leur ticket. Rien ici ne remplace le [guide d’installation](install.md) (en anglais), qui contient les étapes du serveur, du coupe-feu et du DNS.

## Ce qui fonctionne

| Élément | Ce que c’est | Données |
|---|---|---|
| `web` | L’application: un processus Node.js | Aucune dans la version standard. Dans l’édition d’essai ([ADR 0007](adr/0007-test-edition-and-results-visibility.md)), un fichier SQLite et un secret du serveur dans le volume `/data` |
| `caddy` (facultatif) | HTTPS devant `web`, certificats obtenus automatiquement | Certificats dans le volume `caddy-data` |

La version standard affiche l’aperçu du bulletin de vote et n’enregistre rien. L’édition d’essai conserve des organisations, des scrutins, des listes des votants et des bulletins. Ses bulletins sont stockés sans chiffrement, sauf si le scrutin est chiffré, et elle ne convient pas aux décisions qui exigent un scrutin secret audité. L’[ADR 0001](adr/0001-stack-and-deployment.md) nomme PostgreSQL comme base de données. La version actuelle ne l’utilise pas.

Les commandes ci-dessous supposent l’édition d’essai avec Caddy. Retirer `-f compose.test-edition.yml` pour la version standard, et `--profile https` quand Caddy n’est pas utilisé. Chaque commande s’exécute dans le dossier qui contient `compose.yml`.

## Installation

1. Préparer le serveur, le coupe-feu et le DNS comme dans [install.md, « Fresh server »](install.md).
2. Écrire le fichier `.env` avec `ORIGIN`, `QOHESION_DOMAIN` et, pour le courriel, les variables de la section « Courriel » ci-dessous.
3. Démarrer:

   ```sh
   QOHESION_COMMIT=$(git rev-parse HEAD) docker compose -f compose.yml -f compose.test-edition.yml --profile https up -d --build
   ```

4. Vérifier `https://<domaine>/version`.
5. Créer l’organisation à `https://<domaine>/start`. La première clé est affichée une seule fois. La conserver.
6. Créer une deuxième clé de titulaire du compte et la conserver ailleurs. Une clé perdue ne peut pas être récupérée.

## Domaine

- Le domaine se règle dans deux variables de `.env`: `QOHESION_DOMAIN` (le nom seul, lu par Caddy) et `ORIGIN` (le même nom précédé de `https://`, lu par l’application). Les envois de formulaires sont refusés quand `ORIGIN` ne correspond pas à l’adresse utilisée par le navigateur.
- DNS: un enregistrement `A` (et `AAAA` si le serveur a de l’IPv6) du nom vers le serveur. Caddy demande le certificat à son premier démarrage et le renouvelle seul. Les ports 80 et 443 doivent rester ouverts, car l’émission et le renouvellement du certificat les utilisent.
- Pour changer de domaine: modifier les deux variables, faire pointer le DNS vers le serveur, puis relancer la commande de démarrage. Les liens de vote personnels déjà envoyés contiennent l’ancien domaine. L’ancien nom doit continuer à joindre l’installation jusqu’à la clôture des scrutins qui utilisent ces liens.
- Un échec de certificat apparaît dans `docker compose --profile https logs caddy`. La cause habituelle est un DNS qui ne pointe pas encore vers le serveur, ou un port 80 fermé.

## Courriel

### Ce que fait l’application

- Le courriel est facultatif. Sans clé de fournisseur, aucun message n’est envoyé, et les administrateurs et administratrices copient les liens de vote personnels à la main.
- L’application envoie par l’API de Brevo. La clé est la variable `QOHESION_BREVO_API_KEY`, et l’adresse de l’expéditeur est `QOHESION_MAIL_FROM`. Les deux vont dans `.env`. La clé n’est jamais affichée à l’écran ni stockée dans la base de données.
- L’adresse de l’expéditeur doit appartenir à un domaine authentifié chez le fournisseur. La valeur par défaut (`noreply@qohesion.app`) est l’adresse du projet. Chaque installation fixe la sienne.
- L’adaptateur SMTP décrit dans l’[ADR 0003](adr/0003-three-modes-one-engine.md) pour les installations auto-hébergées n’est pas construit. Un transport Resend existe dans le paquet de courriel, et l’application ne l’utilise pas.
- Un garde-fou de budget quotidien limite l’envoi à 300 messages par jour et en réserve 50 aux messages de service, comme le forfait gratuit de Brevo.
- Les messages ne contiennent ni image ni suivi. Le suivi des ouvertures et des clics doit rester désactivé chez le fournisseur. Certains fournisseurs ajoutent une image de suivi ou enveloppent les liens quand il est activé.
- Certains fournisseurs de boîtes courriel classent les messages comme indésirables (la liste des votants marque Outlook.com, Hotmail, Yahoo, AOL, GMX, iCloud et d’autres). L’administration demande alors à la personne de vérifier ses indésirables, ou envoie le lien autrement.

### Enregistrements DNS du domaine d’envoi

Les enregistrements se placent chez le fournisseur DNS du domaine de l’expéditeur (`exemple.org` ci-dessous). Le compte du fournisseur affiche les noms et valeurs exacts. Aucun secret n’intervient: ce sont tous des enregistrements DNS publics.

| Enregistrement | Type et nom | Rôle |
|---|---|---|
| Vérification du domaine | `TXT` au domaine, avec la valeur que le fournisseur affiche | Prouve que le domaine appartient au compte |
| DKIM | Deux enregistrements `CNAME` sous `_domainkey`, avec les noms et valeurs que le fournisseur affiche. Le message d’essai du projet était signé avec le sélecteur `brevo1` | Signe chaque message pour que les destinataires puissent constater qu’il n’a pas été modifié et qu’il vient du domaine |
| DMARC | `TXT` à `_dmarc.exemple.org`, par exemple `v=DMARC1; p=none; rua=mailto:<adresse des rapports>` | Indique aux destinataires quoi faire d’un message qui échoue aux vérifications, et où envoyer les rapports agrégés |
| SPF | `TXT` au domaine, seulement si les instructions du fournisseur pour le compte en montrent un | Énumère les serveurs autorisés à envoyer pour le domaine |

Constats des essais du projet ([ADR 0003](adr/0003-three-modes-one-engine.md), section 9):

- DKIM a réussi avec le domaine d’envoi comme domaine de signature, et DMARC a réussi.
- SPF a réussi pour le domaine de retour du fournisseur. Ce domaine n’est pas le domaine de l’adresse d’expédition, ce que DMARC permet quand DKIM réussit et s’aligne. Un message réussit donc DMARC grâce à DKIM.
- Un nom ne peut porter qu’un seul enregistrement `TXT` SPF. Quand le domaine en a déjà un (par exemple pour un fournisseur de boîtes courriel), fusionner les entrées dans cet enregistrement. Deux enregistrements SPF rendent SPF invalide.
- La politique DMARC commence à `p=none`: les rapports sont recueillis et rien n’est rejeté. Une politique plus stricte (`quarantine`, `reject`) vient seulement après que les rapports montrent que chaque expéditeur légitime du domaine réussit.
- Les rapports agrégés sont envoyés à l’adresse `rua`. Le fournisseur peut les recevoir. Une adresse de l’organisation convient aussi.

### Vérifier la configuration

1. Envoyer un message d’essai à une adresse que l’organisation contrôle, avec `scripts/send-test-email.mjs`. La clé est lue dans l’environnement, jamais saisie dans une conversation. Le haut du script énumère les variables.
2. Télécharger le message reçu sous forme de fichier `.eml`.
3. Exécuter `python3 -I scripts/inspect-eml.py message.eml`. Le script affiche les résultats d’authentification et le domaine de signature. Il se termine en erreur en cas d’échec DKIM ou DMARC, d’image de suivi, de pied de page du fournisseur ou de lien enveloppé.
4. Tester le classement dans la boîte de réception avec des adresses Gmail et Outlook avant un vrai scrutin.

## Copies de sauvegarde

Ce qu’il faut conserver, et pourquoi:

| Élément | Où | Raison |
|---|---|---|
| `qohesion.sqlite` et `secret` | `/data` du volume `test-edition-data` | La base de données contient les organisations, scrutins, listes des votants, bulletins, registre, historique et sessions. Le secret sert à dériver les liens de vote personnels et les empreintes des adresses. Sans le secret, les liens cessent de fonctionner |
| `.env` | Le dossier d’installation | Domaine et clé de courriel |
| Clés d’administration | Détenues par chaque personne | Affichées une seule fois. Le serveur conserve seulement une empreinte |
| Clé de dépouillement ou parts d’un scrutin chiffré | Détenues par l’administration | Affichée une seule fois. Le serveur ne la conserve pas. Une clé perdue signifie que les bulletins de ce scrutin ne peuvent pas être comptés |

Les deux derniers éléments ne figurent dans aucune copie de sauvegarde, par conception.

### Faire une copie de sauvegarde

L’application est arrêtée quelques secondes, pour que le fichier SQLite et son journal soient copiés dans un état cohérent. Les personnes qui votent ne peuvent pas joindre l’application pendant ce temps. Choisir un moment où aucun scrutin ne se termine.

```sh
umask 077
mkdir -p backups
docker compose -f compose.yml -f compose.test-edition.yml stop web
docker compose -f compose.yml -f compose.test-edition.yml run --rm --no-deps -T --entrypoint tar web czf - -C /data . > backups/qohesion-$(date +%F).tgz
docker compose -f compose.yml -f compose.test-edition.yml start web
```

Vérifier ensuite le fichier: `tar tzf backups/qohesion-<date>.tgz` énumère `./qohesion.sqlite` et `./secret`.

Quand sauvegarder: avant chaque mise à jour, avant l’ouverture d’un scrutin, après sa clôture, et à intervalles réguliers choisis par l’organisation (une copie quotidienne est un choix courant). L’application n’a aucune sauvegarde planifiée. Un planificateur tel que `cron` sur le serveur exécute les commandes ci-dessus.

Le fichier contient les adresses courriel des personnes votantes et le secret du serveur. Le copier hors du serveur, chiffré avec un outil que l’organisation utilise déjà (par exemple `gpg` ou `age`), et limiter l’accès comme pour la liste des membres. Une copie jamais restaurée n’est pas connue pour fonctionner: en restaurer une sur une machine de rechange au moins une fois.

### Restaurer

1. Arrêter l’application:

   ```sh
   docker compose -f compose.yml -f compose.test-edition.yml stop web
   ```

2. Remplacer les données par la copie. La commande supprime d’abord la base de données et le secret actuels, journaux compris, pour qu’une base ne soit jamais associée à un journal qui ne lui appartient pas:

   ```sh
   docker compose -f compose.yml -f compose.test-edition.yml run --rm --no-deps -T --entrypoint sh web -c 'rm -f /data/qohesion.sqlite /data/qohesion.sqlite-wal /data/qohesion.sqlite-shm /data/secret && tar xzf - -C /data' < backups/qohesion-<date>.tgz
   ```

3. Démarrer: `docker compose -f compose.yml -f compose.test-edition.yml start web`.
4. Vérifier `/version` et ouvrir une session avec une clé d’administration.

Pour passer à un autre serveur, installer comme ci-dessus, restaurer de la même façon, copier `.env` et faire pointer le DNS vers le nouveau serveur.

## Mises à jour

La commande `update` (`qohesion update --to X.Y.Z`) est prévue et n’existe pas encore ([ADR 0004](adr/0004-versioning-and-updates.md), ticket #78). Prévu: évaluer le passage, refuser un retour en arrière, sauvegarder, appliquer les migrations dans l’ordre, vérifier que la nouvelle version démarre, restaurer en cas d’échec.

Ce qui existe aujourd’hui, à la main:

1. Lire [CHANGELOG.md](../CHANGELOG.md) (en anglais), y compris les « Upgrade notes » de chaque version entre la version installée et la version visée. Tant que la version majeure est 0, toute version mineure peut modifier le comportement ou les données conservées. Seule la dernière version mineure reçoit des correctifs.
2. Faire une copie de sauvegarde (section ci-dessus). Ne pas l’omettre: aucune sauvegarde automatique n’existe.
3. Télécharger la version visée (une étiquette Git telle que `v0.2.0`) et entrer dans son dossier, ou extraire l’étiquette dans le clone existant: `git fetch --tags && git checkout v0.2.0`.
4. Construire et démarrer:

   ```sh
   QOHESION_VERSION=$(cat VERSION) QOHESION_COMMIT=$(git rev-parse HEAD) docker compose -f compose.yml -f compose.test-edition.yml --profile https up -d --build
   ```

5. Vérifier `/version`: la version et la révision sont celles de la version visée.

Ce que l’application fait seule au démarrage: l’édition d’essai ajoute les colonnes manquantes à son fichier SQLite. Elle ne fait pas de copie de sauvegarde, n’évalue pas le passage, ne refuse pas un retour en arrière et ne restaure pas en cas d’échec.

Le retour en arrière consiste à restaurer la copie faite à l’étape 2 et à démarrer la version précédente. Les changements de la base de données ne sont pas annulés, et une version plus ancienne peut échouer sur une base qu’une version plus récente a modifiée. L’ordre est donc:

1. Arrêter l’application et restaurer la copie (étapes 1 et 2 de « Restaurer »).
2. Extraire l’étiquette précédente: `git checkout v0.1.0`.
3. Refaire la commande de l’étape 4, avec `QOHESION_VERSION=$(cat VERSION)` lu dans cette étiquette.

Il n’y a pas d’étiquette `latest`. La publication d’images pour chaque version est prévue (ticket #76, nom du registre à confirmer). D’ici là, l’image est construite à partir du code source de l’étiquette, comme à l’étape 4.

## Vérifications courantes

- `docker compose -f compose.yml -f compose.test-edition.yml --profile https ps` affiche chaque service. `web` indique `healthy` quand `/version` répond.
- `docker compose ... logs web` et `docker compose ... logs caddy` affichent la sortie récente.
- Espace disque: le fichier SQLite et le dossier `backups/` grossissent avec l’usage.
- Certificats: Caddy les renouvelle seul. Vérifier la date d’expiration affichée par un navigateur une fois par trimestre.
- Courriel: envoyer un message d’essai (voir « Vérifier la configuration ») après tout changement de DNS ou de fournisseur.

## Non disponible pour le moment

| Manquant | Référence |
|---|---|
| Commande `qohesion update` | [ADR 0004](adr/0004-versioning-and-updates.md), ticket #78 |
| Images de conteneur publiées | Ticket #76 |
| Envoi par SMTP pour les installations auto-hébergées | [ADR 0003](adr/0003-three-modes-one-engine.md), ticket #8 |
| Sauvegardes planifiées et commande de sauvegarde | Ticket #35 (sauvegardes, restauration et procédure de mise à jour) |
| Suppression automatique des anciennes données (conservation) | Sessions seulement. Voir les [modèles](templates/README.md) pour le calendrier propre à l’organisation |
| Un service de base de données (PostgreSQL) | [ADR 0001](adr/0001-stack-and-deployment.md) |

## Licence

Ce guide est publié sous licence CC BY-SA 4.0 (voir [LICENSING.md](../LICENSING.md)).
