import {research,packet,citationCheck} from '/voce-intelligence-core.mjs';
const $=id=>document.getElementById(id),lang=document.documentElement.lang;
const copy={fr:['Recherche…','Aucune référence pertinente.','Références : ','Échec partiel : ','Recherche indisponible.','Dossier copié.','Copie indisponible : sélectionner le texte.','Citations reconnues : ','Inconnues : ','Aucune citation détectée.','Contrôle syntaxique uniquement, pas une validation des affirmations.'],en:['Searching…','No matching references.','References: ','Partial failure: ','Search unavailable.','Packet copied.','Copy unavailable: select the text.','Recognised citations: ','Unknown: ','No citations detected.','Syntax check only, not validation of claims.'],it:['Ricerca…','Nessun riferimento pertinente.','Riferimenti: ','Errore parziale: ','Ricerca non disponibile.','Dossier copiato.','Copia non disponibile: selezionare il testo.','Citazioni riconosciute: ','Sconosciute: ','Nessuna citazione.','Solo controllo sintattico, non verifica delle affermazioni.']}[lang];
let records=[], originalQuery='';
const outputLanguage=$('vi-language');
const preferred=(navigator.languages||[navigator.language]).map(code=>code.split('-')[0]).find(code=>['hi','zh','ar'].includes(code));
outputLanguage.value=preferred||lang;
function refreshPacket(){
 if(records.length) $('vi-packet').value=packet(originalQuery,records,outputLanguage.value);
 $('vi-copy-status').textContent='';
}
outputLanguage.addEventListener('change',refreshPacket);
const add=(tag,text,parent)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e};
$('vi-form').addEventListener('submit',async e=>{e.preventDefault();if(!$('vi-consent').checked)return;
 $('vi-go').disabled=true;$('vi-status').textContent=copy[0];$('vi-results').replaceChildren();$('vi-packet').value='';$('vi-answer').value='';$('vi-audit').textContent='';$('vi-export').hidden=true;records=[];
 try{const r=await research($('vi-query').value);records=r.sources;originalQuery=r.query;
 if(!records.length){$('vi-status').textContent=copy[1]+' '+({en:'Try keywords in English, French or Italian.',fr:'Essayez des mots-clés en anglais, français ou italien.',it:'Prova parole chiave in inglese, francese o italiano.'}[lang])+(r.failed?' '+copy[3]+r.failed:'');return}
 $('vi-status').textContent=copy[2]+records.length+(r.failed?' · '+copy[3]+r.failed:'');
 records.forEach((s,i)=>{const item=add('article','',$('vi-results'));const title=add('h3','S'+(i+1)+' · ',item);const a=add('a',s.title,title);a.href=s.url;add('p',s.text,item);add('small',[s.date,s.kind,s.scope].filter(Boolean).join(' · '),item)});
 if(r.searchQuery!==r.query) $('vi-status').append(' · '+r.searchQuery);
 refreshPacket();$('vi-export').hidden=false;
 }catch{$('vi-status').textContent=copy[4]}finally{$('vi-go').disabled=false}
});
$('vi-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('vi-packet').value);$('vi-copy-status').textContent=copy[5]}catch{$('vi-packet').focus();$('vi-packet').select();$('vi-copy-status').textContent=copy[6]}});
$('vi-check').addEventListener('click',()=>{const r=citationCheck($('vi-answer').value,records);$('vi-audit').textContent=(r.missing?copy[9]:copy[7]+r.valid.join(', ')+(r.unknown.length?' · '+copy[8]+r.unknown.join(', '):''))+' '+copy[10]});
