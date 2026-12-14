import {createHash} from 'node:crypto';
import {plan} from './plan.mjs';
export function mediaMissions(posts, completed, slots, market='china') {
 if (!Array.isArray(slots) || slots.length!==3 || new Set(slots).size!==3 || slots.some(s=>typeof s!=='string'||!s.startsWith(market+'--'))) throw new Error('Three distinct market slots required');
 return plan(posts,completed,market).map((p,i)=>({slotId:slots[i],missionId:createHash('sha256').update(p.key).digest('hex'),source:p.source,digest:p.digest,market,mission:'editorial-adaptation-draft',status:'planned',publicationVerified:false,inferencePerformed:false,remoteSubmission:false}));
}
