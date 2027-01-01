// Vocabulary shared by the public citation gateway and the research form.
const concepts = [
  ['oncology', /肿瘤学|腫瘤學|肿瘤|腫瘤|ऑन्कोलॉजी|علم الأورام|腫瘍学|종양학/gu],
  ['rehabilitation robotics', /康复机器人|康復機器人|リハビリロボット|재활 로봇|روبوتات إعادة التأهيل/gu],
  ['genomics', /基因组学|基因組學|ゲノミクス|유전체학|علم الجينوم/gu],
  ['agent identity', /エージェントの識別|에이전트 신원/gu],
  ['quantum computing', /量子コンピューティング|양자 컴퓨팅/gu],
  ['post-quantum cryptography', /耐量子暗号|양자 내성 암호/gu],
  ['medical research', /医学研究|의학 연구/gu],
  ['education courses', /教育講座|교육 과정/gu],
  ['agent identity', /(?:एआई )?एजेंट(?:ों)? की पहचान|एजेंट पहचान|智能体身份|代理身份|هوية (?:وكيل|الوكلاء|الوكيل)(?: الذكاء الاصطناعي)?/gu],
  ['AI governance', /(?:कृत्रिम बुद्धिमत्ता|एआई)(?: का| की)? (?:शासन|गवर्नेंस)|人工智能治理|人工智慧治理|حوكمة الذكاء الاصطناعي/gu],
  ['agent permissions', /एजेंट(?:ों)? की अनुमति(?:याँ)?|智能体权限|代理权限|صلاحيات (?:وكيل|الوكيل|الوكلاء)/gu],
  ['audit', /लेखा परीक्षा|ऑडिट|审计|審計|تدقيق/gu],
  ['post-quantum cryptography', /后量子密码(?:学)?|後量子密碼(?:學)?|抗量子密码|पोस्ट[ -]?क्वांटम क्रिप्टोग्राफी|التشفير ما بعد الكم|تشفير ما بعد الكم/gu],
  ['quantum computing', /量子计算|量子計算|क्वांटम कंप्यूटिंग|الحوسبة الكمية/gu],
  ['hybrid computing', /混合计算|混合計算|हाइब्रिड कंप्यूटिंग|الحوسبة الهجينة/gu],
  ['scientific publications', /科学出版物|科學出版物|वैज्ञानिक प्रकाशन|المنشورات العلمية/gu],
  ['medical research', /医学研究|醫學研究|चिकित्सा अनुसंधान|البحث الطبي/gu],
  ['education courses', /教育课程|教育課程|शैक्षिक पाठ्यक्रम|الدورات التعليمية/gu],
  ['intellectual capital', /知识资本|知識資本|बौद्धिक पूंजी|رأس المال الفكري/gu],
  ['research', /अनुसंधान|研究|البحث العلمي/gu]
];
export function indexedQuery(value) {
  const original = String(value).trim();
  let terms = original.normalize('NFKC');
  // Every vocabulary pattern contains non-ASCII characters. Skip the regex scan
  // only after NFKC, which may convert fullwidth strings into ASCII.
  if (/[^\x00-\x7f]/.test(terms)) {
    for (const [equivalent, pattern] of concepts) terms = terms.replace(pattern, ' ' + equivalent + ' ');
  }
  return terms.trim().replace(/\s+/g, ' ');
}

