"""Develop and publish-ready the historical VOCE readers AI059, AI060 and ART001."""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
DATE = "2026-11-28"

COURSES = {
    "voce-ai-059": {
        "version": "0.5.0",
        "minutes": (260, 330),
        "description": "Concevoir un protocole de disponibilité pour une flotte électrique en reliant mission, énergie, recharge, occupation, saison, infrastructure et continuité de service.",
        "sections": [
            ("1. Partir de la mission plutôt que de la batterie", [
                "Un véhicule n’est disponible que s’il peut accomplir la mission prévue dans la fenêtre prévue. Le protocole commence donc par décrire les départs, les destinations, les charges transportées, le nombre de passagers, les arrêts obligatoires, la réserve opérationnelle et l’heure de retour attendue. Une autonomie annoncée sans ce profil de mission ne permet ni d’accepter une tournée ni de dimensionner une flotte.",
                "La mission est décomposée en segments. Pour chacun, le dossier indique distance, dénivelé, vitesse, durée d’arrêt, occupation, température et possibilité réelle de recharge. Cette décomposition empêche de masquer un segment exigeant dans une moyenne journalière. Elle permet aussi de distinguer une consommation élevée due au trajet d’une indisponibilité causée par l’organisation des recharges.",
                "Le résultat attendu n’est pas une valeur universelle mais une enveloppe d’usage. Une mission couverte dans des conditions tempérées et avec une faible charge ne prouve pas la couverture en hiver, en montagne ou avec des détours. Chaque conclusion cite les conditions essayées, celles simulées et celles encore absentes, afin que l’exploitation sache où une nouvelle preuve est nécessaire."
            ]),
            ("2. Choisir une unité fonctionnelle stable", [
                "Comparer des véhicules exige une unité qui représente le service rendu. Le kilomètre-véhicule convient à une tournée technique, le passager-kilomètre à un transport collectif, la tonne-kilomètre à une livraison et la mission terminée à une opération hétérogène. Changer d’unité au milieu du calcul peut inverser le classement sans que la technologie ait changé.",
                "Les trajets à vide appartiennent au système. Un bus qui parcourt dix kilomètres pour rejoindre son dépôt consomme de l’énergie sans produire de passager-kilomètre. Le protocole rattache donc les kilomètres commerciaux, les repositionnements, les retours, les détours et les essais de maintenance à des catégories explicites. Une distance oubliée ne devient pas gratuite parce qu’elle n’apparaît pas dans la billetterie.",
                "L’occupation varie par segment et doit être pondérée par la distance. Une moyenne simple des passagers observés à plusieurs arrêts ne suffit pas si les segments n’ont pas la même longueur. Le tableau calcule les passagers-kilomètres, conserve les données manquantes et distingue capacité nominale, occupation réelle et personnes effectivement transportées jusqu’à destination."
            ]),
            ("3. Établir un bilan d’énergie traçable", [
                "Le bilan sépare l’énergie tirée du réseau, l’énergie stockée, l’énergie utilisée par la traction et celle consommée par les auxiliaires. Ces grandeurs ne sont pas interchangeables. Les pertes de conversion, de recharge et de conditionnement thermique expliquent qu’un compteur de borne et un affichage véhicule ne donnent pas nécessairement la même valeur.",
                "Chaque mesure conserve son unité, son horodatage, son instrument et sa période. Une consommation instantanée ne décrit pas l’énergie d’une mission; un pourcentage de batterie ne devient pas une quantité d’énergie sans capacité utile et méthode de calcul. Les valeurs estimées restent identifiées comme telles et ne remplacent pas silencieusement une mesure absente.",
                "Le rapprochement vérifie les écarts entre énergie délivrée, variation d’état de charge et distance parcourue. Un écart peut provenir du préchauffage, d’une recharge incomplète, d’un changement d’étalonnage ou d’une donnée manquante. Le dossier ne répartit pas automatiquement cet écart entre les véhicules: il le conserve comme anomalie jusqu’à une explication soutenue."
            ]),
            ("4. Transformer la recharge en contrainte opérationnelle", [
                "La puissance nominale d’une borne n’est pas la puissance reçue pendant toute la session. La courbe de charge dépend de l’état initial, de la température, du véhicule, de la borne, du partage de puissance et des limites du site. Le protocole mesure la durée jusqu’au niveau nécessaire à la mission suivante, plutôt que le seul temps jusqu’à une valeur arbitraire.",
                "Une infrastructure commune crée une file. Si plusieurs véhicules reviennent au même moment, la disponibilité de chacun dépend de l’ordre de passage, du nombre de points, de la puissance disponible et des règles de priorité. Une simulation de planning utilise les heures réelles d’arrivée et de départ; elle ne suppose pas que toutes les bornes délivrent simultanément leur maximum.",
                "Le dossier prévoit les échecs de session, les connecteurs indisponibles, les badges refusés et les interruptions réseau. Il définit qui détecte, qui relance et à quel moment un véhicule est réaffecté. Une flotte peut disposer d’assez d’énergie théorique sur la journée tout en échouant parce que la reprise d’une recharge n’est ni rapide ni attribuée."
            ]),
            ("5. Intégrer température et conditionnement", [
                "La température influence la consommation, la puissance de recharge et les besoins des passagers. Le protocole enregistre la température extérieure, le stationnement, le préconditionnement, l’usage du chauffage ou de la climatisation et la durée d’exposition. Une comparaison saisonnière sans ces variables confond plusieurs mécanismes.",
                "Le confort ne peut pas être supprimé pour améliorer artificiellement le résultat. Si le service exige une température d’habitacle, le test conserve cette exigence. Le dossier distingue énergie de traction et auxiliaires tout en les additionnant pour la décision opérationnelle, car l’exploitant doit fournir le service complet et non un trajet sans passagers ni confort.",
                "Les essais extrêmes sont encadrés par les procédures du constructeur et les responsables compétents. Le cours n’autorise aucune manipulation de batterie ou neutralisation de protection. Il enseigne à définir les observations et les limites, puis à demander une preuve supplémentaire lorsque les conditions réelles dépassent le domaine couvert."
            ]),
            ("6. Mesurer disponibilité et fiabilité", [
                "La disponibilité rapporte le temps où le véhicule est apte à la mission au temps où il est requis. Le dénominateur exclut ou inclut les périodes planifiées selon une convention écrite. Une immobilisation courte pendant une heure critique peut avoir plus d’effet qu’un arrêt long hors service; le dossier conserve donc le calendrier et pas seulement un pourcentage mensuel.",
                "Les causes sont séparées: véhicule, batterie, recharge, logiciel, pneumatiques, accident, attente de pièce ou organisation. Cette taxonomie évite d’attribuer toute indisponibilité à la motorisation. Elle permet de suivre la durée de détection, de diagnostic, de réparation et de remise en service, ainsi que les répétitions après une correction annoncée.",
                "La fiabilité décrit la survenue d’événements dans un usage défini; la maintenabilité décrit la capacité à rétablir le service. Une flotte peut connaître peu de pannes mais rester longtemps immobilisée faute de pièce. La décision combine fréquence, durée, gravité, disponibilité de remplacement et effet sur les missions réellement perdues."
            ]),
            ("7. Dimensionner la réserve sans double comptage", [
                "Une réserve d’énergie protège contre les variations de consommation, les détours et les incertitudes de mesure. Elle doit être distincte des marges déjà intégrées dans la capacité utile ou le profil de mission. Ajouter successivement plusieurs pourcentages portant sur le même risque peut surdimensionner la flotte sans rendre la décision plus sûre.",
                "Le protocole teste des scénarios défavorables séparés: température, charge, détour, attente, vieillissement et borne indisponible. Il observe ensuite les combinaisons plausibles au lieu de multiplier toutes les hypothèses maximales. Les dépendances sont explicites: un détour peut augmenter à la fois la distance et le besoin de chauffage, tandis qu’un arrêt prolongé modifie surtout les auxiliaires.",
                "La règle de réserve est reliée à une action. En dessous d’un seuil, le véhicule peut changer de mission, rejoindre une borne ou être remplacé. Sans procédure et responsable, le seuil reste un chiffre décoratif. Le rapport enregistre les déclenchements, les décisions prises et les missions achevées ou interrompues."
            ]),
            ("8. Comparer des scénarios de flotte", [
                "Une comparaison conserve la même demande de transport. Réduire le nombre de véhicules peut augmenter l’occupation, mais aussi diminuer la marge face aux pannes et retards. Ajouter des véhicules améliore la redondance tout en augmentant capital, stationnement et infrastructure. Le tableau expose ces arbitrages sans choisir une option à partir d’un seul ratio énergétique.",
                "Le scénario de base décrit la situation actuelle avec ses limites mesurées. Les variantes modifient une hypothèse à la fois, puis des ensembles cohérents: horaires, puissance du dépôt, taille de batterie, recharge en journée ou règles d’affectation. Cette méthode permet d’identifier la variable qui gouverne la disponibilité plutôt que de produire une prévision opaque.",
                "Les coûts sont rattachés au service: énergie, location ou amortissement, maintenance, infrastructure, personnel, véhicules de remplacement et missions perdues. Une économie d’électricité peut être absorbée par une indisponibilité plus coûteuse. Le cours ne fournit pas de prix universels; il montre les postes à mesurer et les incertitudes à conserver."
            ]),
            ("9. Construire un essai reproductible", [
                "Le plan d’essai fixe les missions, les véhicules, les conducteurs, les périodes et les critères avant de voir les résultats. Il conserve les versions logicielles, les réglages, les pneumatiques et les modifications de parcours. Une répétition n’est comparable que si les différences sont connues ou intégrées au modèle d’analyse.",
                "Les données brutes restent accessibles aux personnes autorisées. Les exclusions sont justifiées et comptées: trajet interrompu, capteur défaillant, conducteur remplacé ou recharge non enregistrée. Supprimer les journées difficiles parce qu’elles sont atypiques ferait précisément disparaître les conditions qui menacent la disponibilité.",
                "Le compte rendu distingue observation, calcul et interprétation. Il publie les distributions et les cas d’échec, pas seulement une moyenne. Il indique ce qui serait nécessaire pour transférer le résultat à une autre ligne, un autre climat ou une autre taille de véhicule."
            ]),
            ("10. Préparer la décision d’exploitation", [
                "Le dossier final commence par la décision à prendre: accepter un véhicule, ouvrir un pilote, modifier le dépôt ou changer les horaires. Il présente ensuite l’unité fonctionnelle, les missions couvertes, l’énergie, la recharge, les indisponibilités, les scénarios et les limites. Chaque preuve possède une date et un propriétaire.",
                "Une recommandation peut être conditionnelle. Par exemple, autoriser un périmètre avec une borne de secours, une réserve minimale et une revue après un nombre défini de missions. Les conditions d’arrêt sont observables: missions interrompues, échecs de recharge, temps d’immobilisation ou dépassement d’une limite approuvée.",
                "La conclusion ne transforme pas un essai en garantie générale ni un calcul d’usage en analyse de cycle de vie. Elle précise les effets non mesurés et les compétences nécessaires pour les examiner. Cette discipline permet au comité de distinguer un service démontré d’une promesse commerciale."
            ])
        ]
    },
    "voce-ai-060": {
        "version": "0.5.0",
        "minutes": (270, 340),
        "description": "Assembler un dossier de décision contradictoire qui relie preuves, erreurs critiques, droits, coûts, capacité humaine, options, conditions d’arrêt et autorité responsable.",
        "sections": [
            ("1. Écrire la décision avant de rassembler les preuves", [
                "Un comité ne décide pas d’un système abstrait mais d’une action: poursuivre un essai, ouvrir un périmètre, engager une dépense, modifier un contrôle ou arrêter. Le dossier commence par une phrase qui nomme l’objet, le périmètre, la date et l’autorité. Cette formulation empêche une présentation favorable de glisser d’un pilote limité vers une autorisation générale.",
                "Les options sont écrites avant la recommandation. Elles peuvent inclure arrêt, correction, essai sans effet externe, pilote avec supervision ou extension progressive. Chaque option comporte ses préconditions, ses bénéfices attendus, ses risques, ses coûts et sa réversibilité. Une option absente du dossier ne doit pas disparaître simplement parce qu’elle gêne le calendrier du sponsor.",
                "Le comité distingue la décision immédiate des décisions futures. Autoriser une collecte limitée ne vaut pas autorisation d’exécuter des actions sur des personnes. Le registre relie chaque étape à une nouvelle preuve attendue et interdit qu’un succès local soit interprété comme une approbation automatique de l’étape suivante."
            ]),
            ("2. Séparer faits, calculs, hypothèses et opinions", [
                "Chaque proposition du dossier reçoit un statut. Un fait provient d’une observation traçable; un calcul applique une méthode à des données identifiées; une hypothèse complète provisoirement une information; une opinion exprime une appréciation attribuée. Les mélanger rend la contradiction impossible à examiner et favorise les formulations trop affirmatives.",
                "La table de preuve conserve source, date, version, périmètre et propriétaire. Une capture d’écran ou un pourcentage sans dénominateur ne suffit pas. Lorsque deux équipes utilisent des définitions différentes, le dossier ne choisit pas silencieusement l’une d’elles: il montre l’écart et demande une réconciliation ou présente deux résultats conditionnels.",
                "Les absences de preuve sont visibles. Une case vide n’est ni zéro ni conformité. Le dossier indique l’effet de cette absence sur chaque option. Certaines données peuvent être souhaitables sans être décisives; d’autres empêchent toute autorisation parce qu’elles concernent un dommage grave, un droit ou une capacité de reprise."
            ]),
            ("3. Conserver les résultats contradictoires", [
                "Un gain moyen et des erreurs critiques peuvent être vrais simultanément. Le dossier ne compense pas automatiquement les unes par l’autre. Il décrit chaque erreur grave, sa cause connue ou inconnue, les personnes ou opérations affectées, la détectabilité, la correction possible et le risque de répétition.",
                "Les résultats favorables sont soumis au même examen. Un gain de temps précise la tâche, le début et la fin du chronométrage, les cas exclus, la période et la charge déplacée vers d’autres personnes. Une amélioration locale peut créer une file de validation ou augmenter le travail sur les exceptions.",
                "Les désaccords sont attribués à des rôles et à des arguments, sans réduire la discussion à un vote. Le rapport minoritaire conserve les hypothèses et les preuves qui le soutiennent. Si une nouvelle donnée devient disponible, le comité peut réexaminer le point sans reconstruire l’histoire à partir d’une synthèse qui aurait effacé la divergence."
            ]),
            ("4. Classer la gravité avant de compter", [
                "Le nombre d’erreurs ne suffit pas à décrire le risque. Une faute réversible détectée avant action diffère d’une décision externe difficile à corriger. La classification combine conséquence, exposition, détectabilité, réversibilité et populations concernées. Les catégories et exemples sont fixés avant l’analyse des résultats.",
                "Les agrégats restent accompagnés des cas. Quatre erreurs sur cent peuvent provenir d’un mécanisme unique ou de quatre mécanismes indépendants. La priorité de correction dépend de cette structure. Le dossier examine aussi les quasi-incidents, car une protection peut avoir évité l’effet sans supprimer la défaillance initiale.",
                "Un seuil d’acceptation n’est pas choisi après avoir observé les performances. S’il doit être modifié, la modification est datée, justifiée et évaluée sur une nouvelle période. Cette règle protège contre le déplacement opportuniste des critères et permet de comparer les versions du système."
            ]),
            ("5. Vérifier les droits et l’autorité", [
                "Une bonne performance ne crée aucun droit d’accès ni pouvoir de décision. Le dossier cartographie qui fournit les données, qui propose, qui approuve, qui exécute et qui peut contester. Il vérifie que les permissions techniques correspondent aux délégations métier et que les exceptions sont limitées dans le temps.",
                "L’approbation humaine n’est crédible que si la personne dispose des preuves, du temps, de la compétence et du pouvoir de refuser. Le comité mesure la charge et les conditions de travail. Un taux d’approbation élevé peut refléter la qualité des propositions, mais aussi l’automatisation de la confiance ou l’impossibilité pratique d’examiner.",
                "Les personnes affectées disposent d’un chemin de correction adapté au contexte. Le dossier précise comment retrouver la décision, suspendre l’effet, corriger les données et notifier les systèmes dérivés. Une correction locale qui laisse circuler une information erronée ne constitue pas une reprise complète."
            ]),
            ("6. Tester la capacité humaine résiduelle", [
                "L’automatisation modifie la composition du travail. Si les cas simples disparaissent, les cas restants demandent davantage d’expertise et de temps. Le dossier calcule la charge des exceptions, les pics, les absences et le temps de reprise. Il n’assimile pas le temps théorique économisé à une capacité immédiatement réaffectable.",
                "La compétence de reprise doit être entretenue. Les équipes réalisent des exercices sans assistance, examinent des cas rares et documentent les erreurs. Le comité vérifie que le personnel peut reconnaître un état incertain, interrompre une action et reconstruire la décision à partir des journaux.",
                "Une file croissante révèle une contrainte déplacée. Le système peut accélérer la préparation tout en retardant la validation ou le traitement des contestations. Le tableau suit encours, délai, reprises et abandons à chaque frontière, afin que le gain annoncé soit relié à un résultat effectivement terminé."
            ]),
            ("7. Construire l’analyse économique", [
                "Le coût porte sur les résultats acceptés, pas seulement sur les requêtes. Il additionne infrastructure, modèles, intégration, sécurité, contrôle humain, reprises, incidents, support, réversibilité et formation. Les coûts déjà engagés sont séparés des coûts futurs pour éviter qu’un investissement passé impose une poursuite non justifiée.",
                "Les scénarios rendent l’incertitude visible. Ils font varier volume, taux d’exception, prix, temps humain et durée de vie. Une hypothèse favorable n’est pas présentée comme une prévision. Le dossier identifie les valeurs de bascule auxquelles une option cesse d’être préférable.",
                "Les bénéfices sont traités avec la même discipline. Un temps gagné ne devient une économie que s’il réduit une ressource, augmente un service utile ou libère une capacité réellement utilisable. Le comité distingue bénéfice mesuré, bénéfice plausible et objectif non encore observé."
            ]),
            ("8. Définir arrêt, retour arrière et reprise", [
                "Une condition d’arrêt associe un signal observable, un seuil, une personne et une action. Elle peut concerner un type d’erreur, une dérive, une indisponibilité ou une violation de permission. Une formule vague comme en cas de problème ne permet ni réaction rapide ni audit de la décision.",
                "Le retour arrière technique restaure une version, mais ne répare pas les effets déjà produits. Le dossier sépare restauration du service, rapprochement des actions, correction des dossiers et information des personnes affectées. Il prévoit les états indéterminés où l’on ignore si une action a été exécutée.",
                "La reprise est testée avant le déploiement. L’équipe simule une interruption, vérifie les sauvegardes, les droits de secours, les journaux et le temps nécessaire. Le comité reçoit les résultats de cet exercice, y compris les étapes manuelles, les dépendances externes et les lacunes restantes."
            ]),
            ("9. Organiser une délibération examinable", [
                "Les membres reçoivent le même dossier suffisamment tôt. Les conflits d’intérêts, compétences et responsabilités sont déclarés. L’ordre du jour sépare présentation des faits, questions, contradiction, formulation des options et décision. Cette séquence réduit la pression d’une conclusion annoncée avant l’examen.",
                "Le procès-verbal conserve les options, arguments, réserves, abstentions et conditions. Il ne transforme pas l’absence d’objection en consensus. Les documents cités sont versionnés et les modifications intervenues pendant la réunion sont visibles dans une annexe ou une nouvelle version.",
                "L’autorité de décision est nommée. Le comité consultatif peut recommander sans engager l’organisation; un responsable peut décider sous condition; certaines matières exigent un autre niveau de validation. Le dossier empêche qu’une responsabilité diffuse serve ensuite à nier qui a autorisé l’action."
            ]),
            ("10. Réexaminer après la décision", [
                "Une autorisation comporte une date, un périmètre et une échéance de revue. Le suivi compare les indicateurs aux hypothèses de la décision. Il surveille les erreurs, les contestations, la charge, les coûts, la dérive des données et les changements de version ou de fournisseur.",
                "Un changement matériel déclenche un nouvel examen: nouvelle population, nouvelle action, nouveau modèle, modification des permissions ou déplacement du contrôle. Le fait que le nom commercial du service reste identique ne prouve pas la stabilité de son risque ni de sa performance.",
                "Le registre relie la décision initiale aux incidents, corrections et décisions ultérieures. Cette continuité permet d’apprendre sans réécrire l’histoire. Elle montre aussi ce qui n’a pas été validé: un pilote conditionnel ne devient jamais, par simple ancienneté, une autorisation générale."
            ])
        ]
    },
    "voce-art-001": {
        "version": "0.5.0",
        "minutes": (250, 320),
        "description": "Construire une attribution révisable en distinguant observation, provenance, matériau, style, vocabulaire institutionnel, hypothèses concurrentes et notice publique.",
        "sections": [
            ("1. Définir précisément la proposition d’attribution", [
                "Attribuer ne signifie pas seulement placer un nom sous une image. La proposition doit préciser l’objet concerné, le degré d’engagement, la date et l’auteur de l’opinion. Œuvre de, attribué à, atelier de, entourage de et école de ne sont pas des variantes stylistiques: ces expressions organisent différents rapports entre l’œuvre et une personne ou un milieu.",
                "Le dossier conserve la formulation originale de chaque source. Traduire ou résumer peut être nécessaire pour le public, mais la table scientifique garde le terme, la langue, la date, l’édition et l’emplacement exact. Cette pratique permet d’examiner si deux catalogues se contredisent réellement ou utilisent des vocabulaires institutionnels différents.",
                "Une attribution porte sur une proposition révisable. Elle ne modifie pas rétroactivement les états antérieurs du dossier. Le registre crée une nouvelle entrée, relie les arguments nouveaux et explique le changement. L’historique sert à comprendre la circulation des connaissances et non à conserver une erreur comme vérité équivalente."
            ]),
            ("2. Séparer l’objet de ses représentations", [
                "L’œuvre matérielle, sa photographie, une reproduction imprimée et une description d’inventaire sont des objets documentaires distincts. La couleur, l’échelle, le cadrage et la lumière d’une photographie peuvent modifier la perception. Une comparaison à distance doit donc indiquer les limites des images et demander l’examen direct lorsque la conclusion dépend d’un détail matériel.",
                "Le constat décrit dimensions, support, technique, état, inscriptions, marques, châssis, cadre et interventions visibles sans conclure trop tôt. Une signature est d’abord une inscription observée. Son lien avec la création, sa date et son authenticité demandent d’autres indices. La présence d’un nom ne prouve pas que la même main a exécuté toute l’œuvre.",
                "Les transformations sont documentées: découpe, agrandissement, rentoilage, nettoyage, repeint, remplacement du cadre ou déplacement d’inscription. Ces événements peuvent expliquer des écarts avec une description ancienne. Ils peuvent aussi modifier la lisibilité stylistique sans que l’auteur historique change."
            ]),
            ("3. Construire une chronologie de provenance", [
                "La provenance assemble des événements datés: création supposée, commande, possession, vente, exposition, dépôt, saisie, restitution ou don. Chaque événement cite une pièce et distingue date de l’événement, date du document et date de consultation. Une lacune n’est pas comblée par une continuité narrative implicite.",
                "Les identités et les descriptions varient. Un inventaire peut nommer un propriétaire par titre, un catalogue modifier l’orthographe et une œuvre changer de dimensions ou de sujet. Le rapprochement utilise plusieurs attributs et conserve le degré de confiance. Une correspondance de nom seule ne suffit pas à fusionner deux personnes ou deux objets.",
                "La chaîne signale les périodes sans trace et les provenances rapportées sans document accessible. Elle distingue absence de preuve et preuve d’absence. Le dossier peut conclure que la provenance connue commence à une date donnée sans prétendre que l’œuvre n’existait pas auparavant."
            ]),
            ("4. Lire les documents selon leur fonction", [
                "Un contrat, une facture, un inventaire, une lettre et un catalogue de vente répondent à des objectifs différents. Un inventaire peut simplifier l’auteur pour estimer ou identifier rapidement; une vente peut valoriser une attribution; une correspondance peut employer un surnom. La fonction du document aide à pondérer son vocabulaire sans le disqualifier automatiquement.",
                "La proximité temporelle est importante mais non suffisante. Un document contemporain peut être mal informé; un témoignage tardif peut conserver une tradition d’atelier. Le dossier examine qui écrit, pour qui, à partir de quelles informations et avec quel intérêt. Il sépare la valeur factuelle de la valeur historique du témoignage.",
                "Une transcription est contrôlée contre l’original ou une reproduction fiable lorsque l’argument dépend d’un mot. Les anciennes monnaies, mesures, numéros de lots et annotations sont conservés. Une erreur de lecture peut créer une provenance fictive ou transformer atelier de en œuvre de."
            ]),
            ("5. Examiner les matériaux sans surinterpréter", [
                "L’analyse matérielle peut identifier un support, un pigment, une préparation ou une technique. Elle est particulièrement forte lorsqu’elle révèle une incompatibilité chronologique avec une hypothèse. Une compatibilité indique seulement que le matériau pouvait être disponible; elle ne désigne pas automatiquement une personne ni un atelier.",
                "L’échantillonnage possède un périmètre. Un prélèvement minuscule décrit une zone et peut rencontrer une restauration plutôt que la couche originale. Le dossier conserve l’emplacement, la méthode, la chaîne de conservation, les images et l’incertitude. Il n’étend pas un résultat local à toute l’œuvre sans justification.",
                "Les observations d’imagerie et les analyses sont interprétées avec les spécialistes compétents. Une modification sous-jacente peut éclairer le processus de création, mais plusieurs artistes peuvent partager une pratique. Le rapport relie le résultat à l’hypothèse précise qu’il soutient, affaiblit ou laisse ouverte."
            ]),
            ("6. Organiser la comparaison stylistique", [
                "La comparaison définit les traits examinés: composition, dessin, modelé, touche, lumière, anatomie, architecture, motifs ou construction de l’espace. Elle choisit des œuvres de référence dont l’attribution et la date sont suffisamment documentées. Une ressemblance générale de sujet ou de palette ne suffit pas.",
                "Les différences comptent autant que les ressemblances. Elles peuvent provenir d’une phase, d’un collaborateur, d’une copie, d’un état altéré ou d’une attribution incorrecte de la référence. Le dossier formule plusieurs explications et cherche des indices discriminants au lieu de faire disparaître les écarts.",
                "La circulation des modèles complique l’analyse. Des dessins, gravures, cartons et pratiques d’atelier peuvent produire des compositions proches sans identité de main. La conclusion distingue source commune, copie, variante, participation d’atelier et auteur supposé."
            ]),
            ("7. Comprendre la production d’atelier", [
                "Un atelier peut répartir conception, préparation, exécution, accessoires et finitions. La catégorie atelier de ne décrit pas toujours le même degré d’intervention du maître selon les périodes et institutions. Le dossier explicite l’usage retenu et évite d’imaginer une production solitaire comme norme implicite.",
                "Les collaborations peuvent être internes, ponctuelles ou commerciales. Une œuvre peut réunir plusieurs compétences sans que l’une d’elles soit une restauration. L’enquête examine paiements, formats, répétitions, documents de commande et caractéristiques matérielles pour reconstruire des possibilités, sans attribuer chaque zone par intuition visuelle.",
                "La répétition d’un motif peut signaler une pratique d’atelier, une demande de marché ou une copie ultérieure. Le nombre de versions et leur chronologie sont étudiés. La version la plus célèbre n’est pas nécessairement la première, et la première publiée n’est pas nécessairement la première exécutée."
            ]),
            ("8. Pondérer les preuves concurrentes", [
                "La table d’arguments indique pour chaque élément la proposition concernée, la source, la force, les limites et les interprétations concurrentes. Elle évite une addition mécanique de points. Plusieurs indices dépendants issus du même catalogue ne valent pas trois confirmations indépendantes.",
                "Une preuve discriminante sépare des hypothèses. Une datation incompatible peut exclure un auteur décédé; une provenance continue peut relier l’objet à une commande; une compatibilité de pigment laisse de nombreuses options ouvertes. Le rapport explique pourquoi un élément change ou ne change pas la conclusion.",
                "Le degré d’attribution résulte d’un jugement argumenté, pas d’un pourcentage pseudo-scientifique. Si une institution utilise une échelle interne, celle-ci est définie et accompagnée du raisonnement. Le public reçoit un vocabulaire clair plutôt qu’une précision numérique qui masquerait la nature qualitative de certaines preuves."
            ]),
            ("9. Rédiger la notice scientifique et publique", [
                "La notice scientifique expose l’état de la question, les opinions datées, les analyses, les objections et les recherches nécessaires. Elle cite les documents et conserve les formulations concurrentes. Elle distingue ce qui est établi, probable, possible et non examiné.",
                "La notice publique peut être plus courte sans devenir trompeuse. Elle nomme le degré d’attribution, explique en langage accessible la principale raison et signale les limites pertinentes. Elle n’annonce ni consensus ni découverte lorsque le dossier ne les établit pas.",
                "Toute mise à jour est datée. Les supports numériques, cartels, bases internes et dossiers de prêt sont synchronisés selon une procédure. Une ancienne formulation peut rester dans des publications historiques; le registre indique alors qu’elle correspond à un état antérieur de la recherche."
            ]),
            ("10. Préparer la révision et la responsabilité", [
                "Le dossier nomme les compétences mobilisées: conservation, restauration, histoire de l’art, archives, sciences du patrimoine, photographie ou droit de provenance. Aucune discipline ne décide seule de toutes les questions. La coordination rend les désaccords visibles et précise qui valide la notice finale.",
                "Une nouvelle signature, une analyse ou une archive déclenche un examen proportionné. L’équipe vérifie l’origine de l’information, l’accès à l’objet et les effets d’une éventuelle modification. Elle évite l’annonce publique avant d’avoir contrôlé la portée de l’indice et les objections existantes.",
                "La conclusion contient un plan de recherche: documents à localiser, comparaisons à conduire, zones à examiner et critères qui modifieraient l’attribution. Cette ouverture n’affaiblit pas la notice; elle montre que la proposition est contrôlable, révisable et respectueuse de l’incertitude documentaire."
            ])
        ]
    }
}


def render_sections(items):
    return "".join(
        "<section><h2>" + title + "</h2>" + "".join(
            '<p data-voce-count="lesson">' + paragraph + "</p>" for paragraph in paragraphs
        ) + "</section>"
        for title, paragraphs in items
    )


def update_page(slug, config):
    path = ROOT / "cours" / f"{slug}.html"
    source = path.read_text()
    course_id = re.search(r"VOCE-(?:AI|ART)-\d{3}", source).group(0)
    title = re.search(r"<h1>(.*?)</h1>", source).group(1)

    # Mark only the pre-existing teaching chapters, not objectives, timing,
    # exercises, corrections, bibliography or metadata.
    start = source.index("<section><h2>Le mécanisme</h2>")
    end = source.index("<section><h2>Cas professionnel", start)
    block = source[start:end]
    block = re.sub(r"<p(?![^>]*data-voce-count)([^>]*)>", r'<p data-voce-count="lesson"\1>', block)
    source = source[:start] + block + source[end:]

    insertion = render_sections(config["sections"])
    source = source.replace("<section><h2>Travail sur les références</h2>", insertion + "<section><h2>Travail sur les références</h2>", 1)
    source = source.replace("Version pédagogique 0.4.0 · 18 octobre 2026", f"Version pédagogique {config['version']} · 28 novembre 2026")
    source = source.replace("Accès libre · Séquence de travail: 35 à 45 minutes estimées, comprenant lecture, analyse, production et correction. Durée à confirmer par un pilote; adaptez le temps à votre rythme.", f"Accès libre · Travail estimé : {config['minutes'][0]} à {config['minutes'][1]} minutes en plusieurs séances, étude de cas et révision comprises. Estimation non pilotée.")
    source = source.replace('"version": "0.4.0"', f'"version": "{config["version"]}"', 1)
    source = source.replace('"dateModified": "2026-10-18"', f'"dateModified": "{DATE}"', 1)
    source = source.replace('"creativeWorkStatus": "Work in progress"', '"creativeWorkStatus": "Published"', 1)
    old_desc = re.search(r'<meta name="description" content="([^"]+)"', source).group(1)
    source = source.replace(old_desc, config["description"])
    source = re.sub(r"<p>Temps de travail prévu:.*?</p>", f"<p>Temps de travail prévu: {config['minutes'][0]} à {config['minutes'][1]} minutes estimées en plusieurs séances ; pilote à réaliser.</p>", source, count=1)
    source = source.replace("Réécriture et cas complémentaires: VOCE Association avec assistance IA, 18 octobre 2026.", f"Réécriture développée et cas complémentaires: VOCE Association avec assistance IA, 28 novembre 2026.")
    source = source.replace(f'data-course-id="{course_id}" data-version="0.4.0"', f'data-course-id="{course_id}" data-version="{config["version"]}"')
    path.write_text(source)


for slug, config in COURSES.items():
    update_page(slug, config)

print("Rebuilt:", ", ".join(COURSES))
