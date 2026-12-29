import {createHash} from 'node:crypto';
export function plan(posts, completed = [], market = 'china') {
 const seen = new Set(completed);
 const out = [];
 for (const p of posts) {
  if (!p.id || !p.text || !/^https:\/\/www\.linkedin\.com\/feed\/update\//.test(p.url || '')) continue;
  const digest = createHash('sha256').update(p.text).digest('hex');
  if (digest !== p.text_sha256) continue;
  const key = digest + ':' + market;
  if (seen.has(key)) continue;
  seen.add(key);
  out.push({key, source:p.url, digest, market, status:'draft-only', publicationVerified:false, providerCandidates:['social-auto-upload','Wechatsync'], providerAuthorized:false});
  if(out.length===3) break;
 }
 return out;
}
