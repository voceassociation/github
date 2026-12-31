import {readFileSync,writeFileSync} from 'node:fs';
const profile='https://www.linkedin.com/in/voce-association-0030763b6/';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function build(items){
 const seen=new Set();
 return items.filter(x=>x.approved===true&&x.title&&x.summary&&x.locale&&x.source&&/^https:\/\/voce\.life\//.test(x.source)).flatMap(x=>{
 const key=x.source+'|'+x.locale;if(seen.has(key))return [];seen.add(key);
 return [{source:x.source,locale:x.locale,title:x.title,summary:x.summary,linkedin:profile,html:'<article lang="'+esc(x.locale)+'"><h2><a href="'+esc(x.source)+'">'+esc(x.title)+'</a></h2><p>'+esc(x.summary)+'</p><a href="'+profile+'">Follow VOCE on LinkedIn</a></article>',status:'ready_for_authorized_distribution'}];
 });
}
const input=JSON.parse(readFileSync(process.argv[2],'utf8'));writeFileSync(process.argv[3],JSON.stringify({schema:'voce.growth-distribution.v1',items:build(input.items??[])},null,2));
