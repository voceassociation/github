// Vocabulary shared by the public citation gateway and the research form.
const concepts = [
  ['agent identity', /(?:एआई )?एजेंट(?:ों)? की पहचान|एजेंट पहचान|智能体身份|代理身份|هوية (?:وكيل|الوكلاء|الوكيل)(?: الذكاء الاصطناعي)?/gu],
  ['AI governance', /(?:कृत्रिम बुद्धिमत्ता|एआई)(?: का| की)? (?:शासन|गवर्नेंस)|人工智能治理|人工智慧治理|حوكمة الذكاء الاصطناعي/gu],
  ['agent permissions', /एजेंट(?:ों)? की अनुमति(?:याँ)?|智能体权限|代理权限|صلاحيات (?:وكيل|الوكيل|الوكلاء)/gu],
  ['audit', /लेखा परीक्षा|ऑडिट|审计|審計|تدقيق/gu],
  ['research', /अनुसंधान|研究|البحث العلمي/gu]
];
export function indexedQuery(value) {
  const original = String(value).trim();
  let terms = original.normalize('NFKC');
  for (const [equivalent, pattern] of concepts) terms = terms.replace(pattern, ' ' + equivalent + ' ');
  return terms.trim().replace(/\s+/g, ' ');
}
