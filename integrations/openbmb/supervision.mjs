// #153 is a local, read-only layer over #158 and VOCE's existing slot coordinator.
// This module never calls a provider, changes a lease, marks ARGOS PASS or publishes.
import {createHash} from 'node:crypto';
import {readFile, stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {buildSlots, cohorts, selectSlot, makeBrief} from '../../scripts/voce_global_slots.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const providers = new Set(['zai','kimi','minimax','hunyuan','siliconflow','ark','mimo']);
const qwen = 'Qwen3-8B-Q4_K_M';

export function prepare(catalog, slotId, language, brief, dataClass) {
  const slot = selectSlot(buildSlots(catalog, cohorts), slotId, language);
  const profile = catalog.profiles.find(p => p.id === slot.profile);
  if (!nonempty(profile?.summary)) throw Error('Missing canonical role summary');
  const mission = ['VOCE slot: '+slot.id, 'Data class: '+dataClass,
    'Role: '+profile.summary,
    makeBrief(slot, language, brief, dataClass)].join('\n');
  if (mission.length > 2400) throw Error('Mission exceeds #158 input limit (2400 characters)');
  return {slotId, language, dataClass, profileDigest:slot.profileDigest, mission, missionDigest:hash(mission)};
}

function validResponse(r) {
  return r && nonempty(r.model) && nonempty(r.requestedModel) &&
    nonempty(r.content) && Number.isFinite(Date.parse(r.completedAt));
}

// Inputs are the original prepared mission and untrusted output from reviewMission.
// Structural consistency is not attestation or semantic approval.
export function inspect(catalog, slotId, language, brief, dataClass, result) {
  const task = prepare(catalog,slotId,language,brief,dataClass);
  if (result?.mission !== task.mission) throw Error('Review does not match the exact slot mission');
  const {draft,provider,review} = result;
  if (!validResponse(draft) || draft.model !== qwen || draft.requestedModel !== qwen)
    throw Error('Invalid #158 Qwen draft');
  if (!providers.has(provider) || !validResponse(review) ||
      (provider === 'zai' && (review.model !== 'glm-4.7-flash' || review.requestedModel !== 'glm-4.7-flash')) ||
      Date.parse(review.completedAt) < Date.parse(draft.completedAt))
    throw Error('Invalid or out-of-order #158 review');
  return {schema:'voce.technology-supervision.v1', scope:'local-advisory-structural-check',
    slotId, language, dataClass, profileDigest:task.profileDigest, missionDigest:task.missionDigest,
    draftDigest:hash(draft.content), reviewDigest:hash(review.content),
    provider, draftModel:draft.model, reviewModel:review.model,
    requestedReviewModel:review.requestedModel,
    draftCompletedAt:draft.completedAt, reviewCompletedAt:review.completedAt,
    checks:{slotMissionBinding:true, reviewShape:true, reviewSequence:true},
    status:'advisory-review-received', sourceAuthenticated:false, inferenceVerified:false,
    qualityVerified:false, argosVerdict:null, costVerified:false, incrementalCost:null,
    missionCompleted:false, publicationVerified:false, executionAuthorized:false,
    paidFallback:false, externalActions:false, providerCallsByAdapter:0,
    nextAction:'Independent ARGOS evidence review; existing coordinator retains all execution and publication authority.'};
}
async function boundedRead(file, maxBytes) {
  if (!file || (await stat(file)).size > maxBytes) throw Error('Missing or oversized input file');
  return readFile(file,'utf8');
}
async function main() {
  const [command,slot,language,taskFile,dataClass,reviewFile] = process.argv.slice(2);
  const catalog=JSON.parse(await readFile(new URL('../../voce-connect/catalog.json',import.meta.url),'utf8'));
  const brief=await boundedRead(taskFile,9600);
  if(command==='prepare') {
    // No trailing newline: #158 echoes the exact mission for digest binding.
    process.stdout.write(prepare(catalog,slot,language,brief,dataClass).mission);
  } else if(command==='inspect') {
    const report=inspect(catalog,slot,language,brief,dataClass,JSON.parse(await boundedRead(reviewFile,1024*1024)));
    console.log(JSON.stringify(report,null,2));
  } else throw Error('Use prepare SLOT LANGUAGE TASK.txt public|synthetic or inspect SLOT LANGUAGE TASK.txt public|synthetic REVIEW.json');
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try { await main(); } catch(e) { console.error(e.message); process.exitCode=1; }
}
