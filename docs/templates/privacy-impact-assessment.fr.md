# Évaluation des facteurs relatifs à la vie privée: modèle pour une organisation qui utilise Qohesion

Ébauche de modèle, non révisée par un juriste. Ce modèle n’est pas un avis juridique. Version anglaise: [privacy-impact-assessment.en.md](privacy-impact-assessment.en.md).

La loi québécoise sur la protection des renseignements personnels dans le secteur privé (modifiée par la loi 25) nomme ce document « évaluation des facteurs relatifs à la vie privée » (EFVP). Le RGPD le nomme analyse d’impact relative à la protection des données (AIPD, article 35). Savoir si l’un ou l’autre est exigé pour une organisation donnée, et à quel moment, est une question pour un juriste **[à vérifier]**. La structure ci-dessous convient aux deux.

## Mode d’emploi

1. Copier ce fichier. Remplacer chaque `[crochet]` par la réponse de l’organisation.
2. Les lignes « préremplies » décrivent ce que Qohesion conserve dans l’édition d’essai, au moment de la rédaction. Vérifier chacune selon la version installée (`/version`) et selon les réglages des scrutins en usage. Supprimer ce qui ne s’applique pas, ajouter ce qui s’applique.
3. Conserver la copie remplie avec les dossiers de l’organisation. La revoir lorsque la version, l’hébergement, le fournisseur de courriel ou le genre de scrutins change.

L’organisation qui installe Qohesion est la responsable du traitement. Le projet Qohesion ne reçoit pas les données d’une installation ([privacy.md](../privacy.md), en anglais).

## 1. Projet

| Élément | Réponse |
|---|---|
| Organisation | [dénomination légale] |
| Personne responsable de la protection des renseignements personnels | [nom, fonction, coordonnées] |
| Autrice ou auteur de l’évaluation et date | [nom, date] |
| Version et édition de Qohesion | [par exemple 0.1.0, édition d’essai] |
| Hébergement | [serveur de l’organisation ou fournisseur, ville et pays] |
| Fournisseur de courriel | [nom, pays du traitement; « aucun » si les liens sont copiés à la main] |
| Fins | [par exemple: votes décisionnels de l’assemblée générale, consultations des membres, élections au conseil d’administration] |
| Personnes concernées | [membres, votants, administration; nombre approximatif] |
| Scrutins prévus dans les 12 prochains mois | [nombre et genres] |
| Cadre juridique des votes | [loi constitutive, règlements, règles d’assemblée; un vote électronique est-il permis pour chaque décision] |

## 2. Renseignements personnels (préremplis)

| Renseignement | Où il est conservé dans l’application | Nécessaire pour | Conservé jusqu’à |
|---|---|---|---|
| Adresse courriel de chaque personne sur une liste des votants | Entrée de la liste, en clair | Envoyer le lien de vote personnel, reconnaître la personne votante | [la suppression de l’organisation, ou selon la décision prise] |
| Empreinte à clé de l’adresse | Entrée de la liste | Compter chaque personne une seule fois sans comparer des adresses en clair | Comme l’entrée |
| Nom et référence (numéro de porte, numéro de membre) | Entrée de la liste, seulement quand le scrutin les demande (non demandés, facultatifs ou obligatoires) | [fin précisée, par exemple vérifier l’appartenance] | Comme l’entrée |
| État, date d’ajout, jour du vote, nombre et heure des invitations et des rappels | Entrée de la liste | Montrer qui a voté (jamais le choix), éviter les messages répétés | Comme l’entrée |
| Bulletin (choix, ou bulletin chiffré) | Bulletins du scrutin | Le dépouillement | La suppression du scrutin ou de l’organisation |
| Lien entre un bulletin et une entrée de la liste | Présent seulement dans un scrutin qui nomme les votants | Montrer qui a donné quelle réponse, là où le scrutin est configuré ainsi | Comme le bulletin |
| Code de reçu | Registre des bulletins | Vérifier plus tard que le bulletin est dans le décompte | Comme le bulletin |
| Historique du scrutin: heure, étiquette de la clé, action, détail | Historique du scrutin | Responsabilité de l’administration | La suppression du scrutin ou de l’organisation |
| Registre de gouvernance et approbations: heure, étiquette de la clé, réponse | Organisation | Responsabilité entre administrateurs et administratrices | La suppression de l’organisation |
| Étiquettes des clés, rôles, dates de création et de révocation | Clés | Accès des titulaires du compte et de l’administration. L’étiquette peut nommer une personne | La suppression de l’organisation |
| Session: empreinte d’un jeton, clé, expiration | Sessions | Maintenir une session d’administration ouverte | 14 jours, supprimée à la première ouverture de session après l’expiration |
| Choix de langue | Témoin fonctionnel | Afficher la langue choisie | Réglage du navigateur |

Renseignements que Qohesion ne conserve pas: adresses IP avec les bulletins (voir [threat-model.md](../threat-model.md)), mesures d’audience, identifiants publicitaires. Les journaux du serveur et du mandataire relèvent de l’hébergement de l’organisation: [décrire ce qu’ils consignent et pour combien de temps].

Ajouter les renseignements recueillis hors de l’application (tableurs, listes d’envoi, procès-verbaux): [liste].

## 3. Flux

| Étape | Description | Faits préremplis |
|---|---|---|
| Collecte | Comment les adresses arrivent sur la liste | Une personne de l’administration les saisit, ou une personne ajoute son adresse sur une page d’adhésion (code d’accès facultatif, liste facultative de domaines permis). |
| Utilisation | Ce qui est fait des adresses | Des liens de vote personnels sont envoyés. La liste montre un état pour chaque adresse. |
| Communication | Qui d’autre reçoit des renseignements | Le fournisseur de courriel reçoit l’adresse de la personne destinataire et le message (qui contient un lien personnel). Personne d’autre, car aucun service externe n’est appelé hors le courriel. |
| Lieu | Où les données se trouvent et circulent | Fichier de base de données et secret du serveur sur le serveur de l’organisation. Fournisseur de courriel: [lieu]. |
| Hors Québec | Transferts | [oui ou non; si oui, l’évaluation de la destination] |
| Copies de sauvegarde | Copies | [où, combien de temps, qui peut les lire; voir le guide d’exploitation] |
| Fin | Suppression | Un scrutin à l’état de brouillon peut être supprimé. Après l’ouverture, la liste ne fait que croître. L’annulation d’un scrutin supprime ses bulletins. La suppression de l’organisation supprime tous les scrutins, listes, bulletins et historiques. Aucune suppression automatique n’existe, sauf pour les sessions. |

## 4. Nécessité et proportion

Pour chaque élément de la section 2, répondre:

- Pourquoi est-il nécessaire à la fin déclarée? [réponse]
- La fin pourrait-elle être atteinte avec moins (une liste sans noms, un scrutin secret sans identité demandée, moins de jours de conservation)? [réponse]
- Chaque élément facultatif (nom, référence, reçu par courriel, liste publiée des bulletins) est-il activé seulement là où il est nécessaire? [réponse]
- Les personnes sont-elles informées, avant la collecte, des fins, des destinataires et de leurs droits? Où? [politique de confidentialité, page des règles du bulletin, invitation]

## 5. Risques

Évaluer chaque risque avant et après les mesures: probabilité (faible, moyenne, élevée) et gravité pour la personne (faible, moyenne, élevée). Les « mesures dans Qohesion » sont préremplies. Les vérifier selon la version installée et les réglages de chaque scrutin.

| Risque | Mesures dans Qohesion | Mesures de l’organisation | Probabilité | Gravité | Résiduel |
|---|---|---|---|---|---|
| Une personne de l’administration apprend comment un membre a voté | Un scrutin peut être entièrement anonyme (aucune trace de qui a voté), ou secret avec les réponses gardées à part de la liste. Un scrutin peut être chiffré: les bulletins sont chiffrés à la réception et lus seulement avec la clé de dépouillement | [qui administre, combien de personnes, approbations activées ou non] | [ ] | [ ] | [ ] |
| Un scrutin nominatif ou une liste publiée de bulletins révèle un choix | Le bulletin indique le réglage avant le vote. Des bulletins classés ou notés publiés un à un peuvent identifier une personne ([ADR 0011](../adr/0011-voting-methods.md), en anglais) | [réglage choisi pour chaque scrutin] | [ ] | [ ] | [ ] |
| Des résultats en direct révèlent un choix dans un petit groupe | Les résultats en direct sont un réglage du scrutin, fixé à l’ouverture et indiqué sur le bulletin. Le constructeur avertit pour une liste de moins de 5 adresses | [taille minimale de liste acceptée] | [ ] | [ ] | [ ] |
| La personne qui exploite le serveur lit la base de données | Les scrutins chiffrés gardent les bulletins illisibles sans la clé de dépouillement. Les clés sont conservées sous forme d’empreintes | [qui a accès au serveur, comment l’accès est consigné] | [ ] | [ ] | [ ] |
| Un lien de vote personnel est transmis ou volé | Un lien appartient à une entrée de liste et à un scrutin, et dérive du secret du serveur | [comment les liens sont envoyés, rappels aux membres] | [ ] | [ ] | [ ] |
| La boîte courriel d’un membre est compromise | Aucune mesure au-delà du lien. Le courriel est l’identité du membre | [seconde vérification, s’il y a lieu] | [ ] | [ ] | [ ] |
| Le fournisseur de courriel traite mal les messages | Les messages ne contiennent ni image ni suivi. Les réglages du fournisseur doivent garder désactivé le suivi des ouvertures et des clics | [fournisseur, contrat, lieu] | [ ] | [ ] | [ ] |
| Une clé d’administration est perdue ou divulguée | Une clé est affichée une seule fois et conservée sous forme d’empreinte. Une personne titulaire du compte peut révoquer une clé. Les sessions prennent fin après 14 jours | [garde des clés, au moins deux titulaires] | [ ] | [ ] | [ ] |
| Le secret du serveur ou la base de données est perdu | Aucune mesure dans l’application | [copie des deux, restauration éprouvée; voir le guide d’exploitation] | [ ] | [ ] | [ ] |
| Des adresses sont ajoutées tard ou sans droit | Les ajouts tardifs sont marqués et consignés dans l’historique. La liste fait partie du contenu que les autres administrateurs et administratrices approuvent avant la publication d’un scrutin, lorsque l’organisation a activé les approbations | [règle choisie] | [ ] | [ ] | [ ] |
| Des renseignements sont conservés plus longtemps que nécessaire | Aucune suppression automatique au-delà des sessions | [calendrier de conservation et personne qui l’applique] | [ ] | [ ] | [ ] |
| Des personnes non autorisées s’ajoutent par une page d’adhésion | Un code d’accès et des domaines permis peuvent restreindre l’adhésion. L’adhésion est limitée en fréquence | [réglages utilisés] | [ ] | [ ] | [ ] |
| [Autre risque] | | | | | |

## 6. Droits et demandes

L’organisation répond aux demandes d’accès, de rectification et de retrait. Pour chaque droit, consigner la procédure et la personne qui la traite.

| Droit | Procédure de l’organisation |
|---|---|
| Accès aux renseignements détenus | [comment un membre en fait la demande, dans quel délai, comment la réponse est produite] |
| Rectification | [procédure] |
| Retrait d’une adresse ou du consentement | [procédure. Après l’ouverture d’un scrutin, la liste ne fait que croître dans l’application: préciser comment un retrait est traité] |
| Effacement ou désindexation | [procédure, et son effet sur un décompte vérifiable; voir [privacy.md](../privacy.md)] |
| Plainte | [coordonnées de la personne responsable; Commission d’accès à l’information du Québec] |

Vérifier lesquels de ces droits la version installée prend en charge. Le document [privacy.md](../privacy.md) énonce des intentions de conception, non des fonctions livrées.

## 7. Incidents

- Registre des incidents de confidentialité: [lieu de conservation].
- Lorsqu’un incident présente un risque de préjudice sérieux, l’organisation avise la Commission d’accès à l’information et les personnes concernées **[vérifier la règle et les délais]**. Selon le RGPD, l’autorité est avisée dans les 72 heures lorsque c’est exigé (article 33).
- Coordonnées du fournisseur d’hébergement et du fournisseur de courriel: [coordonnées].

## 8. Conclusion

| Élément | Réponse |
|---|---|
| Risques résiduels acceptés | [liste] |
| Mesures à mettre en place, avec responsable et date | [liste] |
| Décision | [aller de l’avant, aller de l’avant sous conditions, ne pas aller de l’avant] |
| Approuvé par | [nom, fonction, date] |
| Prochaine révision | [date, ou événement qui la déclenche] |

## Annexes

- Registre des activités de traitement: [record-of-processing.fr.md](record-of-processing.fr.md).
- Politique de confidentialité de l’organisation: [lien ou fichier].
- Modèle de menaces du logiciel: [threat-model.md](../threat-model.md) (en anglais).

---

Licence: CC BY 4.0. Copier et adapter en citant la source ([LICENSING.md](../../LICENSING.md)).
