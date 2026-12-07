// Literal editorial checks. Digit boundaries keep "17" from matching "117".
export function matches(text, phrase) {
  if (!phrase) return [];
  const found = [];
  for (let i = text.indexOf(phrase); i !== -1; i = text.indexOf(phrase, i + 1)) {
    const end = i + phrase.length;
    if (/^\p{Nd}/u.test(phrase) && /\p{Nd}$/u.test(text.slice(Math.max(0,i-2),i))) continue;
    if (/\p{Nd}$/u.test(phrase) && /^\p{Nd}/u.test(text.slice(end,end+2))) continue;
    found.push([i,end]);
  }
  return found;
}
export function check(text, current, old) {
  if (![text,current,old].every(x=>typeof x==='string' && x.trim()) || current.trim()===old.trim()) return {status:'invalid'};
  const approved = matches(text,current.trim()), stale = matches(text,old.trim());
  return {status:stale.length || !approved.length ? 'review':'pass', approved, stale};
}
