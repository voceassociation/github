import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function analyse(rows) {
 const groups=new Map(), seen=new Set();
 for(const r of rows){
 if(!r.provider||!r.metric||!r.source||!r.date||!Number.isFinite(r.value)||r.value<0||r.status!=='verified')continue;
 const key=JSON.stringify([r.provider,r.metric,r.region??'global',r.unit??'count']);
 const id=JSON.stringify([key,r.date]);
 if(seen.has(id))throw new Error('Duplicate observation: '+id);
 seen.add(id); if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);
 }
 return [...groups].map(([key,rs])=>{
 rs.sort((a,b)=>a.date.localeCompare(b.date));const latest=rs.at(-1);
 const compare=days=>{const d=new Date(latest.date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-days);const prior=rs.find(r=>r.date===d.toISOString().slice(0,10));return prior&&prior.value>0?(latest.value/prior.value-1)*100:null};
 return {series:JSON.parse(key),latest:latest.value,date:latest.date,source:latest.source,change7d:compare(7),change28d:compare(28)};
 });
}
export function prioritize(items){
 return items.filter(x=>x.authorized===true&&x.evidence&&x.url&&Number.isFinite(x.relevance)&&Number.isFinite(x.confidence)&&x.relevance>=0&&x.relevance<=1&&x.confidence>=0&&x.confidence<=1).map(x=>({...x,score:x.relevance*x.confidence})).sort((a,b)=>b.score-a.score).filter((x,i,a)=>a.findIndex(y=>y.url===x.url&&y.locale===x.locale)===i);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
 const output={schema:'voce.growth-engine.v1',generated_at:new Date().toISOString(),metrics:analyse(input.observations??[]),opportunities:prioritize(input.opportunities??[]),status:(input.observations??[]).some(r=>r.status==='verified')?'review_metrics':'no_verified_data'};
 writeFileSync(process.argv[3],JSON.stringify(output,null,2)+'\n');
}
