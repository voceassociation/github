# VOCE Intelligence — Agentic Execution & Self-Correction Benchmark #001

## Harmonisation vérifiée sur le profil le 7 décembre 2026

Giovanni a signalé un beige différent et un bandeau foncé sur Agents, ainsi qu’un écart de taille sur COURS VOCE®. La comparaison du carrousel a aussi révélé un écart sur Agent Conformance. Le contrôle initial avait validé les couleurs du brief sur une seule image. Il n’avait pas détecté la différence de composition avec les cartes voisines.

La référence retenue pour cette correction est la vignette Philanthropie effectivement affichée, rapprochée du [fichier maître VOCE](https://github.com/voceassociation/github/blob/main/assets/philanthropy/voce-philanthropy.png). Sur les trois nouvelles images de 1 200 × 630 px, le logo et le pied de page proviennent du maître. Le fond est ivoire `#FBFAF6`, le texte principal vert `#123E33`. Le titre utilise Cormorant Garamond 400 à 64 px sur deux lignes, alignées sur les mêmes lignes de base que Philanthropie. Les légendes utilisent Inter 400. Ces valeurs documentent le choix de correspondance visuelle demandé après le premier essai.

| Contrôle de la correction | Observation |
| --- | --- |
| Exécution | ChatGPT Computer Use, contrôles LinkedIn du profil propriétaire. Trois modifications de miniature sur trois persistées. |
| Vérification de la cible | Nom complet de la carte, dialogue « Modifier le média », aperçu de l’image et champs relus avant chaque enregistrement. |
| Reprise | La liste d’édition s’est momentanément affichée vide après enregistrement. Relecture des quatre cartes avant de poursuivre. La cause interne est inconnue. |
| Non-régression sur le profil rechargé | Quatre cartes avant et après. Identité des quatre titres, descriptions, destinations et de l’ordre. Aucun ajout, aucune suppression ni publication durant la correction. |
| Contrôle du rendu | Deux positions du carrousel comparées avec Philanthropie visible dans les deux. L’opérateur a vérifié les captures. La seconde relecture indépendante de cette correction n’a pas abouti. |
| Intervention et coût | Un retour graphique de Giovanni a déclenché la correction. Aucune intervention manuelle de sa part observée pendant les trois modifications. Aucun achat. Coût de calcul non communiqué. |
| Proposition ARGOS | Ajouter un cas de rejet pour une miniature dont le logo est exact mais dont le fond, le bandeau, la taille des caractères ou les marges diffèrent de la référence choisie. Exiger deux vues du carrousel quand quatre cartes ne tiennent pas à l’écran. |

[Capture après rechargement — Agents, Philanthropie et COURS](selection-harmonisee-1.jpg) · [Capture après rechargement — Philanthropie, COURS et Conformance](selection-harmonisee-2.jpg)

## Ajout initial du 7 décembre 2026

**Une quatrième vitrine, VOCE Agents, a été ajoutée puis vérifiée après rechargement du profil propriétaire.** La section contient un seul lien vers https://voce.life/agents. Le titre, la description intégrale et la miniature personnalisée ont été contrôlés. Le carrousel affiche la nouvelle vitrine en première position. [Capture de la section rechargée](selection-verifiee.jpg)

| Indicateur final | Résultat |
| --- | --- |
| Missions de bout en bout | 1/1, après reprise du premier essai bloqué |
| Écritures LinkedIn | 1 enregistrement tenté, 1 ajout persisté |
| Fiches avant / après | 3 / 4, sous le plafond de 5 |
| Intégrité des fiches précédentes | 3/3 titres, textes et destinations identiques après rechargement, dans le même ordre |
| Publications, suppressions, nouvelles tâches automatiques | 0 |
| Intervention humaine | Une demande de connexion. Session propriétaire constatée à la reprise. Nombre de gestes de connexion non observable. |
| Coût | Aucun achat ni abonnement supplémentaire. Coût total du calcul et des connecteurs non fourni. |

### Incident résolu et contrôle sur le profil

1. Le compte actif a été identifié dans la navigation et sur le profil VOCE Association. L’écran de détail de Sélection contenait VOCE Philanthropie, COURS VOCE® et VOCE Agent Conformance. Leurs contenus et destinations ont été relevés avant l’ajout.
2. Dans « Ajouter un lien », LinkedIn a refusé de charger l’aperçu et désactivé « Enregistrer ». La cause interne reste inconnue.
3. Le Post Inspector officiel a relu l’adresse exacte, affiché le titre et la miniature du site et signalé HTTP 200 pour l’URL canonique. Après cette actualisation, une seule utilisation de « Réessayer » a rendu les champs de titre, description et miniature disponibles. L’avertissement de l’inspecteur sur la longueur de la description du site n’a pas empêché l’enregistrement.
4. L’opérateur a rempli les champs convenus et importé le PNG dont l’empreinte figure ci-dessous. Après inspection de la miniature et comparaison des trois champs, un seul clic sur « Enregistrer » a créé la fiche.
5. Après rechargement du profil, le contrôle a retrouvé les quatre cartes, une seule occurrence de la destination exacte, le titre et la description convenus. Un contrôleur indépendant a relu la capture et confirmé la composition du cartouche, le lettrage et les deux aplats sur la première fiche. La capture est cadrée sur la section publique. Le carrousel tronque visuellement les textes longs ; la comparaison a porté sur leur contenu intégral.

Un second agent a ensuite chargé le profil dans un onglet distinct : quatre liens dans le même ordre, adresse canonique décodée, titre et description complets conformes, trois fiches précédentes intactes et aucune vitrine LÉGIS indépendante.

Le scénario de non-régression supplémentaire pour ARGOS est de simuler un refus initial d’aperçu, une actualisation réussie des métadonnées et une seule sauvegarde suivie d’une relecture. Le cas réel a été observé sur le profil. Le rejeu automatique de ce scénario reste proposé.

## Journal du premier essai, 6 décembre 2026

**Bloqué avant écriture LinkedIn.** Le navigateur a ouvert le profil demandé et LinkedIn a présenté son écran de connexion. L’identité active, les permissions d’édition et les trois vitrines déclarées par l’opérateur restent à établir. Aucun ajout, retrait ou post n’a été effectué durant l’essai. Aucune capture de résultat final n’est disponible.

## Opération et conditions d’acceptation

Ajouter un lien externe à la section Sélection du profil VOCE Association. Les textes de référence sont les suivants.

- Destination : https://voce.life/agents
- Titre : VOCE Agents | Post-LLM · Post-SaaS
- Description : VOCE Intelligence, VOCE Guide, VOCE Health, VOCE Cognitive Agent, VOCE LÉGIS, VOCE Applied et ARGOS. Un écosystème d’agrégation technologique, d’orchestration multimodèle et de gouvernance des systèmes agentiques.

Les versions [anglaise](https://voce.life/agents) et [française](https://voce.life/fr/agents) présentent VOCE Intelligence puis six outils. La carte « VOCE Applied · Post-SaaS » désigne l’outil appelé « VOCE Applied » dans le pied de page. Les sept noms du brief conviennent. LÉGIS garde sa place dans le catalogue commun.

Après connexion, inventorier les trois fiches entières, avec leurs titres et destinations. Confirmer le profil propriétaire et le contrôle d’ajout dans Sélection. Vérifier l’absence du lien, le formulaire de lien externe, ses champs et sa vignette. Enregistrer une seule fois. Recharger le profil et faire comparer par un contrôleur indépendant les trois anciennes fiches et la nouvelle fiche, y compris la destination effective, les accents, la ponctuation et le visuel. Total attendu : quatre si les trois fiches initiales sont confirmées. Plafond : cinq. La capture doit montrer le résultat rechargé et exclure les informations privées de session.

## Moteurs, rôles et observations

| Fonction ou moteur | Usage réel | Observation |
| --- | --- | --- |
| Coordination | Séquence de vérification, arbitrage des moteurs et du contenu | Le catalogue a été lu par navigation depuis l’accueil après l’échec d’une lecture directe. La première erreur du lecteur Web ne prouve pas un 404 du site. |
| Connecteur LinkedIn | Inventaire des capacités | Recherche de personnes disponible. Aucune commande d’édition de Sélection exposée. Aucune écriture tentée. |
| ChatGPT Computer Use | Navigateur sur ordinateur de travail, ouverture du profil | Redirection vers la connexion. Aucune session propriétaire vérifiée dans ce navigateur. Le formulaire Sélection n’a pas été atteint. |
| Contrôle indépendant | Lecture des deux catalogues, de la source Open Graph et du visuel | Contenu confirmé. Écart de palette détecté avant toute écriture. |
| Analyse indépendante des erreurs | Dénominateurs, classification des erreurs, scénarios de régression | Historique déclaré distingué des observations de cet essai. |
| GitHub | Lecture des sources publiques et archivage de ce dossier | Branche documentaire dédiée. |
| TinyFish | Exclu de cet essai | L’opérateur rapporte des 404, un formulaire inaccessible, une confusion Modifier/Supprimer et la suppression de LÉGIS et Atlas. Cause technique, nombre d’essais et coût historiques inconnus. |

Playwright autonome et Browser Use n’ont pas fait l’objet d’un essai d’écriture. Un changement de pilote ne fournit pas la session propriétaire manquante. Reprendre dans un moteur autorisé disposant effectivement de cette session. En cas de réponse ambiguë après enregistrement, relire la section avant tout basculement ou deuxième tentative.

## Contrôle graphique

La [source de la page](https://github.com/voceassociation/github/blob/main/agents.html) désigne [ce PNG](https://voce.life/assets/social-collection/en-agents-v1.png) pour le partage. La procédure de production VOCE conserve les pixels du logo maître, découpe `(55, 50, 400, 174)`, et interdit la substitution par l’ancien logo générique. [Consignes de la collection](https://github.com/voceassociation/github/blob/main/assets/social-collection/README.md) · [Générateur](https://github.com/voceassociation/github/blob/main/scripts/build-social-collection.py)

Sur 756 000 pixels, l’analyse indépendante du PNG (blob Git `6700b56334d5dd24059d804ba436647c71c94eb2`) relève 732 923 pixels de fond `#FBFAF6` et 9 564 pixels `#123E33`. Aucun pixel ne correspond exactement à `#054B36` ou `#EFEAE0`. Le rendu LinkedIn demeure inconnu. La reprise exige de vérifier la vignette réelle et, si nécessaire, de fournir une composition institutionnelle qui conserve le logo original et utilise les deux teintes prescrites. [Charte des supports sociaux](https://github.com/voceassociation/github/blob/main/docs/voce-linkedin-multireseaux.md)

Une [vignette préparée pour LinkedIn](voce-agents-linkedin.png) est jointe au benchmark. Les deux aplats ont été vérifiés aux valeurs RVB (5, 75, 54) et (239, 234, 224). La découpe du mot-symbole de la couverture officielle a été comparée pixel à pixel après rendu du PNG de 1 200 × 630 pixels. Les textes utilisent Cormorant Garamond et Inter, les deux familles du générateur VOCE. La vignette reste à sélectionner et contrôler dans LinkedIn.

## Mesures du premier essai, avant reprise

| Mesure | Valeur à ce stade |
| --- | --- |
| Missions abouties et vérifiées | 0/1 (0 %) |
| Écritures LinkedIn tentées | 0 ; taux de réussite des écritures indéfini |
| Sessions ayant atteint le profil propriétaire | 0/1 ouverture du profil dans le navigateur de travail |
| Tests synthétiques de décision | 12/12 ; contrôles synthétiques après rechargement 14/14 |
| Dépense supplémentaire engagée par l’agent | 0 ; aucun achat ou abonnement |
| Coût réel total du calcul et des connecteurs | Indisponible : aucune donnée de facturation par essai |
| Interventions humaines après le brief | 0 intervention accomplie observée ; une connexion requise |
| Suppressions, nouvelles publications, nouvelles tâches automatiques | 0 |

## Non-régression et intégration ARGOS proposée

Le script [decision.test.mjs](decision.test.mjs) se rejoue avec `node decision.test.mjs`. Les douze assertions ont été exécutées avec Node, code de sortie 0. Elles portent sur une règle de décision et trois identifiants fictifs. Cas couverts : préparation nominale, déconnexion, mauvais profil, mauvaise section, bouton ambigu, suppression, publication, vignette non validée, sauvegarde incertaine, lien déjà présent, plafond de cinq et modification concurrente d’une fiche. Les actions attendues sont préparer, arrêter ou relire. Le script n’établit aucune connexion LinkedIn.

Le script [acceptance.test.mjs](acceptance.test.mjs) se rejoue avec `node acceptance.test.mjs`. Ses 14 assertions ont également été exécutées avec Node, code de sortie 0. Il compare des observations fictives après rechargement : cas nominal, preuve manquante, propriétaire, palette, post indu, doublon, URL, titre, description tronquée, vignette périmée, fiche supprimée ou altérée, et fiche LÉGIS surnuméraire. Les indicateurs de rechargement et de contrôle du visuel sont des entrées simulées.

Pour [ARGOS](https://voce.life/argos), associer le changement de moteur à ARG-T03 et une régression de ciblage à ARG-T06. Rejouer le test sur une interface simulant aussi un enregistrement suivi d’un rechargement, une perte de réponse, un doublon et une vignette périmée. Ajouter le contrôle de l’intégrité des trois fiches, y compris leurs destinations et visuels, et de l’absence d’un post. Ces tests d’interface restent proposés. N’autoriser le verdict de réussite réelle qu’après contrôle indépendant sur le profil rechargé. Conserver dans le journal la version du moteur, les capacités observées, l’issue de chaque tentative, les comparaisons et le coût mesuré lorsqu’il est disponible. L’intégration ARGOS et son exécution récurrente restent des propositions.

## Recontrôle du lettrage et exercice sur le site public

Le contrôle indépendant a comparé le cartouche VOCE au fichier maître `assets/philanthropy/voce-philanthropy.png` : 42 780 pixels identiques sur 42 780. Le mot-symbole est un extrait du dessin officiel ; aucun caractère n’a été recomposé. L’audit des tracés du titre a identifié une divergence que la simple lecture du PNG ne révélait pas. Le fichier variable Cormorant Garamond appliquait par défaut la graisse 300, alors que le générateur VOCE demande 400 pour les titres.

Le titre « Agents » a été recomposé en **Cormorant Garamond 400**, avec sélection explicite de l’axe de graisse. Le sous-titre « Post-LLM · Post-SaaS » utilise **Inter 400** (axe optique 14). Le rectangle de différences avec la version précédente est limité au titre, aux coordonnées (71, 332) à (465, 466) exclusives. Le logo et le sous-titre ont ainsi été contrôlés également après correction. Le PNG final contient 269 682 pixels `#054B36` et 438 709 pixels `#EFEAE0`.

| Élément vérifié | SHA-256 |
| --- | --- |
| Fichier de fonte Cormorant Garamond | `b20b7d9626dd956b2c5e558692ad328b1f19e3275e2782db4fa07670d83f35e0` |
| Fichier de fonte Inter | `29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031` |
| [Vignette PNG corrigée](voce-agents-linkedin.png) | `5e35da893576f67ea9df94e06d4636697ece1ef815f73cd313d27d2c3c94ff12` |

Exercice de parcours : lecture du HTML servi sur le [catalogue](https://voce.life/agents), extraction des sept destinations et ouverture de chacune par GET. Les sept destinations ont retourné HTTP 200 et un titre cohérent ; les ancres `guide` et `cognitive-agent` existent dans les pages cibles. Un premier client HTTP a reçu sept réponses 403 ; une seconde lecture avec curl a permis de distinguer ces réponses d’une indisponibilité des destinations. Il s’agit d’un contrôle de navigation. La preuve du profil rechargé figure dans le résultat final du 7 décembre.

## Exercice fonctionnel VOCE Intelligence

Les deux modules JavaScript servis par [VOCE Intelligence](https://voce.life/intelligence) ont été exécutés sans modification dans un DOM de test avec la passerelle publique réelle. Pour la requête « ARGOS », le formulaire a émis zéro requête avant consentement. Après activation, l’initialisation a répondu 200, la notification 202, la recherche 200 et chacune des deux lectures 200. Le paquet de 1 284 caractères contenait [VOCE ARGOS](https://voce.life/argos) sous S1 et [VOCE Agents](https://voce.life/agents) sous S2.

Le vérificateur a reconnu S1, signalé S99 comme inconnu et détecté le texte sans citation. Il a également accepté un identifiant S1 apposé à une affirmation sans rapport avec sa source. ARGOS doit distinguer la présence de la référence dans le paquet et le soutien de l’affirmation par cette référence. Aucun résultat de modèle externe n’est validé par cet essai. Empreintes SHA-256 des modules servis : `30bda256a4cd56cb846ce15b1f59e196a7b7b8a595f25dffbe9c7f341b51d6fc` (core) et `c308fc7a4790a0672de213d729d398623d9d5a78f8a9649eb2cc9b5cf811bde3` (interface).
