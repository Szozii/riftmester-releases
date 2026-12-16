/* RiftMester 4.0 preview. Same UI for the local server, web and offline sample. */
(()=>{
"use strict";
const preview=window.RIFT_PREVIEW, E=window.RiftEconomy;
const bridge=window.RMStudioHost;
const host=()=>bridge?.state??(typeof S==='undefined'?{}:S);
const lang=()=>bridge?.lang??(typeof LANG==='undefined'?'hu':LANG);
const chooseChampion=bridge?.selectChampion??(typeof pickChamp==='function'?pickChamp:null);
const clean=v=>String(v??'').replace(/[<>"'&]/g,k=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[k]));
const pick=(hu,en)=>english?en:hu;
const paths={
 home:'M3 10 12 3l9 7v11h-7v-7h-4v7H3z',star:'m12 2 3 6.6 7 1-5 5 1 7-6-3.5L6 22l1-7-5-5 7-1z',draft:'M4 3l14 14m-8 1 9-9M4 3l5 1 10 10M5 19l10-10m1 11 5-5M3 16l5 5',audio:'M3 9h4l5-4v14l-5-4H3zm13 0q3 3 0 6m3-9q6 6 0 12',mute:'M3 9h4l5-4v14l-5-4H3zm13 0 6 6m0-6-6 6',

 pulse:'M2 12h5l4-9 4 17 3-8h4',plan:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
 chart:'M4 20V10m7 10V4m7 16v-7M2 20h20',coach:'M12 3 3 7v5q1 6 9 10 8-4 9-10V7zM8 12l3 3 5-6',
 gear:'M4 6h7m4 0h5M4 18h3m4 0h9M4 12h10m4 0h2M11 4v4m5 2v4M8 16v4',
 back:'M20 12H4m7-7-7 7 7 7',close:'M5 5l14 14M5 19 19 5',redo:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
 play:'M6 4v16l13-8z',pause:'M8 5v14m8-14v14',check:'m4 12 5 5L20 6',
 arrow:'M4 12h16m-7-7 7 7-7 7',plus:'M4 12h16M12 4v16',down:'m6 9 6 6 6-6',
 save:'M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-7h9v7',
 small:'M3 9h6V3m12 12h-6v6M3 21l6-6m6-6 6-6',big:'M3 9V3h6m12 12v6h-6M3 3l6 6m6 6 6 6',
 coin:'M3 8a9 4 0 1 0 18 0 9 4 0 1 0-18 0M3 8v8c0 5 18 5 18 0V8M3 12c0 5 18 5 18 0',
 clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',book:'M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-5-2-10 1v14',
 bag:'M5 7h14l2 14H3zM9 10V6a3 3 0 1 1 6 0v4',copy:'M8 8h13v13H8zM4 16H3V3h13v1'
};
const ico=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const logo='<svg class="sig" width="46" height="40" viewBox="0 0 52 42" aria-hidden="true"><path fill="#f3cd81" d="M1 4h23L13 18h-3l11 18H10L1 22l10-11H6zM19 19 26 9l8 9L51 1l-6 35h-9l4-17-7 7-6-6-3 8z"/><path fill="#b68e49" d="m45 36-9-9 4-8zM1 4l5 7 5 0z"/></svg>';
const portraits=['412','267','89','432','111','40'];
const frame=document.createElement(preview?'main':'dialog');
frame.id='riftStudio';
frame.setAttribute('aria-label','RiftMester Studio');
document.body.append(frame);
const $=q=>frame.querySelector(q);
let statIndex=0,matchIndex=-1;
let db,staticData,english=false,page='pulse',compact=false,champ='412',variant=0,plans={},session,
    timer,toastID,dragIndex=-1,viewTick,dialogType='',activeLive=false,lastSample=0,pausedFeed=false;
const btn=(a,t,i='',cl='',attrs='')=>'<button type="button" class="'+cl+'" data-a="'+a+'" '+attrs+'>'+(i?ico(i):'')+t+'</button>';
const iconBtn=(a,title,i,cl='')=>btn(a,'',i,'square '+cl,'title="'+clean(title)+'" aria-label="'+clean(title)+'"');
const shortList=()=>portraits.filter(k=>staticData.champions[k]).map(k=>{
 const c=staticData.champions[k];
 const url=c.pic||'https://ddragon.leagueoflegends.com/cdn/'+encodeURIComponent(staticData.version)+'/img/champion/'+encodeURIComponent(c.id)+'.png';
 return btn('selectChamp:'+k,'<img alt="" src="'+url+'">','',k===champ?'picked':'','title="'+clean(c.name)+'" aria-label="'+clean(c.name)+'" aria-pressed="'+(k===champ)+'"');
}).join('');
const name=id=>clean(english&&db[id]?.en||db[id]?.name||'#'+id);
const pic=id=>db[id]?.pic||'https://ddragon.leagueoflegends.com/cdn/'+encodeURIComponent(staticData.version)+'/img/item/'+Number(id)+'.png';
const item=(id,done=false)=>'<span class="item '+(done?'done':'')+'">'+(id?'<img src="'+pic(id)+'" alt="'+name(id)+'" title="'+name(id)+'">':ico('plus'))+(done?'<i>'+ico('check')+'</i>':'')+'</span>';
function defaultPlan(){
 const heal=['40','267','16','117','37','350','902'].includes(champ);
 return {ids:variant?['3009','2065','4005','3107']:heal?['3158','6617','3107','3504']:['3009','3190','3109','3107'],note:'',focus:[]};
}
const key=()=>champ+'-'+variant;
const plan=()=>plans[key()]??=(defaultPlan());
function readPlan(){
 try{
  const a=JSON.parse(localStorage.getItem('rm4.plan.'+key()));
  if(a && Array.isArray(a.ids)&&a.ids.length>0&&a.ids.length<=6&&a.ids.every(id=>typeof id==='string'&&/^\d+$/.test(id)&&db[id]?.sr&&db[id].purchasable))
    plans[key()]={ids:a.ids,note:String(a.note||'').slice(0,320),focus:[]};
 }catch{}
}
function save(){
 try{localStorage.setItem('rm4.plan.'+key(),JSON.stringify(plan()));toast(pick('A tervet mentettük ezen az eszközön.','Saved on this device.'))}
 catch{toast(pick('A böngésző nem engedi a mentést.','Storage is unavailable.'))}
}
function toast(msg){
 const el=$('.notice');if(!el)return;el.textContent=msg;el.hidden=false;clearTimeout(toastID);toastID=setTimeout(()=>el.hidden=true,3200);
}
function resetTimer(duration=60){timer={duration,remaining:duration,end:0};}
function resetDemo(){
 session={gold:820,slots:['3865','3009','3067','1029',null,null],counts:[],sec:872,started:performance.now(),
   target:plan().ids[1]||plan().ids[0],history:[],sr:true,undo:null,checks:[]};
 resetTimer();activeLive=false;pausedFeed=false;lastSample=0;
}
function clock(){return session.sec+(!session.started?0:(performance.now()-session.started)/1000)}
function current(){return E.quote(db,session.target,session.slots.filter(Boolean),session.gold)}
function changeChamp(k){
 if(!staticData.champions[k])return;
 matchIndex=-1;champ=k;if(!plans[key()])readPlan();
 session.target=plan().ids[1]||plan().ids[0];
}
function syncLive(){
 if(preview)return;
 const st=host().lcu, v=E.sample(st);
 if(st?.inGame&&(!v||!staticData.champions[v.key])&&!activeLive){
  activeLive=true;pausedFeed=true;session.waiting=true;session.sec=0;session.started=0;session.slots=Array(6).fill(null);session.history=[];
  if(staticData.champions[st.championKey])changeChamp(st.championKey);
  render();return;
 }
 if(!v||!staticData.champions[v.key]){
  if(activeLive&&!pausedFeed){pausedFeed=true;session.sec=clock();session.started=0;render()}
  return;
 }
 if(lastSample===st.studioSample)return;
 lastSample=st.studioSample;
 const newGame=!activeLive||session.waiting||v.sec+10<session.sec||champ!==v.key;
 if(newGame){
  resetTimer();activeLive=true;session.waiting=false;session.history=[];session.checks=[];session.undo=null;
  changeChamp(v.key);
 }
 const prev=session.slots,refresh=newGame||pausedFeed||session.sr!==v.sr||session.gold!==v.gold||String(prev)!==String(v.slots)||String(v.counts)!==String(session.counts);
 pausedFeed=false;
 if(!newGame && String(prev)!==String(v.slots)){
  const old=prev.filter(Boolean);
  for(const id of v.slots.filter(Boolean)){
   const idx=old.indexOf(id);
   if(idx<0)session.history.push({id,sec:v.sec,gold:v.gold});else old.splice(idx,1);
  }
 }
 Object.assign(session,v,{started:performance.now()});
 if(refresh&&(!dialogType||newGame)){
  if(newGame||$('.warn')||!$('.state'))render();
  else if(page==='pulse'){
   const at=document.activeElement?.dataset?.a;
   $('.purchase').outerHTML=target();
   const temp=document.createElement('template');temp.innerHTML=live();
   $('.equipment').replaceWith(temp.content.querySelector('.equipment'));
   if(at==='goal'||at==='recipe')frame.querySelector('[data-a="'+at+'"]')?.focus({preventScroll:true});
  }
 }
}
function boot(){
 staticData=preview||host().st;
 if(!staticData?.items||!staticData?.champions){
  const opener=document.getElementById('rmStudioOpen');
  if(opener){
   opener.title='Az alapadatok még töltődnek…';
   const label=opener.querySelector('span');if(label){label.textContent='…';setTimeout(()=>label.textContent='Studio 4.1',1200)}
  }
  return;
 }
 db=staticData.items;
 english=!preview&&lang()==='en';
 if(!preview){frame.showModal();frame.scrollTop=0}
 if(!session){
  compact=false;champ='412';variant=0;
  if(!preview&&staticData.champions[host().champKey])champ=host().champKey;
  readPlan();resetDemo();page=host().lcu?.inGame?'pulse':'home';matchIndex=-1;
 }
 syncLive();render();clearInterval(viewTick);
 viewTick=setInterval(()=>{if(!document.hidden){syncLive();tick()}},250);
}
const draft=window.RM_DRAFT4;
let trio=['Jinx','Ezreal','Lulu'],ban='',poolOnly=false,archetype='',sound=false,audio;
let starred=[];
try{const a=JSON.parse(localStorage.getItem('rm4.pool'));if(Array.isArray(a))starred=Object.keys(draft.support).filter(id=>a.includes(id))}catch{}
const cid=id=>Object.keys(staticData.champions).find(k=>staticData.champions[k].id===id);
const heroName=id=>clean(staticData.champions[cid(id)]?.name||staticData.carry?.[id]?.name||id);
function face(id){
 const src=staticData.champions[cid(id)]?.pic||staticData.carry?.[id]?.pic||'https://ddragon.leagueoflegends.com/cdn/'+encodeURIComponent(staticData.version)+'/img/champion/'+encodeURIComponent(id)+'.png';
 return '<img class="face" alt="" src="'+src+'">';
}
function scene(id){
 return staticData.splash?.[id]||'https://ddragon.leagueoflegends.com/cdn/img/champion/splash/'+encodeURIComponent(id)+'_0.jpg';
}
function tile(k,h,detail){
 return btn('page:'+k,'<div><b>'+h+'</b><small>'+detail+'</small></div>'+ico('arrow'),k,'tile');
}
function shortcuts(){
 if(preview)return '';
 const links=[['build',pick('Rúnák és build','Runes and build')],['cs',pick('Élő draft','Client draft')],['stats',pick('Profil','Profile')],['champions',pick('Hőstár','Champions')],['tierlist','Tier list'],['meta','Meta'],['patch','Patch'],['favorites',pick('Kedvencek','Favorites')],['esport','Esport']];
 return '<div class="jump">'+links.filter(([k])=>!window.RM_WEB||window.RM_WEB.state.agent||!['cs','stats','esport'].includes(k)).map(([k,t])=>btn('go:'+k,t)).join('')+btn('go:settings',pick('Beállítások','Settings'),'gear')+'</div>';
}
function home(){
 const c=staticData.champions[champ],p=plan();
 const id=c.id;
 const hint=activeLive?(pausedFeed?pick('Adatokra várunk','Waiting for data'):pick('Meccs folyamatban','In game')):pick('Saját felkészülés','Practice desk');
 const matches=(preview?.recent||host().stats?.recent||[]).filter(m=>String(m.c)===champ&&m.dur>=300&&!m.remake&&[400,420,430,440,490].includes(m.q)).slice(0,10);
 const actions=activeLive?btn('page:pulse',pick('Meccs megnyitása','Match view'),'pulse','primary'):btn('page:draft',pick('Hősválasztás','Draft room'),'draft','primary');
 const cards=(starred.length?starred:['Thresh','Braum','Nami','Leona','Bard','Rakan']).filter(id=>cid(id)).slice(0,6);
 return '<div class="feature"><img class="wall" src="'+scene(id)+'" alt=""><div class="front"><div class="eyebrow"><em></em>'+hint+'</div><h1>'+ (activeLive?clean(c.name):btn('champ',clean(c.name)+ico('down')) )+'</h1><p>'+clean(c.title||draft.support[id]?.type||'')+'</p><div class="mainactions">'+actions+btn('page:plan',pick('Tárgyterv','Build plan'),'plan','secondary')+'</div></div></div>'+
 shortcuts()+'<div class="homeduo"><section><div class="line"><h2>'+pick('Aktív tárgyterv','Active build')+'</h2>'+iconBtn('page:plan',pick('Szerkesztés','Edit'),'arrow')+'</div><div class="itemsline">'+p.ids.map((v,i)=>btn('set:'+i,item(v),'','', 'aria-label="'+name(v)+'"')).join('')+'</div><small>'+pick('Katalógusérték','Catalog value')+' · '+p.ids.reduce((s,v)=>s+(db[v]?.gold||0),0)+' G</small></section>'+
 '<section><div class="line"><h2>'+pick('Meccsforma','Match form')+'</h2>'+iconBtn('page:chart',pick('Elemzés','Review'),'arrow')+'</div>'+
 (matches.length?'<div class="wl">'+matches.slice().reverse().map(m=>'<span class="'+(m.win?'won':'lost')+'">'+(m.win?pick('Gy','W'):pick('V','L'))+'</span>').join('')+'</div><small>'+(preview?pick('Minta','Sample')+' · ':'')+matches.filter(m=>m.win).length+' / '+matches.length+' '+pick('győzelem','wins')+'</small>':'<p>'+pick('Nincs betöltött meccs ezzel a hőssel.','No loaded matches for this champion.')+'</p>')+'</section></div>'+
 (!activeLive?'<div class="line"><h2>'+pick(starred.length?'Saját hőseim':'Kiemelt supportok',starred.length?'My pool':'Featured supports')+'</h2>'+btn('page:draft',pick('Összes hős','All champions')+ico('arrow'),'','text')+'</div><div class="heroShelf">'+cards.map(s=>btn('selectChamp:'+cid(s),'<img alt="" src="'+scene(s)+'"><b>'+heroName(s)+'</b>','',s===id?'marked':'')).join('')+'</div>':'')+
 '<div class="tasks">'+tile('pulse',pick('Meccs közben','Live match'),pick('Célár és időzítő','Price and timer'))+tile('coach',pick('Gyakorlás','Practice'),pick('Support önértékelés','Support self-review'))+tile('chart',pick('Elemzés','Review'),pick('Saját trendek','Your trends'))+'</div>';
}
const typeName=t=>({Catcher:pick('Elkapás','Catcher'),Warden:pick('Védelem','Warden'),Engage:pick('Kezdeményezés','Engage'),Enchanter:pick('Erősítés','Enchanter'),Mage:pick('Mágus','Mage'),Carry:'Carry'})[t]||t;
function matchup(id){
 const entries=[];
 if(draft.carry[trio[0]]?.pair.includes(id))entries.push(['won',pick('Jó páros','Synergy'),trio[0]]);
 if(draft.carry[trio[1]]?.against.includes(id))entries.push(['won',pick('Előny','Edge'),trio[1]]);
 if(draft.support[trio[2]]?.bad.includes(id))entries.push(['won',pick('Előny','Edge'),trio[2]]);
 if(draft.support[id]?.bad.includes(trio[2]))entries.push(['lost',pick('Nehéz','Risk'),trio[2]]);
 return entries;
}
function draftView(){
 const slot=(i,t,v,ids)=>'<label><span>'+t+'</span><div>'+(v?face(v):ico('plus'))+'<select data-slot="'+i+'" aria-label="'+t+'"><option value="">'+pick('Ismeretlen','Unknown')+'</option>'+ids.filter(x=>x===v||![...trio,ban].includes(x)).map(id=>'<option value="'+id+'" '+(v===id?'selected':'')+'>'+heroName(id)+'</option>').join('')+'</select></div></label>';
 const all=Object.keys(draft.support).filter(id=>cid(id));
 const pool=all.filter(id=>id!==trio[2]&&id!==ban&&(!poolOnly||starred.includes(id))&&(!archetype||draft.support[id].type===archetype));
 const carry=Object.keys(draft.carry);
 const id=staticData.champions[champ].id;
 return '<section class="draftTop"><div class="line"><h2>'+pick('Bot lane · gyakorlóterem','Bot lane · draft room')+'</h2>'+iconBtn('clearDraft',pick('Új draft','Clear draft'),'redo')+'</div><div class="seats">'+
 slot(0,pick('Saját ADC','Ally ADC'),trio[0],carry)+slot(1,pick('Ellenfél ADC','Enemy ADC'),trio[1],carry)+slot(2,pick('Ellenfél support','Enemy support'),trio[2],all)+slot(3,pick('Tiltás','Ban'),ban,all)+'</div><small>'+pick('Kézi próba · Support Draft adatok','Manual practice · Support Draft data')+' '+clean(draft.patch)+' · '+pick('A hiányzó párosítás nem jelent egyenlő erőviszonyokat.','Missing data does not imply a balanced matchup.')+'</small></section>'+
 '<div class="line filters">'+btn('pool',pick('Saját hősök','My pool')+' · '+starred.length,'star',poolOnly?'selected':'','aria-pressed="'+poolOnly+'"')+
 '<select data-filter aria-label="'+pick('Játékstílus','Play style')+'"><option value="">'+pick('Minden stílus','All styles')+'</option>'+[...new Set(all.map(s=>draft.support[s].type))].map(s=>'<option value="'+s+'" '+(archetype===s?'selected':'')+'>'+typeName(s)+'</option>').join('')+'</select><small>'+pool.length+' / '+all.length+'</small></div>'+
 '<div class="draftGrid">'+(pool.map(s=>{
 const facts=matchup(s),star=starred.includes(s);
 return '<article class="'+(s===id?'marked':'')+'"><div class="art"><img src="'+scene(s)+'" alt=""><div><small>'+typeName(draft.support[s].type)+'</small><h3>'+heroName(s)+'</h3></div>'+btn('star:'+s,'','star','square '+(star?'selected':''),'aria-label="'+heroName(s)+' · '+pick('Kedvenc','Favorite')+'" aria-pressed="'+star+'"')+'</div><div class="box">'+(facts.length?facts.map(([c,t,x])=>'<span class="'+c+'">'+(c==='won'?'+':'−')+' '+t+' · '+heroName(x)+'</span>').join(''):'<small>'+pick('Nincs jelölt kapcsolat','No tagged matchup')+'</small>')+'</div>'+
 (!activeLive?btn('draftPick:'+cid(s),pick('Tárgyterv','Open plan')+ico('arrow'),'','wide'):'')+'</article>';
 }).join('')||'<section><p>'+pick('A szűrés üres. A csillaggal adhatsz hozzá kedvenceket.','No results. Star a champion to build your pool.')+'</p>'+btn('resetFilter',pick('Szűrés törlése','Clear filters'),'redo')+'</section>')+'</div>';
}
frame.addEventListener('change',ev=>{
 const el=ev.target;
 if(el.hasAttribute('data-slot')){
  const index=+el.dataset.slot;
  if(index===3)ban=el.value;else trio[index]=el.value;
  render();$('[data-slot="'+index+'"]').focus({preventScroll:true});
 }
 if(el.hasAttribute('data-filter')){archetype=el.value;render();$('[data-filter]').focus({preventScroll:true})}
});
function ping(){
 if(!sound||!audio||audio.state!=='running')return;
 const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
 osc.frequency.value=660;gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.055,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+.4);
 osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.42);
}

const questUpgrade=id=>['3869','3870','3871','3876','3877'].includes(String(id));
const bootUpgrade=id=>['3168','3170','3171','3172','3173','3174','3175'].includes(String(id));
const gated=id=>questUpgrade(id)||bootUpgrade(id);
const labelPrice=id=>questUpgrade(id)?pick('Supportküldetés','Support quest'):bootUpgrade(id)?pick('Speciális fejlesztés','Special upgrade'):db[id].gold+' G';
function sourceBuild(){
 if(preview)return preview.cores?.[champ];
 if(String(host().champKey)!==champ||String(host().build?.champKey)!==champ)return null;
 return host().build;
}
function coreItems(){
 const core=sourceBuild()?.core;
 return Array.isArray(core?.ids)?core.ids.map(String).filter(id=>db[id]?.sr&&db[id].purchasable).slice(0,6):[];
}
function nav(){
 return [['home',pick('Áttekintés','Overview')],['draft',pick('Hősválasztás','Draft room')],['plan',pick('Buildtervező','Build planner')],['pulse',pick('Meccs közben','Live match')],['coach',pick('Gyakorlás','Practice')],['chart',pick('Elemzés','Review')]];
}
function shell(){
 return '<aside><div class="brand">'+logo+'<strong>RiftMester</strong></div><div class="rail">'+
 '<div class="cap">Studio &nbsp; / &nbsp; 4.1</div><nav>'+nav().map(([k,t])=>btn('page:'+k,'<span>'+t+'</span>',k,k===page?'active':'','data-mobile="'+(english?{home:'Home',draft:'Draft',plan:'Build',pulse:'Live',coach:'Coach',chart:'Review'}:{home:'Kezdő',draft:'Draft',plan:'Build',pulse:'Meccs',coach:'Edzés',chart:'Elemzés'})[k]+'" aria-label="'+t+'" aria-current="'+(page===k?'page':'false')+'"')).join('')+
 '</nav></div><div class="railfoot">'+btn('info',pick('Útmutató','Guide'),'book')+(!preview?btn('exit',pick('Vissza az appba','Back to app'),'back'):'')+
 '<small>DATA DRAGON &nbsp; '+clean(staticData.version)+'</small></div></aside>';
}
function top(){
 const state=activeLive?(pausedFeed?pick('Nincs friss adat','Feed paused'):pick('Élő meccs','Live match')):pick('Szimuláció','Simulation');
 return '<header><div class="crumb">'+ico(page)+'<b>'+nav().find(([k])=>page===k)[1]+'</b></div><span class="state '+(pausedFeed?'warn':'')+'"><i></i>'+state+'</span><div class="actions">'+
 (page==='pulse'?iconBtn('compact',compact?pick('Teljes nézet','Full view'):pick('Kompakt nézet','Compact view'),compact?'big':'small'):'')+
 iconBtn('info',pick('Útmutató','Guide'),'book','help')+
 (!preview?iconBtn('exit',pick('Bezárás','Close'),'close'):'')+'</div></header>';
}
function hero(){
 const colors={'412':'#68e0c3','267':'#6acbfc','89':'#f6ba65','432':'#d9b8ff','111':'#ff9675','40':'#b8e4ff'};
 frame.style.setProperty('--aura',colors[champ]||'#98c7ff');

 const c=staticData.champions[champ],src=staticData.splash?.[c.id]||'https://ddragon.leagueoflegends.com/cdn/img/champion/splash/'+encodeURIComponent(c.id)+'_0.jpg';
 const animate=frame.dataset.champ!==champ;
 frame.dataset.champ=champ;
 return '<div class="portrait '+(animate?'reveal':'')+'"><img class="splash" alt="" src="'+src+'"><div class="shade"></div><div class="ticks"></div><div class="identity"><div class="eyebrow"><em></em>'+
 (activeLive?clean(host().lcu?.position||'Summoner’s Rift'):'Support')+'</div><h1>'+
 (activeLive?clean(c.name):btn('champ',clean(c.name)+ico('down')))+
 '</h1><p>'+(activeLive?(session.sr?pick('Idézők szurdoka','Summoner’s Rift'):pick('Egyéb mód','Other mode')):pick('Idézők szurdoka','Summoner’s Rift'))+'</p></div>'+
 '<div class="stamp"><span class="cap">'+pick('Meccsidő','Match time')+'</span><strong data-clock>'+(pausedFeed?'–   –':E.time(clock()))+'</strong></div>'+(!activeLive?'<div class="portraits">'+shortList()+'</div>':'')+'</div>';
}
function partButton(part,i){
 const cost=db[part.id].gold-part.credit;
 const canTry=!activeLive&&!part.done&&db[part.id].purchasable;
 const label=part.done?pick('Megvan','Owned'):cost+' G';
 const inner=item(part.id,part.done)+'<small>'+label+'</small>';
 return canTry?btn('component:'+i,inner,'','part actionable','title="'+name(part.id)+' · '+pick('Próbavásárlás','Simulate purchase')+'" aria-label="'+name(part.id)+' · '+label+'"'):'<div class="part">'+inner+'</div>';
}
function target(){
 const q=current(),p=plan(),id=session.target;
 if(pausedFeed||!session.sr||!q)return '<section class="purchase"><h2>'+pick('Vásárlási cél','Purchase goal')+'</h2><p>'+(pausedFeed?pick('Az adatfolyam megszakadt. Az árkijelzés szünetel.','Data unavailable. Prices paused.'):pick('Ehhez a módhoz vagy recepthez nincs ellenőrzött ár.','No verified recipe for this mode.'))+'</p></section>';
 if(gated(id))return '<section class="purchase"><div class="line"><h2>'+pick('Fejlesztés','Upgrade')+'</h2>'+btn('goal',pick('Célváltás','Change goal')+ico('down'),'','text')+'</div><div class="goal">'+item(id,q.done)+'<div class="grow"><h3>'+name(id)+'</h3><span>'+labelPrice(id)+'</span></div></div><p>'+(q.done?pick('Már nálad van.','Already owned.'):pick('A feloldás feltételhez kötött. Az arany önmagában nem elég.','This upgrade has additional unlock requirements.'))+'</p></section>';
 const text=q.done?pick('Már nálad van','Owned'):q.missing?'<b>'+q.missing+'</b> '+pick('arany hiányzik','gold to go'):pick('Elég az aranyad','Gold target reached');
 return '<section class="purchase"><div class="line"><h2>'+pick('Vásárlási cél','Purchase goal')+'</h2>'+btn('goal',pick('Célváltás','Change goal')+ico('down'),'','text')+'</div>'+
 '<div class="goal">'+btn('recipe',item(id),'','recipe','aria-label="'+pick('Recept megnyitása','Recipe details')+'"')+'<div class="grow"><h3>'+name(id)+'</h3><div class="balance">'+ico('coin')+'<b>'+session.gold+'</b><span> / '+q.due+' '+pick('arany','gold')+'</span></div></div></div>'+
 '<div class="meter"><div style="width:'+q.percent+'%"></div></div><div class="line metric"><span>'+text+'</span><b>'+Math.floor(q.percent)+'%</b></div>'+
 '<div class="parts"><div class="cap">'+pick('Összetevők','Components')+(!activeLive&&q.parts.some(t=>!t.done)?pick(' · Kattints a próbavételhez',' · Click to simulate'):'')+'</div><div class="chain">'+
 (q.parts.length?q.parts.map(partButton).join('<i></i>'):'<small>'+(q.done?pick('Kész tárgy','Completed'):pick('Alaptárgy','Basic item'))+'</small>')+
 '</div></div></section>';
}
function dial(){
 const remaining=timer.end?Math.max(0,(timer.end-performance.now())/1000):timer.remaining;
 return '<section class="timer"><div class="line"><h2>'+pick('Saját időzítő','Personal timer')+'</h2>'+'<div class="actions">'+iconBtn('audio',sound?pick('Némítás','Mute'):pick('Hang bekapcsolása','Enable sound'),sound?'audio':'mute')+iconBtn('resetTimer',pick('Alaphelyzet','Reset'),'redo')+'</div>'+'</div>'+
 '<div class="circle"><svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="73"/><circle class="progress" cx="80" cy="80" r="73" pathLength="100" stroke-dasharray="100" stroke-dashoffset="'+(100-100*remaining/timer.duration)+'"/></svg><strong data-time>'+E.time(Math.ceil(remaining))+'</strong><span class="cap">'+pick('Fókusz','Focus')+'</span></div>'+
 '<div class="durations">'+[30,60,90].map(t=>btn('duration:'+t,t+' s','',timer.duration===t?'chosen':'')).join('')+'</div>'+
 btn('runTimer',timer.end?pick('Szünet','Pause'):remaining?pick('Indítás','Start'):pick('Újraindítás','Restart'),timer.end?'pause':'play','primary')+'</section>';
}
function live(){
 return '<div class="pair">'+target()+dial()+'</div><section class="equipment"><div><h2>'+pick('Felszerelés','Inventory')+'</h2><small>'+(pausedFeed?'–':session.slots.filter(Boolean).length)+' / 6 '+pick('hely foglalt','slots used')+'</small></div>'+
 '<div class="gear">'+(pausedFeed?Array(6).fill(null):session.slots).map((id,i)=>'<div>'+item(id)+(!pausedFeed&&session.counts[i]>1?'<b>'+session.counts[i]+'</b>':'')+'</div>').join('')+'</div></section>'+
 (activeLive?'':'<div class="sim"><span>'+ico('gear')+pick('Próbapad','Sandbox')+'</span>'+btn('gold','+ 100 G')+btn('buy',pick('Próbavásárlás','Simulate buy'),'bag','',gated(session.target)||current()?.missing||current()?.done?'disabled':'')+iconBtn('undo',pick('Visszavonás','Undo'),'back')+iconBtn('restart',pick('Új próba','Reset demo'),'redo')+'</div>');
}
function referenceBuild(){
 const src=sourceBuild(),core=coreItems();
 if(!core.length)return '';
 const keys=(src.skills?.order||[]).filter(k=>['Q','W','E','R'].includes(k)).slice(0,18);
 return '<section class="reference"><div class="line"><h2>'+pick('Betöltött build','Loaded build')+'</h2><small>'+clean(src.role)+' · '+clean(src.patch)+'</small></div><div class="refrow"><div class="itemsline">'+core.map(id=>item(id)).join('')+'</div>'+
 btn('core',pick('Tárgysor átvétele','Use build items'),'plan','wide')+'</div>'+
 (keys.length?'<div class="cap">'+pick('Képességek szintenként','Skills per level')+'</div><div class="keys">'+keys.map((k,i)=>'<div><small>'+(i+1)+'</small><b class="key'+k+'">'+k+'</b></div>').join('')+'</div>':'')+
 '<small>'+pick('Átvételkor a szerkesztett tárgysor lecserélődik. Mentésig ideiglenes.','Using these items replaces the edited order until saved.')+'</small></section>';
}
function planner(){
 const p=plan();
 return '<div class="pair"><section class="builder"><div class="line"><h2>'+pick('Vásárlási sorrend','Purchase order')+'</h2><small>'+p.ids.length+' / 6</small></div>'+
 p.ids.map((id,i)=>'<div class="row" data-index="'+i+'" draggable="true"><span>0'+(i+1)+'</span>'+item(id)+'<div class="grow">'+btn('set:'+i,name(id),'','itemname')+'<small>'+labelPrice(id)+(session.target===id?' · '+pick('Aktív cél','Active goal'):'')+'</small></div>'+
 (i?iconBtn('up:'+i,pick('Feljebb','Move up'),'down','flip'):'')+iconBtn('remove:'+i,pick('Eltávolítás','Remove'),'close')+'</div>').join('')+
 (p.ids.length<6?btn('add',pick('Tárgy hozzáadása','Add item'),'plus','wide'):'')+'</section>'+
 '<section class="choices"><h2>'+pick('Változatok','Variants')+'</h2>'+
 [pick('Csapatvédelem','Protection'),pick('Kezdeményezés','Engage')].map((s,i)=>btn('variant:'+i,s,i===variant?'check':'coach',i===variant?'selected':'')).join('')+
 '<label for="notes">'+pick('Saját jegyzet','Notes')+'</label><textarea id="notes" rows="4" maxlength="320" placeholder="'+pick('Mit szeretnél kipróbálni?','What will you try?')+'">'+clean(p.note)+'</textarea>'+
 btn('save',pick('Terv mentése','Save plan'),'save','primary')+btn('export',pick('Terv másolása','Copy plan'),'copy','wide')+

 btn('import',pick('Terv beolvasása','Import plan'),'plan','wide')+
 '<small>'+pick('A tárgy nevével választhatsz célt. A tervet ezen az eszközön mentheted.','Select an item name to track it. Plans are saved locally.')+'</small></section></div>'+referenceBuild();
}
const exercises=()=>[
 [pick('Látás és biztonság','Vision and safety'),pick('Mielőtt wardolni indultál, tudtad, ki tud veled tartani?','Before warding, did you know who could join you?')],
 [pick('Roam időzítése','Roam timing'),pick('Az ADC biztonságban tudta fogadni a következő hullámot?','Could your carry safely catch the next wave?')],
 [pick('Csapatharc','Team fights'),pick('A harc előtt eldöntötted, hogy kezdeményezel vagy védesz?','Did you choose between engaging and peeling before the fight?')]
];
function coach(){
 return '<section class="practice"><div class="line"><h2>Support Coach</h2><small>'+session.checks.length+' / 3</small></div><p>'+pick('Önértékelés a gyakorlás végén. Jelöld, ami már sikerült.','After practice, check what you achieved.')+'</p>'+
 exercises().map(([h,q],i)=>btn('check:'+i,'<div><b>'+h+'</b><span>'+q+'</span></div>',session.checks.includes(i)?'check':'coach',session.checks.includes(i)?'selected':'','aria-pressed="'+session.checks.includes(i)+'"')).join('')+btn('page:chart',pick('Áttekintés','Review'),'chart','primary')+'</section>';
}
function trends(){
 const source=preview?.recent||host().stats?.recent||[];
 const recent=source.filter(x=>!x.remake&&x.dur>=300&&[400,420,430,440,490].includes(x.q)&&String(x.c)===champ);
 if(!recent.length)return '<section class="summary"><h2>'+pick('Saját forma','My form')+'</h2><p>'+pick('A kiválasztott hőssel nincs értékelhető meccs a betöltött előzményekben.','No eligible matches with this champion in the loaded history.')+'</p></section>';
 const options=[
  [pick('Látáspont / perc','Vision / min'),x=>Number.isFinite(x.vis)?60*x.vis/x.dur:null,2,''],
  [pick('Kill-részvétel','Kill participation'),x=>x.kp,0,'%'],
  [pick('Halál / 10 perc','Deaths / 10 min'),x=>Number.isFinite(x.d)?600*x.d/x.dur:null,1,'']
 ];
 const [label,get,digits,unit]=options[statIndex];
 const rows=recent.filter(m=>Number.isFinite(get(m))).slice(0,10).reverse();
 const format=v=>v.toFixed(digits).replace('.',english?'.':',')+unit;
 const heading='<div class="line"><h2>'+pick('Saját forma','My form')+'</h2><small>'+(preview?pick('Mintaadatok','Sample data'):pick('Betöltött előzmények','Loaded history'))+' · '+clean(staticData.champions[champ].name)+'</small></div>';
 const selector='<div class="segments">'+options.map(([txt],i)=>btn('stat:'+i,txt,'',statIndex===i?'selected':'')).join('')+'</div>';
 if(!rows.length)return '<section class="summary">'+heading+selector+'<p>—</p></section>';
 const peak=Math.max(0.1,...rows.map(get)), idx=matchIndex>=0&&matchIndex<rows.length?matchIndex:rows.length-1,chosen=rows[idx];
 const avg=rows.reduce((a,m)=>a+get(m),0)/rows.length;
 const bars=rows.map((r,i)=>{
  const val=get(r),txt=format(val);
  return btn('match:'+i,'<span>'+txt+'</span><i style="height:'+Math.max(3,Math.round(104*val/peak))+'px"></i><small>'+String(i+1).padStart(2,'0')+'</small>','',i===idx?'hot':'','aria-label="'+(i+1)+'. '+label+' '+txt+'" aria-pressed="'+(i===idx)+'"');
 }).join('');
 const kda=[chosen.k,chosen.d,chosen.a].map(v=>Number.isFinite(v)?v:'–').join(' / ');
 return '<section class="summary">'+heading+selector+'<div class="trend"><div class="average"><strong>'+format(avg)+'</strong><small>'+rows.length+pick(' meccs átlaga',' match average')+'</small></div><div class="bars">'+bars+'</div></div>'+
 '<div class="recap"><b class="'+(chosen.win?'won':'lost')+'">'+(chosen.win?pick('Győzelem','Victory'):pick('Vereség','Defeat'))+'</b><span>'+clean(chosen.qn)+' · '+E.time(chosen.dur)+'</span><b>'+kda+'</b><span>'+label+' · '+format(get(chosen))+'</span></div></section>';
}
function review(){
 return trends()+'<div class="pair"><section class="builder"><h2>'+pick('Tárgynapló','Item log')+'</h2><p>'+pick('A nézet megnyitása óta észlelt új tárgyak. Az átalakulások is megjelenhetnek.','New items observed in this session, including transformations.')+'</p>'+
 (session.history.length?session.history.slice().reverse().map(v=>'<div class="row"><small>'+E.time(v.sec)+'</small>'+item(v.id)+'<b class="grow">'+name(v.id)+'</b><small>'+v.gold+' G</small></div>').join(''):'<div class="empty">'+ico('bag')+pick('Még nincs új tárgy.','No items yet.')+btn('page:pulse',pick('Meccsnézet','Match view'),'arrow')+'</div>')+
 '</section><section class="choices"><h2>'+pick('Gyakorlási célok','Practice goals')+'</h2><div class="score">'+session.checks.length+'<small> / 3</small></div>'+
 exercises().map(([h],i)=>'<p class="task">'+ico(session.checks.includes(i)?'check':'clock')+h+'</p>').join('')+btn('page:coach',pick('Önértékelés','Self-review'),'coach','primary')+'<p>'+clean(plan().note)+'</p></section></div>';
}
function render(){
 const old=document.activeElement?.dataset?.a;
 const activeNotes=document.activeElement?.id==='notes'?[$('#notes').selectionStart,$('#notes').selectionEnd]:null;
 frame.dataset.view=page;
 frame.className='r4 '+(compact&&page==='pulse'?'compact ':'')+(page==='pulse'?'match':'');
 frame.innerHTML=shell()+'<div class="body">'+top()+'<div class="wrap">'+(['home','draft'].includes(page)?'':hero())+
 ({home,draft:draftView,pulse:live,plan:planner,coach,chart:review}[page])()+
 '<footer>RiftMester Studio 4.1 &nbsp; / &nbsp; '+pick('Fejlesztői előnézet','Development preview')+' · '+pick('Független projekt, a Riot Games nem támogatja.','Independent project, not endorsed by Riot Games.')+'</footer></div></div><div class="notice" role="status" hidden></div><dialog class="picker"></dialog>';
 if(activeNotes&&$('#notes')){$('#notes').focus({preventScroll:true});$('#notes').setSelectionRange(...activeNotes)}
 if(old)Array.from(frame.querySelectorAll('button')).find(b=>b.dataset.a===old)?.focus({preventScroll:true});
 dialogType='';
}
function tick(){
 if(!session)return;
 const c=$('[data-clock]');if(c){const t=pausedFeed?'–   –':E.time(clock());if(c.textContent!==t)c.textContent=t;}
 if(!timer.end)return;
 timer.remaining=Math.max(0,(timer.end-performance.now())/1000);
 const d=$('[data-time]');
 if(d){
  const t=E.time(Math.ceil(timer.remaining));if(d.textContent!==t)d.textContent=t;
  $('.progress').setAttribute('stroke-dashoffset',100-100*timer.remaining/timer.duration);
 }
 if(!timer.remaining){
  timer.end=0;ping();
  if(!dialogType&&page==='pulse')render();
  toast(pick('Lejárt a saját időzítőd.','Personal timer finished.'));
 }
}
const fold=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function list(term=''){
 const query=fold(term);
 if(dialogType==='champ')return Object.entries(staticData.champions).filter(([,v])=>fold(v.name).includes(query)).sort((a,b)=>a[1].name.localeCompare(b[1].name)).map(([k,v])=>btn('selectChamp:'+k,clean(v.name),champ===k?'check':'coach')).join('');
 const p=plan();
 const ids=Object.keys(db).filter(k=>db[k].sr&&db[k].purchasable&&db[k].gold>0&&fold([db[k].name,db[k].en,k].join(' ')).includes(query))
 .sort((a,b)=>Number(p.ids.includes(b))-Number(p.ids.includes(a))||Number(db[b].final)-Number(db[a].final)||db[b].gold-db[a].gold);
 return ids.map(id=>btn('choose:'+id,item(id)+'<b>'+name(id)+'</b><small>'+(p.ids.includes(id)?'★ ':'')+labelPrice(id)+'</small>')).join('')||'<p>'+pick('Nincs találat','No results')+'</p>';
}
function open(type){
 dialogType=type;
 const d=$('.picker'),help=type==='info';
 const title={recipe:pick('Bolti recept','Shop recipe'),import:pick('Terv beolvasása','Import plan'),goal:pick('Vásárlási cél','Purchase goal'),add:pick('Tárgy hozzáadása','Add item'),champ:pick('Hős kiválasztása','Choose champion'),info:pick('Studio útmutató','Studio guide'),export:pick('Terv másolása','Copy plan')}[type];
 let content='';
 if(help)content='<p>'+pick('A szimulációban a hős nevére kattintva válthatsz. A Célváltás menü csillaggal jelöli a terved tárgyait. A próbapadon adj hozzá aranyat, majd próbáld ki a vásárlást.','Choose a champion by clicking their name. Stars mark planned items. Add gold and simulate a purchase in the sandbox.')+'</p><p>'+pick('A kompakt nézet a fejléc nyilaival nyitható. Az időzítő kézi fókuszgyakorlat. A mentés csak a tervre és a jegyzetre vonatkozik. A napló az ablak bezárásakor törlődik.','Use the arrows for compact view. The focus timer is manual. Only plans and notes can be saved. Session logs are temporary.')+'</p><p>'+pick('Az árak a normál bolti recepteket követik. Egyedi kedvezményeket és hősspecifikus szabályokat a játék boltjában ellenőrizd.','Standard shop recipes only. Verify character-specific rules and discounts in the shop.')+'</p><small>RiftMester is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. League of Legends and Riot Games are trademarks or registered trademarks of Riot Games, Inc. © Riot Games, Inc.</small>';
 else if(type==='recipe'){
  const q=current();
  function part(x,depth){
   return '<div class="ingredient" style="--level:'+Math.min(3,depth)+'">'+item(x.id,x.done)+'<div class="grow">'+name(x.id)+'</div><small>'+ (x.done?pick('Megvan','Owned'):(db[x.id].gold-x.credit)+' G')+'</small></div>'+x.parts.map(v=>part(v,depth+1)).join('');
  }
  content=part(q,0)+'<p>'+pick('Teljes ár','Full price')+' · '+db[q.id].gold+' G<br>'+pick('Beszámított érték','Owned components')+' · '+q.credit+' G<br>'+pick('Fizetendő','Amount due')+' · '+q.due+' G</p><small>'+pick('A beljebb kezdődő sorok a felettük lévő tárgy részei. Az áruk már benne van az összegben.','Indented parts are included in the parent price.')+'</small>';
 }
 else if(type==='import'){
  content='<p>'+pick('Illeszd be a másolt tervet vagy az RM4-kódját. Betöltés után külön mentheted el.','Paste a plan or its RM4 code. You can save it after loading.')+'</p><textarea maxlength="1500" aria-label="'+title+'" rows="5"></textarea><p class="feedback" role="status"></p>'+btn('decode',pick('Betöltés','Load plan'),'plan','primary');
 }
 else if(type==='export'){
  const lines=['RM4/'+staticData.version+'/'+champ+'/'+variant+'/'+plan().ids.join('-'),staticData.champions[champ].name+' · '+staticData.version,...plan().ids.map((k,i)=>(i+1)+'. '+(english&&db[k].en||db[k].name)+' · '+labelPrice(k)),plan().note];
  content='<textarea readonly rows="9" aria-label="'+title+'">'+clean(lines.join('\n'))+'</textarea>'+btn('copy',pick('Másolás','Copy'),'copy','primary');
 }else content='<input type="search" aria-label="'+title+'" placeholder="'+pick('Keresés…','Search…')+'"><div class="results">'+list()+'</div>';
 d.innerHTML='<div class="line"><h2>'+title+'</h2>'+iconBtn('close',pick('Bezárás','Close'),'close')+'</div>'+content;
 d.onclose=()=>{if(d===$('.picker')){dialogType='';if(page==='pulse')render()}};
 d.showModal();d.querySelector('input,textarea')?.focus();
}
function buy(index){
 if(activeLive)return;
 const root=current(),part=index===undefined?root:root?.parts[index];
 if(!part||part.done||gated(part.id)||!db[part.id].purchasable)return;
 const price=db[part.id].gold-part.credit;
 if(session.gold<price)return toast((price-session.gold)+pick(' arany még hiányzik.',' gold still needed.'));
 const slots=session.slots.slice();
 function spend(v){
  if(v.done){const j=slots.indexOf(v.id);if(j<0)return false;slots[j]=null;return true}
  return v.parts.every(spend);
 }
 if(!spend(part)||!slots.includes(null))return toast(pick('Nincs szabad hely.','No free slots.'));
 session.undo={gold:session.gold,slots:session.slots.slice(),history:session.history.slice(),undo:session.undo};
 slots[slots.indexOf(null)]=part.id;
 session.gold-=price;session.slots=slots;
 session.history.push({id:part.id,sec:clock(),gold:session.gold});
 render();toast(pick('Próbavásárlás · ','Sandbox · ')+db[part.id].name+' −'+price+' G');
}
function move(i,j){
 const ids=plan().ids;if(i>=0&&i<ids.length&&j>=0&&j<ids.length)ids.splice(j,0,ids.splice(i,1)[0]);
}
frame.addEventListener('pointermove',ev=>{
 if(activeLive||ev.pointerType!=='mouse'||!ev.target.closest('.portrait')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const el=$('.portrait'),rect=el.getBoundingClientRect();
 el.style.setProperty('--pan',((ev.clientX-rect.left)/rect.width-.5)*12+'px');
});
frame.addEventListener('input',e=>{
 if(e.target.id==='notes')plan().note=e.target.value;
 if(e.target.type==='search'){$('.results').innerHTML=list(e.target.value);$('.results').scrollTop=0}
});
frame.addEventListener('dragstart',e=>{dragIndex=Number(e.target.closest('[data-index]')?.dataset.index);if(Number.isInteger(dragIndex))e.dataTransfer.setData('text/plain',String(dragIndex))});
frame.addEventListener('dragover',e=>{if(e.target.closest('[data-index]'))e.preventDefault()});
frame.addEventListener('drop',e=>{e.preventDefault();const row=e.target.closest('[data-index]');if(row&&dragIndex>=0){move(dragIndex,+row.dataset.index);render()}dragIndex=-1});
frame.addEventListener('dragend',()=>dragIndex=-1);
frame.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-a]');if(!b)return;
 const [a,k]=b.dataset.a.split(':'),i=Number(k),p=plan();
 if(['add','goal','champ','info','export','recipe','import'].includes(a))return open(a);
 if(a==='close')return $('.picker').close();
 if(a==='exit'&&!preview)return frame.close();
 if(a==='save')return save();
 if(a==='decode'){
  const code=$('.picker textarea').value.trim().split(/\s/)[0];
  const m=/^RM4\/([0-9.]+)\/(\d{1,5})\/([01])\/(\d{1,8}(?:-\d{1,8}){0,5})$/.exec(code);
  if(!m||m[1]!==staticData.version||!staticData.champions[m[2]]||!m[4].split('-').every(i=>db[i]?.sr&&db[i].purchasable)){
   $('.feedback').textContent=pick('Hibás kód, másik verzió vagy nem elérhető hős.','Invalid code, different version or unavailable champion.');return;
  }
  if(activeLive&&champ!==m[2]){$('.feedback').textContent=pick('Másik hős terve.','Different champion.');return}
  variant=+m[3];changeChamp(m[2]);plan().ids=m[4].split('-');session.target=plan().ids[0];render();
  toast(pick('A tárgysor betöltve. Mentésig ideiglenes.','Item order loaded. Save to keep.'));return;
 }
 if(a==='copy'){
  const field=$('.picker textarea');field.select();
  try{await navigator.clipboard.writeText(field.value);$('.picker').close();setTimeout(()=>toast(pick('Terv másolva','Copied')),100)}
  catch{b.textContent=pick('Másold a kijelölt szöveget','Copy selected text')}return;
 }
 if(a==='go'&&!preview){
  frame.close();
  if(k==='build'&&chooseChampion&&!activeLive&&!host().lcu?.inGame&&host().lcu?.phase!=='ChampSelect')chooseChampion(champ);
  else if(k==='settings')document.getElementById('sideSettings')?.click();
  else document.querySelector('.nav-btn[data-page="'+k+'"]')?.click();
  return;
 }
 if(a==='page')page=k;
 if(a==='clearDraft'){trio=['','',''];ban='';archetype='';poolOnly=false}
 if(a==='resetFilter'){archetype='';poolOnly=false}
 if(a==='star'){
  starred=starred.includes(k)?starred.filter(x=>x!==k):[...starred,k];
  try{localStorage.setItem('rm4.pool',JSON.stringify(starred))}catch{render();toast(pick('A kedvenc csak ebben az ablakban marad meg.','Favorite saved for this session only.'));return}
 }
 if(a==='pool')poolOnly=!poolOnly;
 if(a==='draftPick'&&!activeLive){if(k!==champ){changeChamp(k);resetDemo()}page='plan'}
 if(a==='core'&&coreItems().length){p.ids=coreItems();session.target=p.ids.find(id=>!gated(id)&&!session.slots.includes(id))||p.ids[0];render();frame.scrollTop=0;toast(pick('A tárgysor betöltve.','Build loaded.'));return}
 if(a==='audio'){
  try{audio??=new AudioContext();await audio.resume();sound=!sound;ping()}
  catch{sound=false;return toast(pick('A hang nem elérhető.','Audio unavailable.'))}
 }
 if(a==='stat'){statIndex=i;matchIndex=-1}
 if(a==='match')matchIndex=i;
 if(a==='selectChamp'&&!activeLive&&k!==champ){changeChamp(k);resetDemo()}
 if(a==='compact')compact=!compact;
 if(a==='gold'&&!activeLive){session.gold=Math.min(99999,session.gold+100);session.undo=null}
 if(a==='buy')return buy();
 if(a==='component')return buy(i);
 if(a==='undo'&&!activeLive){if(!session.undo)return toast(pick('Nincs visszavonható vásárlás.','No purchase to undo.'));Object.assign(session,session.undo)}
 if(a==='restart'&&!activeLive)resetDemo();
 if(a==='choose'){
  if(dialogType==='goal')session.target=k;
  else if(p.ids.length<6)p.ids.push(k);
 }
 if(a==='set'){session.target=p.ids[i];page='pulse'}
 if(a==='up')move(i,i-1);
 if(a==='remove'){
  if(p.ids.length===1)return toast(pick('Legalább egy tárgy maradjon.','Keep at least one item.'));
  if(p.ids.splice(i,1)[0]===session.target)session.target=p.ids[0];
 }
 if(a==='variant'){variant=i;changeChamp(champ)}
 if(a==='check')session.checks=session.checks.includes(i)?session.checks.filter(x=>x!==i):[...session.checks,i];
 if(a==='duration')resetTimer(i);
 if(a==='resetTimer')resetTimer(timer.duration);
 if(a==='runTimer'){
  if(timer.end){timer.remaining=Math.max(0,(timer.end-performance.now())/1000);timer.end=0}
  else {if(!timer.remaining)timer.remaining=timer.duration;timer.end=performance.now()+timer.remaining*1000}
 }
 render();
 if(a==='page'||a==='set'||a==='draftPick'||(a==='selectChamp'&&page==='home'))frame.scrollTop=0;
});
if(!preview){
 // Asset outages should not leave broken image glyphs in older cards.
 function missing(img){
  if(!(img instanceof HTMLImageElement)||!img.closest('.shell,#riftStudio'))return;
  img.classList.add('r4-absent');img.alt=img.alt||img.title||'–';
 }
 document.addEventListener('error',e=>missing(e.target),true);
 document.addEventListener('load',e=>{if(e.target instanceof HTMLImageElement)e.target.classList.remove('r4-absent')},true);
 document.querySelectorAll('.shell img[src]').forEach(img=>{if(img.complete&&!img.naturalWidth)missing(img)});
 const brand=document.querySelector('.side-brand img');
 if(brand)brand.outerHTML=logo;
}
if(preview)boot();
else {
 document.getElementById('rmStudioOpen')?.addEventListener('click',boot);
 // Direct anchors for the existing screens; no extra polling or game actions.
 const bar=document.createElement('div');bar.className='r4bar';
 document.getElementById('statusText')?.after(bar);
 function updateBar(){
  const en=lang()==='en';
  const actions={build:['plan',en?'Build planner':'Buildtervező'],cs:['draft',en?'Practice draft':'Draftgyakorlat'],ingame:['pulse',en?'Match view':'Meccsnézet'],stats:['chart',en?'My form':'Saját forma']};
  const action=actions[host().page];
  bar.innerHTML=btn('home','Studio 4.1','home')+(action?btn(...action,'arrow'):'');
 }
 bar.addEventListener('click',ev=>{
  const link=ev.target.closest('button');
  if(!link)return;
  boot();
  if(frame.open){page=link.dataset.a;render()}
 });
 document.addEventListener('rm:page',updateBar);updateBar();
 frame.addEventListener('close',e=>{if(e.target===frame){clearInterval(viewTick);frame.innerHTML='';session=null;if(audio){audio.close();audio=null;sound=false;}dialogType='';plans={}}});
}
})();
