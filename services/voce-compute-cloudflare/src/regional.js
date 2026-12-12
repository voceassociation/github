import network from '../../../data/voce-global-agent-network.json' with {type:'json'};

const slots=new Map(network.cohorts.flatMap(cohort=>network.profileIds.map(profile=>[`${cohort.id}--${profile}`,cohort.languages])));
if(slots.size!==800) throw Error('Regional catalogue mismatch');

export function validateRegionalTask(input){
  if(!input||typeof input!=='object'||input.kind!=='synthetic-copy-check'||input.dataClass!=='synthetic') throw Error('Synthetic copy check only');
  const {slotId,language,text,approved,superseded}=input;
  if(typeof slotId!=='string'||!slots.has(slotId)||typeof language!=='string'||!slots.get(slotId).includes(language)) throw Error('Unknown regional slot or language');
  for(const value of [text,approved,superseded]) if(typeof value!=='string'||!value||value.length>500) throw Error('Bounded strings required');
  if(approved===superseded) throw Error('Wording must differ');
  return {kind:input.kind,dataClass:input.dataClass,slotId,language,text,approved,superseded};
}

export function runRegionalTask(task){
  const positions=[];let at=0;
  while((at=task.text.indexOf(task.superseded,at))!==-1){const start=Array.from(task.text.slice(0,at)).length;positions.push({start,end:start+Array.from(task.superseded).length});at+=task.superseded.length;}
  return {decision:positions.length||!task.text.includes(task.approved)?'review':'pass',supersededPositions:positions,positionUnit:'Unicode code points',approvedPresent:task.text.includes(task.approved),method:'exact-string-check',modelUsed:false,externalAgentConnected:false};
}
