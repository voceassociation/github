"""Complete the eligible teaching volume for AI060 and ART001."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MORE = {
"voce-ai-060": [
 ("17. Tester les interprétations concurrentes", [
  "Pour chaque résultat important, le dossier formule au moins une explication alternative. Un gain peut venir d’un changement de composition, d’un apprentissage ou d’une baisse de demande; une erreur peut venir du modèle, de l’interface, de la règle ou d’une donnée source. L’équipe identifie la mesure qui permettrait de distinguer ces mécanismes.",
  "La contradiction ne consiste pas à opposer une opinion vague. Elle propose un modèle explicatif soutenu par des observations et expose ce qui le rendrait faux. Cette discipline empêche le comité de choisir uniquement le récit compatible avec l’option déjà préférée.",
  "Lorsque les preuves ne départagent pas les hypothèses, la décision reste conditionnelle. Le comité peut réduire le périmètre, organiser un essai ou reporter. Il ne transforme pas l’incertitude en moyenne arbitraire pour obtenir un score apparemment décisif."
 ]),
 ("18. Surveiller les effets sur les personnes", [
  "Les indicateurs techniques sont reliés aux effets réels: délai, refus, recours, charge, accessibilité et erreurs de traitement. Une amélioration de vitesse peut détériorer la possibilité de comprendre ou de contester. Le dossier demande des observations adaptées aux personnes affectées, pas seulement aux opérateurs du système.",
  "Les écarts sont examinés par segment pertinent avec prudence lorsque les effectifs sont faibles. Une moyenne globale peut masquer une dégradation concentrée. Le comité documente les limites de mesure et évite d’inférer une cause ou une caractéristique personnelle à partir d’une simple corrélation.",
  "Les retours qualitatifs sont tracés sans devenir des anecdotes décoratives. Ils servent à identifier des mécanismes, à construire des cas d’essai et à vérifier les procédures de correction. Leur collecte respecte le contexte, les droits et la confidentialité."
 ]),
 ("19. Distinguer preuve de conformité et preuve d’utilité", [
  "Un contrôle documentaire peut montrer qu’une procédure existe sans démontrer qu’elle fonctionne. Un test peut montrer une performance sur un jeu défini sans établir l’utilité dans le processus. Le dossier relie politiques, contrôles techniques, comportements observés et résultats de service au lieu de les présenter comme substituables.",
  "L’utilité dépend de la tâche complète. Une sortie exacte mais trop tardive, impossible à intégrer ou nécessitant une reprise excessive peut ne pas améliorer le service. Le comité mesure le résultat terminé et les ressources mobilisées à chaque frontière.",
  "La conclusion indique la nature de chaque preuve. Elle évite les formulations qui feraient d’un cadre volontaire, d’un audit de management ou d’une démonstration un certificat général de sécurité ou de qualité. Cette précision protège la décision et la communication publique."
 ])
],
"voce-art-001": [
 ("17. Contrôler la bibliographie et les citations", [
  "Chaque référence bibliographique est reliée à l’édition réellement consultée, aux pages et à la formulation pertinente. Une citation reprise d’un catalogue secondaire est identifiée comme telle tant que l’original n’a pas été vu. Cette pratique empêche une attribution de circuler comme consensus par répétition de la même source.",
  "Les changements entre éditions sont comparés. Un auteur peut réviser son opinion, un catalogue raisonné peut ajouter une réserve et une traduction peut simplifier un terme. Le dossier conserve la chronologie intellectuelle et n’assemble pas des phrases de dates différentes comme si elles formaient une position unique.",
  "Les références négatives sont aussi importantes: œuvre refusée, comparaison abandonnée, document jugé non concluant. Les supprimer crée un dossier orienté vers la confirmation. Elles restent décrites avec la raison de leur portée limitée."
 ]),
 ("18. Préparer les images de comparaison", [
  "Les images utilisées pour comparer indiquent source, date, résolution, droits, cadrage et éventuelles corrections. Une différence de balance des blancs ou d’éclairage peut produire un contraste trompeur. Lorsque la couleur est décisive, le dossier privilégie des acquisitions contrôlées ou limite explicitement la conclusion.",
  "Les détails comparés conservent leur emplacement dans l’œuvre. Un agrandissement isolé peut exagérer une ressemblance et faire oublier l’échelle. La planche présente vue générale, zone et dimension, avec des légendes qui distinguent observation et interprétation.",
  "Les outils automatiques de similarité peuvent aider au repérage mais ne décident pas de l’auteur. Leur corpus, leur traitement des copies et leur sensibilité aux reproductions influencent les résultats. Les correspondances deviennent des pistes à examiner par la méthode documentaire et matérielle."
 ]),
 ("19. Produire un dossier durable et transmissible", [
  "Le dossier organise fichiers, métadonnées, versions et droits d’accès. Les images maîtres ne sont pas remplacées par des copies compressées; les transcriptions sont liées aux documents; les analyses conservent leur méthode. Un futur chercheur doit pouvoir reconstruire la conclusion sans dépendre de la mémoire de l’équipe.",
  "Les formats et identifiants sont stables, mais le système accepte les corrections. Une fusion ou séparation d’entités est journalisée. Les liens vers des ressources externes sont accompagnés des éléments nécessaires pour retrouver la référence si l’adresse change.",
  "La transmission inclut les limites: documents non consultés, zones non examinées, droits empêchant la reproduction et compétences absentes. Cette liste évite que l’incomplétude soit oubliée lorsque la notice est reprise dans une exposition, un prêt ou une publication."
 ])
]}

def render(items):
 return "".join("<section><h2>"+t+"</h2>"+"".join('<p data-voce-count="lesson">'+p+"</p>" for p in ps)+"</section>" for t,ps in items)

for slug, items in MORE.items():
 path=ROOT/"cours"/f"{slug}.html"; source=path.read_text()
 source=source.replace("<section><h2>Travail sur les références</h2>",render(items)+"<section><h2>Travail sur les références</h2>",1)
 path.write_text(source)

print("Completed:", ", ".join(MORE))
