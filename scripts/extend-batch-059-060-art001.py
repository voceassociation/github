"""Add the second discipline-specific teaching block to the 28 November batch."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

EXTRA = {
"voce-ai-059": [
 ("11. Traiter les données manquantes et les capteurs", [
  "Une donnée absente reçoit un motif distinct: capteur hors service, véhicule non connecté, valeur rejetée, session non terminée ou transfert interrompu. Remplacer l’absence par zéro créerait une consommation ou un temps fictif. Le rapport compte les absences par véhicule, période et condition afin de vérifier si elles touchent davantage les situations difficiles.",
  "Les horloges des véhicules, bornes et systèmes d’exploitation sont rapprochées. Un décalage peut associer une recharge au mauvais trajet ou faire apparaître une immobilisation inexistante. La méthode conserve l’heure source, le fuseau, la correction appliquée et l’incertitude lorsque la synchronisation ne peut être reconstruite.",
  "Une mesure aberrante n’est pas supprimée sur la seule base de son écart à la moyenne. L’équipe recherche un événement réel, une erreur d’unité, un redémarrage ou une duplication. Les règles de nettoyage sont écrites avant le calcul final et les valeurs exclues restent disponibles pour l’audit."
 ]),
 ("12. Intégrer conducteurs et pratiques d’usage", [
  "Le style de conduite influence la consommation, mais il ne doit pas devenir un classement simpliste des personnes. Le protocole observe vitesse, accélérations, freinage, charge, circulation et mission. Il compare des situations suffisamment proches et utilise les résultats pour former ou adapter l’organisation, non pour attribuer une cause sans contrôler le contexte.",
  "Les consignes sont réalistes. Une conduite très lente peut réduire l’énergie tout en empêchant le respect de l’horaire; une récupération maximale peut être inconfortable ou inadaptée à certaines conditions. Le critère reste le service sûr et achevé, avec consommation, ponctualité et confort examinés ensemble.",
  "La formation est évaluée sur la durée. Une amélioration observée immédiatement peut disparaître lorsque la circulation ou la saison change. Le dossier suit plusieurs missions, conserve les changements de conducteur et distingue apprentissage, sélection des trajets et modification technique."
 ]),
 ("13. Examiner vieillissement et évolution de capacité", [
  "La capacité utile peut évoluer avec l’âge, l’usage et les conditions, mais un indicateur embarqué ne suffit pas à expliquer le mécanisme. Le protocole suit une méthode stable, des conditions comparables et des incertitudes. Il évite de déduire une dégradation précise d’une seule baisse d’autonomie observée.",
  "La décision porte sur la mission. Une réduction de capacité peut rester compatible avec une tournée courte et devenir critique pour une autre. Le tableau relie l’enveloppe disponible aux segments les plus exigeants, aux réserves et aux possibilités de recharge, plutôt qu’à un seuil universel présenté hors contexte.",
  "Les interventions logicielles, remplacements et recalibrages sont versionnés. Une variation après mise à jour peut provenir du calcul affiché autant que de l’état physique. Le dossier demande une preuve appropriée avant d’attribuer la différence et conserve la continuité des séries."
 ]),
 ("14. Concevoir la continuité de service", [
  "Le plan dégradé précise quelles missions sont prioritaires, quels véhicules peuvent se remplacer et quelles limites ne doivent pas être franchies. Il inclut les bornes, l’accès au dépôt, les pièces, les compétences et les communications. Une flotte de réserve sans conducteur ou sans connecteur compatible n’est pas une capacité réelle.",
  "L’exercice de continuité simule plusieurs indisponibilités plausibles: borne principale hors service, véhicule immobilisé, coupure de site ou retard généralisé. L’équipe mesure le temps de détection, de décision et de retour à un service acceptable. Les écarts entre procédure et pratique deviennent des actions suivies.",
  "Les états incertains sont rapprochés. Après une coupure, il peut être impossible de savoir si une session a facturé, si la charge a repris ou si un véhicule est prêt. La reprise vérifie les compteurs et l’état réel avant de réaffecter, plutôt que de faire confiance au dernier message reçu."
 ]),
 ("15. Relier performance locale et infrastructure", [
  "La décision ne s’arrête pas au véhicule. Le dépôt possède une puissance, un raccordement, des règles de partage et éventuellement une production ou un stockage local. Le protocole mesure les pointes, la simultanéité et les contraintes contractuelles sans supposer que la somme des puissances nominales est disponible en permanence.",
  "Une stratégie de charge peut déplacer la consommation, réduire une pointe ou préparer les départs prioritaires. Elle doit toutefois respecter les missions et les limites approuvées. Le dossier compare plusieurs calendriers avec les mêmes besoins de transport et rend visibles les véhicules qui ne seraient pas prêts.",
  "Les changements d’infrastructure sont évalués comme un système: travaux, maintenance, supervision, cybersécurité, accès et secours. Une borne supplémentaire peut ne rien résoudre si le raccordement ou la file d’entrée reste le goulot. La recommandation identifie la contrainte réellement observée."
 ]),
 ("16. Produire un tableau de bord de preuve", [
  "Le tableau de bord montre les missions prévues et réalisées, les passagers- ou tonnes-kilomètres, l’énergie, les recharges, les indisponibilités et les causes. Chaque indicateur possède une définition accessible. Les totaux permettent de revenir aux événements sources et ne sont pas copiés sans provenance dans une présentation.",
  "Les moyennes sont accompagnées de distributions, de périodes et de volumes. Une bonne semaine ne masque pas une journée critique; un véhicule très performant ne compense pas une catégorie de mission non couverte. Les alertes signalent une enquête à ouvrir et ne produisent pas seules une explication causale.",
  "La revue périodique décide de maintenir, modifier ou suspendre les règles. Elle enregistre les actions, responsables et échéances. Le dossier devient ainsi un instrument d’exploitation révisable plutôt qu’un rapport figé utilisé uniquement pour justifier l’achat initial."
 ])
],
"voce-ai-060": [
 ("11. Examiner la qualité et la représentativité des essais", [
  "Le dossier décrit comment les cas ont été choisis, quelles périodes et populations sont couvertes et quels cas ont été exclus. Un résultat favorable sur des dossiers simples ne soutient pas une conclusion sur les exceptions. La représentativité est discutée par rapport au périmètre de décision, pas à une population abstraite.",
  "Les partitions d’évaluation sont protégées contre l’exposition répétée. Si l’équipe a ajusté le système après avoir observé les mêmes cas, le score devient une mesure de correction locale plutôt qu’une preuve indépendante. Une nouvelle série ou une période future est nécessaire pour vérifier le transfert.",
  "Les intervalles, volumes et erreurs rares restent visibles. L’absence d’un événement grave dans un petit échantillon ne démontre pas qu’il est impossible. Le comité ajuste la portée de sa conclusion et demande une surveillance ou un essai ciblé lorsque la conséquence potentielle l’exige."
 ]),
 ("12. Contrôler les changements de version", [
  "Chaque résultat est rattaché à une configuration: modèle, données, instructions, outils, permissions, interfaces et règles métier. Une mise à jour d’un seul composant peut modifier le comportement de bout en bout. Le nom du produit ou du fournisseur ne suffit pas à identifier la version évaluée.",
  "Le plan de changement classe les modifications selon leur portée et définit les essais à répéter. Une correction locale peut nécessiter un test ciblé; un nouveau modèle, une nouvelle action ou une nouvelle population peut imposer une réévaluation plus large. Les critères sont décidés avant l’urgence du déploiement.",
  "Le dossier conserve la possibilité de revenir à une configuration connue et la durée pendant laquelle cette option reste disponible. Il vérifie que les données, schémas et dépendances restent compatibles. Un retour arrière théorique sans artefacts ni procédure testée n’est pas une mesure de maîtrise."
 ]),
 ("13. Auditer les dépendances et fournisseurs", [
  "Le système dépend de services, bibliothèques, données et contrats. Le comité identifie les composants critiques, leurs engagements, leurs changements possibles et les preuves accessibles. Une assurance commerciale ne remplace pas un test du système réellement intégré dans l’organisation.",
  "La réversibilité examine l’export des données, les interfaces, les évaluations, les journaux et les compétences. Changer de fournisseur peut modifier les sorties, les coûts et les droits. Le dossier chiffre les étapes et les périodes de double fonctionnement plutôt que d’affirmer une portabilité générale.",
  "Les incidents externes sont intégrés à la continuité. Le plan définit les modes dégradés, les tâches à suspendre et les communications. Il évite qu’une panne du fournisseur transforme automatiquement une file d’attente en décisions improvisées sans preuve."
 ]),
 ("14. Relier sécurité, confidentialité et décision", [
  "Le dossier cartographie les données, secrets et actions à chaque frontière. Il vérifie minimisation, accès, conservation, journalisation et correction. Une performance élevée n’autorise pas à collecter davantage ni à conserver indéfiniment des données qui ne sont pas nécessaires à la tâche.",
  "Les tests incluent des entrées hostiles, des documents contenant des instructions, des permissions insuffisantes et des tentatives de répétition. Le comité reçoit les effets observés, pas seulement les intentions de conception. Il examine si une défaillance est bloquée avant l’action ou simplement signalée après.",
  "Les journaux doivent permettre l’enquête sans exposer des secrets ou des données excessives. Le dossier précise qui peut les consulter, combien de temps ils sont conservés et comment une personne peut faire corriger une information. La traçabilité et la protection sont conçues ensemble."
 ]),
 ("15. Préparer une communication honnête", [
  "La décision interne et la communication externe utilisent le même périmètre. Un pilote n’est pas présenté comme un déploiement réussi; une estimation n’est pas transformée en économie réalisée. Les limites, conditions et populations non couvertes sont conservées dans les messages destinés aux équipes et aux personnes affectées.",
  "Les indicateurs sont accompagnés de leur méthode. Un pourcentage sans base, période ou exclusions facilite une interprétation excessive. Le comité valide les formulations qui pourraient engager l’organisation et prévoit la correction publique si une information devient inexacte.",
  "Les personnes chargées du support connaissent les conditions d’usage et les chemins de contestation. Une communication claire réduit les usages hors périmètre et les promesses impossibles à tenir. Elle fait partie du contrôle opérationnel, pas d’une étape décorative après la décision."
 ]),
 ("16. Construire la matrice finale de décision", [
  "La matrice met en lignes les critères: résultat, gravité, droits, charge, coût, continuité, sécurité et réversibilité. Les colonnes contiennent preuve, incertitude, seuil, option concernée, responsable et action. Cette structure permet au comité de voir immédiatement les critères satisfaits, conditionnels ou bloquants.",
  "Les critères bloquants ne sont pas compensés par un score global. Une violation grave de droit ou l’impossibilité de reprendre peut arrêter une option même si d’autres dimensions sont favorables. Les pondérations éventuelles sont définies et justifiées avant l’évaluation.",
  "La décision cite la version de la matrice et les réserves. Elle fixe les preuves attendues, les échéances et le prochain décideur. Si aucune option n’est suffisamment soutenue, demander un nouvel essai constitue une décision complète, non un échec de gouvernance."
 ])
],
"voce-art-001": [
 ("11. Identifier inscriptions, marques et étiquettes", [
  "Le revers, le cadre et les éléments de montage peuvent porter numéros, cachets, étiquettes ou annotations. Chaque marque est photographiée avec échelle, position et lumière adaptée avant toute intervention. Le dossier distingue inscription sur l’œuvre, sur un élément rapporté et sur une photographie d’archive.",
  "Un numéro peut correspondre à un inventaire, une vente, un transport ou une restauration. Il ne reçoit pas une signification sur la seule base de sa forme. Le chercheur compare graphie, support et contexte à des ensembles documentés et conserve les correspondances possibles jusqu’à une preuve discriminante.",
  "Les étiquettes peuvent être déplacées ou réutilisées. Leur présence soutient une piste sans démontrer automatiquement l’identité de l’objet à toutes les dates. Le dossier vérifie dimensions, sujet, propriétaire, photographie et autres marques avant de relier l’œuvre à un événement."
 ]),
 ("12. Gérer noms, titres et identifiants", [
  "Un artiste peut être désigné par nom civil, variante linguistique, titre ou nom d’atelier. Les formes sont reliées à un identifiant sans effacer la graphie de la source. Cette séparation évite de créer plusieurs personnes ou de fusionner des homonymes sur la seule ressemblance des noms.",
  "Les titres d’œuvres changent avec les collections, langues et interprétations. Le titre actuel, les titres historiques et les descriptions sont conservés séparément. Une correspondance de titre générique comme paysage ou portrait ne suffit pas à identifier une œuvre dans un inventaire.",
  "Les identifiants internes facilitent la traçabilité mais ne deviennent pas une preuve historique. Le dossier enregistre qui a créé l’identifiant, à quelle date et quelles entités ont été fusionnées ou séparées. Toute correction laisse un lien vers l’état antérieur."
 ]),
 ("13. Documenter l’état et les restaurations", [
  "L’état de conservation influence ce qui est visible. Usure, vernis, repeints, lacunes et déformations peuvent modifier couleur, touche ou dessin. Le dossier indique la date du constat et les conditions d’observation. Une ancienne photographie peut témoigner d’un état différent sans prouver la couleur originale.",
  "Les restaurations sont décrites par documents, images et rapports lorsque disponibles. Une découverte pendant traitement est replacée dans la stratigraphie et la chronologie de l’intervention. Le chercheur distingue ce qui a été révélé de ce qui a été ajouté ou reconstruit.",
  "L’attribution ne dicte pas seule le traitement, et le traitement ne doit pas fabriquer une lisibilité conforme à l’hypothèse préférée. Les responsables compétents évaluent les interventions. Le cours reste un exercice documentaire et ne fournit aucune instruction opérationnelle de restauration."
 ]),
 ("14. Examiner copies, variantes et faux", [
  "Une copie peut être contemporaine, pédagogique, d’atelier, commerciale ou postérieure. Sa relation à un modèle possède un intérêt historique propre. Le dossier décrit les ressemblances, différences, matériaux et provenances sans réduire toute version non autographe à une fraude.",
  "La suspicion de faux exige une méthode et une prudence renforcées. Un anachronisme, une provenance fabriquée ou une signature ajoutée peut soutenir l’enquête, mais l’accusation engage des personnes et des droits. Les conclusions sont attribuées aux experts et aux preuves effectivement disponibles.",
  "Les variantes sont ordonnées sans supposer que la plus aboutie est la première. Les changements de format, de détail ou de technique peuvent refléter atelier, commande ou adaptation. Le dossier propose plusieurs scénarios et indique quels documents ou analyses permettraient de les départager."
 ]),
 ("15. Intégrer le contexte juridique et éthique", [
  "La provenance peut soulever spoliation, exportation, restitution ou droits de communautés. Le dossier signale les périodes et territoires à examiner sans conclure hors compétence. Une chaîne de propriété apparemment continue ne résout pas automatiquement la légalité ou l’éthique de chaque transfert.",
  "Les informations sensibles sont gérées avec proportion. Certaines localisations, coordonnées ou données de propriétaires ne doivent pas être publiées. La notice publique peut présenter l’état de la recherche tout en protégeant les personnes et la sécurité de l’œuvre; le dossier complet reste accessible selon les rôles autorisés.",
  "Les intérêts économiques sont déclarés. Une attribution peut modifier valeur, assurance ou prestige. Cette conséquence n’invalide pas le travail, mais justifie la traçabilité des experts, financements, opinions et changements de notice. La décision scientifique doit pouvoir être examinée indépendamment du résultat commercial attendu."
 ]),
 ("16. Organiser une revue collégiale", [
  "La revue réunit les compétences pertinentes et distribue le dossier avant la réunion. Les participants examinent séparément observation, documents, matériaux, style et provenance. Cette structure réduit le risque qu’un nom prestigieux impose une lecture unique à tous les indices.",
  "Le compte rendu conserve accords, objections et recherches demandées. Une réserve minoritaire n’est pas effacée par la formule consensus si elle porte sur un élément décisif. La notice finale indique le degré retenu et les raisons, tandis que le dossier garde les alternatives examinées.",
  "La date de révision et les déclencheurs futurs sont fixés: nouvelle archive, nouvelle analyse, comparaison ou changement de provenance. L’attribution devient ainsi un état de connaissance gouverné, capable d’évoluer sans transformer chaque mise à jour en annonce spectaculaire."
 ])
]}


def render(items):
    return "".join("<section><h2>"+title+"</h2>"+"".join('<p data-voce-count="lesson">'+p+"</p>" for p in ps)+"</section>" for title, ps in items)


for slug, items in EXTRA.items():
    path = ROOT / "cours" / f"{slug}.html"
    source = path.read_text()
    source = source.replace("<section><h2>Travail sur les références</h2>", render(items)+"<section><h2>Travail sur les références</h2>", 1)
    path.write_text(source)

print("Extended:", ", ".join(EXTRA))
