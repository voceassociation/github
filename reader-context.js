import { READINGS } from './reader-context-data.js';

const COPY = {
  fr: {
    title: 'Lire, vérifier, citer', readings: 'Lectures associées', original: 'Original en français',
    editorial: 'Archive éditoriale de VOCE Association. L’attribution collective ne désigne pas les auteurs des études citées. La date et le lien de publication originale sont conservés avec le texte.',
    method: 'Les archives éditoriales, les cours et les travaux de recherche sont des ressources distinctes. Les cours conservent leur statut de développement et de revue. Un DOI ne démontre pas à lui seul une évaluation par les pairs. Les synthèses de santé ne constituent ni des études cliniques de VOCE ni une validation scientifique indépendante.',
    cite: 'Pour citer une ressource utilisée, indiquez son titre, VOCE Association, sa date et son URL permanente. Les partenaires peuvent créer un lien vers cet original. Les droits du corpus restent applicables.',
    navigation: 'Ces rapprochements facilitent la lecture. Ils n’établissent ni validation scientifique ni relation probante dans Atlas.',
    about: 'Méthode éditoriale et attribution', research: 'Travaux de recherche', rights: 'Droits du corpus', date: 'Publié le'
  },
  en: {
    title: 'Read, verify, cite', readings: 'Related reading', original: 'French original',
    editorial: 'Editorial archive by VOCE Association. Collective attribution does not identify the authors of the cited studies. The original publication date and source link are preserved with the text.',
    method: 'Editorial archives, courses and research outputs are distinct resources. Courses retain their stated development and review status. A DOI alone does not demonstrate peer review. Health summaries are neither VOCE clinical studies nor independent scientific validation.',
    cite: 'When citing a resource you use, include its title, VOCE Association, date and permanent URL. Partners can link to that original. Corpus rights continue to apply.',
    navigation: 'These reading connections do not establish scientific validation or evidence relations in Atlas.',
    about: 'Editorial method and attribution', research: 'Research outputs', rights: 'Corpus rights', date: 'Published'
  },
  it: {
    title: 'Leggere, verificare, citare', readings: 'Letture correlate', original: 'Originale in francese',
    editorial: 'Archivio editoriale di VOCE Association. L’attribuzione collettiva non identifica gli autori degli studi citati. La data e il collegamento alla pubblicazione originale sono conservati con il testo.',
    method: 'Archivi editoriali, corsi e lavori di ricerca sono risorse distinte. I corsi mantengono lo stato di sviluppo e revisione dichiarato. Un DOI, da solo, non dimostra una revisione tra pari. Le sintesi sulla salute non sono studi clinici di VOCE né validazioni scientifiche indipendenti.',
    cite: 'Per citare una risorsa utilizzata, indicate titolo, VOCE Association, data e URL permanente. I partner possono collegarsi a questo originale. Restano applicabili i diritti del corpus.',
    navigation: 'Questi collegamenti facilitano la lettura senza stabilire una validazione scientifica o relazioni probatorie in Atlas.',
    about: 'Metodo editoriale e attribuzione', research: 'Lavori di ricerca', rights: 'Diritti del corpus', date: 'Pubblicato il'
  }
};
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function readerGroup(text = '') {
  if (/cancer|clinical|clinique|CAR-T|oncolog|sonesitatug/i.test(text)) return 'health';
  if (/\bart\b|patrimoine|heritage|hopper|altino|gaud[ií]|sagrada|mus[eé]e/i.test(text)) return 'art';
  if (/cogni|cerve|brain|neuro|attention|m[eé]moire|zoom|adolescent|voix/i.test(text)) return 'cognition';
  if (/governance|gouvernance|\bIA\b|\bAI\b|\bERP\b|\bMCP\b|agent|mod[eè]le/i.test(text)) return 'governance';
  return 'general';
}

export function readerContextForPath(pathname) {
  const path = pathname.replace(/\.html$/, '').replace(/\/+$/, '');
  const match = path.match(/^\/(?:(fr|en|it)\/)?(archive|governance|research|publications|cours|technoference|art|about)(\/[^?#]*)?$/);
  if (!match) return null;
  const [, prefix, page, suffix] = match;
  // Dynamic archive records supply their own context; do not treat an unknown path as an article.
  if (suffix && page !== 'cours') return null;
  const lang = prefix || (page === 'cours' ? 'fr' : 'en');
  const group = page === 'governance' ? 'governance' : page === 'technoference' ? 'cognition'
    : page === 'art' ? 'art' : page === 'cours' ? readerGroup(suffix || 'AI') : 'general';
  return {lang, group, method: page === 'about'};
}

export function renderReaderContext({lang = 'en', group = 'general', method = false, item = null} = {}) {
  if (!COPY[lang]) lang = 'en';
  const candidates = READINGS.filter(r => r.id !== item?.id && r.url !== item?.canonical_url);
  const selected = method ? [] : group === 'general' && !item
    ? ['governance', 'cognition', 'art'].map(topic => candidates.find(r => r.group === topic)).filter(Boolean)
    : candidates.filter(r => r.group === group).slice(0, 3);
  const panels = Object.entries(COPY).map(([language, copy]) => {
    const rows = selected.map((r, i) => `<a class="link-row" href="${escape(r.url)}"><div class="label">${String(i + 1).padStart(2, '0')}</div><div><h3>${escape(r.title)}</h3><p>${escape(r.date)} · ${copy.original}</p></div><div class="go">→</div></a>`).join('');
    const citation = item ? `<p>${copy.date} ${escape(item.date_published)} · VOCE Association · ${escape(item.title)}. <a href="${escape(item.canonical_url)}">${escape(item.canonical_url)}</a></p>` : '';
    return `<div data-reader-language="${language}" lang="${language}"${language === lang ? '' : ' hidden'}><h2>${copy.title}</h2>${item ? `<p>${copy.editorial}</p>` : ''}${method || item ? `<p>${copy.method}</p><p>${copy.cite}</p>${citation}` : ''}${rows ? `<h3>${copy.readings}</h3><div class="link-rows">${rows}</div><p class="signal">${copy.navigation}</p>` : ''}<p><a href="/about#editorial-method">${copy.about}</a> · <a href="/research">${copy.research}</a> · <a href="/CORPUS_RIGHTS.txt">${copy.rights}</a></p></div>`;
  }).join('');
  return `<section class="chapter" data-reader-context${method ? ' id="editorial-method"' : ''}>${panels}</section>`;
}

export function archiveReaderContext(item) {
  return renderReaderContext({item, lang: item.language || 'fr', group: readerGroup((item.title || '') + ' ' + (item.text || '').slice(0, 600))});
}
