# VOCE ARGOS : correctif de conception PREPARE / RELEASE
STATUT : CORRECTIF SOURCE UNIQUEMENT. LE DÉPLOIEMENT RESTE HOLD JUSQU’AUX PREUVES ET SIGNATURES AUTHENTIQUES.

Base historique du publisher : VOCE #198 b0322fb48decad2f8f6ace68b8bb351391c31ebc.
Référence ARGOS #6 : f9f3f57769a008f4ecfea32821a666bb0d601f20.
Candidat #171 : 4cf975f6bcf902f0aebc4b019fbe1b52f2a8abab.
Artefact immuable : 149100811 octets, SHA-256 f52cbe28dfd85c4801e9691b6ebe8a3eed05228214e9f56973e3ac24792ef92c.
Aucun de ces commits ni l'artefact n'est modifié. Le correctif exige une nouvelle révision du publisher.

## Cause
La politique historique cumulait la session d'upload et tous les buckets d'assets avec la consommation ARGOS et la publication dans un trust de 300 secondes. Avec trois buckets, la borne conservatrice était 315 s (245 s + 3 × 15 s + 25 s de préflight). Le nombre réellement requis par Cloudflare n'a pas été mesuré. Ne pas supposer un cache favorable.

## Changements proposés
- PREPARE : autorisation attestor et propriétaire spécifiques, budget 0, mêmes pins et cible, nonce réservé exclusivement. Autorise uniquement la session d'assets et les uploads demandés par le fournisseur, sans création de version ni activation, avec contrôles baseline/paramètres et journal durable.
- RELEASE : policy v2, verdict et trust authentiques liés au reçu PREPARE et au hash du JWT de complétion. Interdit d'appeler les routes uploads dans cette phase. Consume ARGOS authentiquement avant toute création de version. Reçu et nonce à usage unique, aucun retry automatique. Le trust reste de 300 s.
- Bornes : 11 GET pour PREPARE, vérification avant chaque mutation et timeout borné par l'échéance. RELEASE : 230 s + 25 s préflight = 255 s, calcul théorique, pas une mesure fournisseur. L'expiration ou un résultat ambigu impose HOLD/reconciliation, même si le fournisseur a pu engager une opération.
- Empreintes des deux jetons exacts et empreintes des dossiers de preuve IAM/exclusivité incluses dans la policy signée et la chaîne de reçus. Aucun jeton ni clé privée dans ce dossier. L'attestor doit obtenir et authentifier les preuves réelles; l'empreinte seule ne prouve aucun droit.
- Taille et SHA de l'artefact inchangés, signatures Ed25519 et pins historiques conservés.

## Contrat documentaire à implémenter et approuver avec les véritables dépositaires
Tous les payloads sont compacts UTF-8, enveloppes JSON {payload,signature}, signature Ed25519 base64url; champs exacts dans les validateurs.
1. Le réviseur certifie permissions, quotas, délais, exclusivité publisher, clé de verdict et état du registre. Il traite également la revue Qwen non concluante (le run 51963317708 ne peut pas être compté comme succès). Les preuves CI existantes 51963407836 / 51963688848 sont conservées.
2. Une policy PREPARE attestée (prepare-policy.json : argos-asset-prepare-policy-v1) et une autorisation propriétaire limitée aux assets (prepare-owner-ok.json : argos-owner-prepare-ok-v1) doivent être délivrées avant la moindre opération PREPARE. Aucune autorisation implicite. Les permissions effectives du jeton Cloudflare ciblé doivent être établies; le code ne résout pas à lui seul un refus IAM.
3. Le PREPARE réutilise l'artefact exact et les jetons existants. Sur réussite, journal, observation signée request et JWT local 0600. L'attestor authentifie indépendamment l'observation et la provenance fournisseur, puis délivre un reçu signé argos-assets-prepared-v1. Le JWT ne doit jamais sortir du poste.
4. Avec ce reçu, le custodian hors ligne et l'attestor distinct produisent les trois payloads approuvés (verdict-approved.json, publisher-policy-approved.json v2, trust-approved.json) liés par prepareReceiptDigest, prepareNonce et completionJwtSha256. Le verdict signé doit être inscrit au registre immuable indépendant, puis le trust frais signé par l'attestor; produire publisher-policy.json et release-envelopes.json.
5. Le propriétaire signe owner-final-ok.json uniquement après PASS indépendant authentique. L'entrée RELEASE exige consommation positive du vrai registre avant publication. Aucune signature fictive ni substitution de clé.

Dossier cible existant ~/.argos-publisher-release-v1/ (0700), fichiers 0600. Les copies de la policy et du OK PREPARE ainsi que l'observation, le reçu et le JWT sont nommés avec le nonce PREPARE; aucun écrasement ni déplacement de clé.

Les anciens helpers owner-signature.mjs et argos-signature-independante.mjs sont v1 et ne sont PAS compatibles. Le nouveau helper propriétaire scripts/argos-owner-signature-v2.mjs sépare --prepare et --release, refuse les pièces absentes et signe uniquement le consentement propriétaire local. Le véritable custodian et l’attestor doivent encore produire le helper de signature indépendante compatible v2 et remettre des enveloppes approuvées. La fenêtre de 300 s laisse théoriquement 45 s au maximum avant lancement du publisher : précharger le matériel, synchroniser le trust, vérifier le temps sur le Mac, ne pas ignorer un HOLD. Ce patch ne contient aucun payload à signer, aucun PASS, aucune preuve de permission effective, ni aucun certificat de quota. Il n'autorise aucune activation ou ouverture de scope OAuth. Ne pas appliquer seul directement sur le Mac propriétaire.

## Revue de source
Diff local par rapport aux fichiers tels que livrés dans le dossier VOCE #198. Trois tests locaux ciblés : séparation des routes de mutation, budget théorique de RELEASE, refus avec entrées indépendantes manquantes. 3/3 réussis. Aucune recompilation ni suite CI historique relancée, aucun appel réseau de mutation, aucun déploiement. Le parcours positif de bout en bout v2 et les helpers restent à valider lors de l'approbation de la nouvelle révision. Le Worker ARGOS existant vérifie les signatures et digests; seul le publisher candidat applique actuellement les nouvelles contraintes PREPARE/RELEASE. Aucune revendication de certification finale.
