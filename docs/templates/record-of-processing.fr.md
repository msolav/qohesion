# Registre des activités de traitement: modèle pour une organisation qui utilise Qohesion

Ébauche de modèle, non révisée par un juriste. Ce modèle n’est pas un avis juridique. Version anglaise: [record-of-processing.en.md](record-of-processing.en.md).

Un registre des activités de traitement est l’inventaire, tenu par l’organisation, des renseignements personnels qu’elle détient, des raisons de leur détention, de leurs destinataires et de leur durée de conservation. Le RGPD l’exige dans de nombreux cas (article 30). La loi québécoise sur la protection des renseignements personnels dans le secteur privé exige des règles de gouvernance, dont un inventaire est une partie habituelle. Savoir si l’un ou l’autre s’applique, et comment, est une question pour un juriste **[à vérifier]**.

Les fiches ci-dessous sont préremplies avec ce que Qohesion conserve dans l’édition d’essai, au moment de la rédaction. Vérifier chacune selon la version installée (`/version`) et selon les réglages des scrutins en usage. Remplacer chaque `[crochet]`. Supprimer ce qui ne s’applique pas.

## 0. Organisation

| Élément | Réponse |
|---|---|
| Responsable du traitement (organisation) | [dénomination légale, adresse] |
| Personne responsable de la protection des renseignements personnels | [nom, fonction, coordonnées] |
| Date du registre et dernière révision | [dates] |
| Version et édition de Qohesion | [par exemple 0.1.0, édition d’essai] |
| Où l’installation fonctionne | [serveur ou fournisseur, ville et pays] |

## 1. Sous-traitants et destinataires

| Partie | Rôle | Renseignements reçus | Lieu | Entente |
|---|---|---|---|---|
| [fournisseur d’hébergement] | Héberge le serveur, le fichier de base de données et les copies de sauvegarde | Tout ce qui se trouve sur le serveur | [pays] | [contrat, conditions] |
| [fournisseur de courriel, par exemple Brevo] | Livre les courriels de l’application | Adresse de la personne destinataire, message avec un lien de vote personnel, adresse de l’expéditeur | [pays] | [contrat, conditions] |
| [stockage des copies de sauvegarde] | Conserve des copies du dossier de données | Fichier de base de données et secret du serveur | [pays] | [contrat, conditions] |
| [autre] | | | | |

L’application n’appelle aucun service externe hors le fournisseur de courriel. Supprimer la ligne du courriel si les liens sont copiés à la main.

## 2. Activité: votes et scrutins

| Champ | Réponse |
|---|---|
| Fin | [par exemple: votes de l’assemblée générale, consultations des membres, élections] |
| Fondement | [consentement, obligation légale, intérêt légitime, selon l’avis du juriste] |
| Personnes concernées | [membres, votants] |
| Destinataires | Administration de l’organisation; fournisseur de courriel (section 1); publics des résultats selon le réglage de chaque scrutin |
| Transferts hors du Québec ou de l’Espace économique européen | [aucun, ou destination et garantie] |
| Mesures de sécurité | [voir la section 6] |

Renseignements détenus:

| Renseignement | Où | Qui le lit | Conservation |
|---|---|---|---|
| Adresse courriel | Entrée de la liste des votants, en clair | L’administration. Les autres seulement selon ce que la liste des signataires du scrutin en montre (en entier, partiellement masquée ou non montrée) | [durée] |
| Empreinte à clé de l’adresse | Entrée de la liste | L’application seulement | Comme l’entrée |
| Nom, référence | Entrée de la liste, seulement quand le scrutin les demande | L’administration en entier. Les autres selon la liste des signataires | [durée] |
| État, date d’ajout, jour du vote, invitations et rappels envoyés | Entrée de la liste | L’administration | [durée] |
| Bulletin | Bulletins du scrutin, en clair ou chiffré | En clair: le public des résultats. Chiffré: la personne qui détient la clé de dépouillement, après la clôture | [durée] |
| Lien entre un bulletin et une entrée de la liste | Présent seulement dans un scrutin qui nomme les votants | L’administration, et le public que le scrutin choisit pour les réponses nominatives | Comme le bulletin |
| Code de reçu, registre des bulletins | Registre du scrutin | Toute personne qui a l’adresse publique des résultats, lorsque le scrutin les publie | Comme le bulletin |

## 3. Activité: administration de l’organisation

| Champ | Réponse |
|---|---|
| Fin | Accès des titulaires du compte et de l’administration; responsabilité entre administrateurs et administratrices |
| Fondement | [intérêt légitime, ou selon l’avis du juriste] |
| Personnes concernées | Titulaires du compte et administration |
| Destinataires | Titulaires du compte et administration |
| Transferts | [aucun, ou destination] |

| Renseignement | Où | Qui le lit | Conservation |
|---|---|---|---|
| Étiquette de la clé (peut nommer une personne), rôles, dates de création et de révocation | Clés | Les titulaires du compte | La suppression de l’organisation |
| Empreinte de la clé | Clés | L’application seulement | La suppression de l’organisation |
| Session: empreinte du jeton, clé, expiration | Sessions | L’application seulement | 14 jours, supprimée à la première ouverture de session après l’expiration |
| Historique du scrutin: heure, étiquette de la clé, action, détail | Historique de chaque scrutin | L’administration | La suppression du scrutin ou de l’organisation |
| Registre de gouvernance: heure, genre, étiquette de la clé, détail | Registre de gouvernance | L’administration | La suppression de l’organisation |
| Demandes d’approbation et réponses: étiquette de la clé, réponse, heure | Approbations | L’administration | La suppression de l’organisation |

## 4. Activité: envoi de courriels

| Champ | Réponse |
|---|---|
| Fin | Envoyer à chaque personne un lien de vote personnel et, lorsque le scrutin le permet, un code de reçu ou un rappel |
| Fondement | [selon l’avis du juriste; les règles contre le pourriel s’appliquent aux messages électroniques **[à vérifier]**] |
| Personnes concernées | Personnes inscrites sur une liste des votants |
| Destinataires | Fournisseur de courriel (section 1) |
| Conservation chez le fournisseur | [durée fixée dans le compte du fournisseur] |

Les messages ne contiennent ni image ni suivi. Le suivi des ouvertures et des clics reste désactivé chez le fournisseur.

## 5. Conservation

| Données | Règle de l’application | Règle de l’organisation |
|---|---|---|
| Sessions | Expirent après 14 jours | |
| Scrutin à l’état de brouillon | Peut être supprimé, avec sa liste | [ ] |
| Scrutin après l’ouverture | Ne peut pas être supprimé seul. La liste ne fait que croître | [ ] |
| Scrutin annulé | Les bulletins sont supprimés | [ ] |
| Organisation | Sa suppression supprime tous les scrutins, listes, bulletins et historiques | [ ] |
| Copies de sauvegarde | Aucune n’est faite par l’application | [durée et lieu] |

L’application n’a aucune suppression automatique hors les sessions. L’organisation applique son propre calendrier.

## 6. Mesures de sécurité

Préremplies selon l’application:

- Les clés d’administration sont affichées une seule fois et conservées sous forme d’empreintes.
- Un scrutin peut être chiffré: les bulletins sont chiffrés à la réception et lisibles seulement avec la clé de dépouillement, que le serveur ne conserve pas.
- Les bulletins entrent dans un registre à ajout seulement, avec un code de reçu.
- Le conteneur fonctionne sans privilèges, avec un système de fichiers en lecture seule.
- Aucun appel externe hors le courriel, aucune télémétrie, aucune police ni aucun script externe.

Par l’organisation:

- Accès au serveur: [qui, comment il est protégé et consigné].
- Copies de sauvegarde du fichier de base de données et du secret du serveur: [où, à quelle fréquence, qui peut les lire, restauration éprouvée le (date)].
- Clés des titulaires du compte et de l’administration: [garde, au moins deux titulaires].
- Mises à jour: [qui les applique, à quelle fréquence].

## 7. Demandes et incidents

- Demandes d’accès, de rectification et de retrait: [procédure et personne-ressource].
- Registre des incidents de confidentialité: [lieu de conservation]. Avis à la Commission d’accès à l’information et aux personnes concernées lorsqu’il y a un risque de préjudice sérieux **[vérifier la règle et les délais]**.

---

Licence: CC BY 4.0. Copier et adapter en citant la source ([LICENSING.md](../../LICENSING.md)).
