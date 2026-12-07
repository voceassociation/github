import {check} from './logic.mjs';
const labels = ['title','intro','example','custom','current','old','copy','check','privacy','agent','pilot','scope','one','clear','invalid','missing','stale','ok','your','pilotBody'];
const copy = {
 en:['Check an announcement','The opening moved to 19 December. Which invitation still says 17 December?','Try the example','Use my text','Approved wording','Previous wording','Public announcement','Check wording','The check runs in this browser. Your text stays on this device.','Add the check to my agent','Join the team pilot','Checks the exact phrases supplied, including case and accents. Translation and other factual details require a separate review.','Wording to review','Wording check passed','Enter your announcement and two different phrases.','Approved wording missing','Previous wording found','Approved wording present','Your announcement','Our team would like to try VOCE on two public announcements. Market and working languages: '],
 fr:['Vérifier mon annonce','Le vernissage est reporté au 19 décembre. Quelle invitation annonce encore le 17 ?','Essayer l’exemple','Utiliser mon texte','Formulation approuvée','Ancienne formulation','Annonce publique','Vérifier les formulations','La vérification se fait dans votre navigateur. Votre texte reste sur cet appareil.','Ajouter ce contrôle à mon agent','Participer au pilote','Le contrôle recherche les formulations exactes, accents et majuscules compris. La traduction et les autres faits demandent une relecture distincte.','Une formulation mérite une relecture','Formulations vérifiées','Saisissez votre annonce et deux formulations différentes.','Formulation approuvée absente','Ancienne formulation repérée','Formulation approuvée présente','Votre annonce','Notre équipe souhaite essayer VOCE sur deux annonces publiques. Marché et langues de travail : '],
 yue:['檢查公告','開幕禮改咗喺12月19日舉行。邊份邀請仲寫住12月17日？','試用範例','用自己嘅文字','已確認嘅字句','舊字句','公開公告','檢查字句','檢查會喺瀏覽器內進行。輸入嘅文字只會留喺呢部裝置。','將檢查加入我嘅代理','報名參加團隊試用','系統只會逐字核對指定字句，包括大小寫同重音。譯文同其他資料要另外核對。','有字句需要覆核','已核對字句','請輸入公告同兩組唔同嘅字句。','搵唔到已確認嘅字句','搵到舊字句','搵到已確認嘅字句','你嘅公告','我哋團隊想用 VOCE 試查兩份公開公告。市場同工作語言：'],
 zh:['核对公告','开幕日期改为12月19日。哪份邀请函还写着12月17日？','试用示例','使用自己的文字','已确认的表述','原来的表述','公开公告','核对表述','核对在浏览器内完成。输入的文字只保留在本设备。','将核对功能加入我的智能体','报名参加团队试用','逐字匹配指定表述，包括大小写和重音。译文和其他事实需要另行核实。','有表述需要复核','表述核对通过','请输入公告及两组不同的表述。','未找到已确认的表述','发现原来的表述','已找到确认的表述','你的公告','我们团队希望用 VOCE 核对两份公开公告。市场和工作语言：']
};
const feedback = {
 en:['Report a pilot use by email','Our team used VOCE on a public announcement. Market: __. This was our first / second distinct announcement. Integrations actually in use: __.'],
 fr:['Signaler un usage pilote par courriel','Notre équipe a utilisé VOCE sur une annonce publique. Marché : __. Première / deuxième annonce distincte. Intégrations effectivement utilisées : __.'],
 yue:['用電郵回報試用情況','我哋已經用 VOCE 核對公開公告。市場：__。呢份係第一份／第二份唔同嘅公告。實際使用中嘅整合：__。'],
 zh:['用邮件反馈试用情况','我们已用 VOCE 核对公开公告。市场：__。这是第一份／第二份不同的公告。实际在用的集成：__。']
};
const examples=[
 {name:'Français',lang:'fr',text:'Le vernissage aura lieu le 19 décembre à 18 h.',approved:'19 décembre',old:'17 décembre'},
 {name:'English',lang:'en',text:'Join us for the opening on 19 December at 6 pm.',approved:'19 December',old:'17 December'},
 {name:'香港粵語',lang:'yue',text:'開幕禮會喺12月17日下午6點舉行。',approved:'12月19日',old:'12月17日'}
];
const $=id=>document.getElementById(id);
const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
let lang='en', mode='example', last=null;
function t(key){
  if(key==='film')return {en:'Watch the 30-second film (French)',fr:'Voir la vidéo de 30 secondes',yue:'睇30秒示範（法文）',zh:'观看30秒演示（法语）'}[lang];
  return copy[lang][labels.indexOf(key)];
}
function showResults(){
  if(!last){$('result').hidden=true;return;}
  const issues=last.some(item=>item.report.status==='review');
  const invalid=last.some(item=>item.report.status==='invalid');
  $('result').hidden=false;
  $('result').querySelector('h2').textContent=t(invalid?'invalid':issues?'one':'clear');
  $('details').replaceChildren();
  if(invalid)return;
  for(const {name,text,report,approved,old} of last){
    const section=node('div',''),title=node('b',name||t('your'));section.append(title);
    const why=[];
    if(report.stale.length)why.push(t('stale')+' · '+old);
    if(!report.approved.length)why.push(t('missing')+' · '+approved);
    if(!why.length)why.push(t('ok')+' · '+approved);
    section.append(node('p',why.join(' / ')));
    if(report.stale.length){
      const p=node('p','');let end=0;
      for(const [a,b] of report.stale){
        if(a<end)continue;
        p.append(text.slice(end,a),node('mark',text.slice(a,b)));end=b;
      }
      p.append(text.slice(end));section.append(p);
    }
    $('details').append(section);
  }
  if(mode==='custom'){
    const [label,body]=feedback[lang],link=node('a',label);
    link.href='mailto:contact@voce.life?subject=VOCE%20pilot%20usage&body='+encodeURIComponent(body);
    $('details').append(link);
  }
}
function setLanguage(value){
  lang=Object.hasOwn(copy,value)?value:'en';document.documentElement.lang=lang;
  $('locale').value=lang;document.title=t('title')+' · VOCE Intelligence';
  document.querySelectorAll('[data-k]').forEach(e=>e.textContent=t(e.dataset.k));
  $('join').href='mailto:contact@voce.life?subject=VOCE%20Intelligence%20pilot&body='+encodeURIComponent(t('pilotBody'));
  showResults();
}
function setMode(next){
  mode=next;last=null;showResults();
  $('editor').hidden=mode!=='custom';$('sample').hidden=mode!=='example';
  for(const id of ['example','custom'])$(id).setAttribute('aria-pressed',String(mode===id));
  if(mode==='custom')$('approved').focus();
}
for(const x of examples){const row=node('article','');row.lang=x.lang;row.append(node('b',x.name),node('p',x.text));$('versions').append(row);}
$('example').onclick=()=>setMode('example');$('custom').onclick=()=>setMode('custom');
$('locale').onchange=()=>setLanguage($('locale').value);
$('editor').addEventListener('input',()=>{last=null;showResults();});
$('form').addEventListener('submit',e=>{
  e.preventDefault();
  const rows=mode==='example'?examples:[{text:$('copy').value,approved:$('approved').value,old:$('old').value}];
  last=rows.map(x=>({...x,report:check(x.text,x.approved,x.old)}));showResults();
  $('result').scrollIntoView({block:'nearest'});
});
const requested=new URLSearchParams(location.search).get('lang')||navigator.language;
setLanguage(/^zh-HK|^yue/i.test(requested)?'yue':requested.split('-')[0].toLowerCase());
