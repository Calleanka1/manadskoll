
"use strict";
const MN=["Januari","Februari","Mars","April","Maj","Juni","Juli","Augusti","September","Oktober","November","December"];
const MS=["jan","feb","mar","apr","maj","jun","jul","aug","sep","okt","nov","dec"];
const ICONS=["🏠","🛒","🧾","🚌","🎬","🐷","📦","🏦","🌐","⭐"];
const CHIPS=["rgba(56,189,248,.16)","rgba(255,92,157,.16)","rgba(155,226,43,.16)","rgba(139,92,246,.20)","rgba(251,191,36,.16)","rgba(52,211,153,.16)"];
const DCOL=["#38BDF8","#FF5C9D","#9BE22B","#8B5CF6","#FBBF24","#64748B"];
const $=s=>document.querySelector(s), pad=n=>String(n).padStart(2,"0");
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const nf=new Intl.NumberFormat("sv-SE",{maximumFractionDigits:0});
const kr=n=>nf.format(Math.round(n||0))+" kr";
const short=n=>Math.abs(n)>=1e6?(n/1e6).toFixed(1).replace(".0","")+"M":Math.abs(n)>=1e3?(n/1e3).toFixed(n%1e3?1:0).replace(".0","")+"k":String(Math.round(n));
const sum=a=>a.reduce((x,y)=>x+(+y||0),0);

/* ---------- data ---------- */
const LS="mk.dash.prefs";
let S={data:{payday:26,savePct:.10,carry:false,cats:[],expenses:[],bills:[],income:[],budget:[],goals:[]},year:new Date().getFullYear(),mi:new Date().getMonth(),theme:"dark",view:"m",tab:"home",loaded:false};
try{const x=JSON.parse(localStorage.getItem(LS));if(x)Object.assign(S,{year:x.year||S.year,mi:x.mi??S.mi,theme:x.theme||S.theme,view:x.view||S.view})}catch(e){}
const save=()=>{try{localStorage.setItem(LS,JSON.stringify({year:S.year,mi:S.mi,theme:S.theme,view:S.view}))}catch(e){}};
const ymStr=v=>{const n=Number(v);return n>190000?Math.floor(n/100)+"-"+pad(n%100):"Alla"};
function normalize(r){return project(normalize0(r))}
function normalize0(r){
  const cats=(r.cats||[]).map(c=>({name:c.name,icon:c.icon||"•",budget:Number(c.budget)||0}));
  return{payday:Number(r.payday)||26,savePct:.10,carry:false,cats,
    expenses:(r.expenses||[]).map(e=>({id:e.id,date:e.date,name:e.name,amount:Number(e.amount)||0,cat:e.cat,rec:!!e.rec})),
    bills:(r.bills||[]).map(b=>({id:b.id,name:b.name,amount:Number(b.amount)||0,due:b.due,paid:b.paid==="Ja",cat:b.cat,month:pkP(b.due,Number(r.payday)||26),rec:!!b.rec})),
    income:(r.income||[]).map(i=>({id:i.id,name:i.name,amount:Number(i.amount)||0,month:ymStr(i.month),type:i.type||"Faktisk",cat:i.type||"Faktisk",rec:!!i.rec})),
    budget:cats.map(c=>({cat:c.name,amount:c.budget,month:"Alla"})),goals:[]};
}
/* ---------- Google-inloggning och Sheets-API ---------- */
const SCOPE="https://www.googleapis.com/auth/spreadsheets",CFGK="mk.g",CACHEK="mk.cache";
const DEFAULT_SHEET="10YMil-B2nHldoVWdslymmVTAKLlssy7bEPiBRLVLEhQ";
const CFG=()=>{try{return JSON.parse(localStorage.getItem(CFGK))||{}}catch(e){return{}}};
const GS={token:"",exp:0,tc:null,res:null,rej:null},TOKK="mk.tok";
function saveTok(){try{GS.token?localStorage.setItem(TOKK,JSON.stringify({t:GS.token,e:GS.exp})):localStorage.removeItem(TOKK)}catch(e){}}
function loadTok(){try{const o=JSON.parse(localStorage.getItem(TOKK));if(o&&o.t&&Date.now()<o.e){GS.token=o.t;GS.exp=o.e}else localStorage.removeItem(TOKK)}catch(e){}}
const hasTok=()=>!!GS.token&&Date.now()<GS.exp;
class AuthErr extends Error{constructor(){super("Du är inte inloggad");this.auth=true}}
function gsiReady(){return new Promise((ok,no)=>{let n=0;const t=setInterval(()=>{if(window.google&&google.accounts&&google.accounts.oauth2){clearInterval(t);ok()}else if(++n>100){clearInterval(t);no(new Error("Kunde inte nå Google. Kontrollera nätverket."))}},100)})}
async function requestToken(prompt){
  const c=CFG();if(!c.client)throw new Error("Klient-ID saknas");
  await gsiReady();
  return new Promise((res,rej)=>{
    if(!GS.tc||GS.cid!==c.client+"|"+(c.hint||"")){GS.cid=c.client+"|"+(c.hint||"");GS.tc=google.accounts.oauth2.initTokenClient({client_id:c.client,scope:SCOPE,hint:c.hint||undefined,
      callback:r=>{if(r.error){GS.rej&&GS.rej(new Error(r.error_description||r.error));return}GS.token=r.access_token;GS.exp=Date.now()+(Number(r.expires_in||3600)-60)*1000;saveTok();GS.res&&GS.res(r.access_token)},
      error_callback:e=>GS.rej&&GS.rej(new Error(e&&e.type==="popup_closed"?"Inloggningen avbröts":(e&&e.message)||"Inloggning misslyckades"))})}
    GS.res=res;GS.rej=rej;GS.tc.requestAccessToken({prompt})});
}
async function g(path,opt){
  if(!GS.token||Date.now()>GS.exp)throw new AuthErr();
  const c=CFG(),r=await fetch("https://sheets.googleapis.com/v4/spreadsheets/"+c.sheet+path,Object.assign({},opt,{headers:{Authorization:"Bearer "+GS.token,"Content-Type":"application/json"}}));
  if(r.status===401){GS.token="";GS.exp=0;saveTok();throw new AuthErr()}
  if(!r.ok){let m="";try{m=(await r.json()).error.message}catch(e){}throw new Error(m||("Fel "+r.status))}
  return r.json();
}
const rng=(sh,a)=>encodeURIComponent("'"+sh+"'!"+a);
const put=(sh,a,vals)=>g("/values/"+rng(sh,a)+"?valueInputOption=USER_ENTERED",{method:"PUT",body:JSON.stringify({values:vals})});
const clean=v=>{let t=String(v==null?"":v).trim().slice(0,120);if(/^[=+\-@]/.test(t))t="'"+t;return t};
const nm=v=>{const n=Number(v);if(!isFinite(n)||n<0)throw new Error("Ogiltigt belopp");return n};
const dt=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v)))throw new Error("Ogiltigt datum");return String(v)};
const ser=v=>typeof v==="number"&&v>20000?new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10):String(v||"").slice(0,10);
async function firstEmpty(sh){const j=await g("/values/"+rng(sh,"A2:B"));const v=j.values||[];for(let i=0;i<v.length;i++){const r=v[i]||[];if((r[0]===undefined||r[0]==="")&&(r[1]===undefined||r[1]===""))return i+2}return v.length+2}
const MAXC=30;
const KIND={exp:["Utgifter","D","G"],bill:["Räkningar","E","H"],inc:["Inkomster","D","E"]};
const SHEETAPI={
  async getData(){
    const q=["Inställningar!B1","Inställningar!A5:C34","Utgifter!A2:G","Räkningar!A2:H","Inkomster!A2:E"].map(a=>"ranges="+encodeURIComponent(a.replace(/^([^!]+)!/,"'$1'!"))).join("&");
    const j=await g("/values:batchGet?"+q+"&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER");
    const V=j.valueRanges.map(x=>x.values||[]);
    const row=(r,i)=>({id:i+2,r:r||[]});
    const has=x=>x.r[0]!==undefined&&x.r[0]!==""||x.r[1]!==undefined&&x.r[1]!=="";
    return{payday:Number((V[0][0]||[])[0])||26,
      cats:V[1].filter(r=>r&&String(r[0]||"").trim()).map(r=>({name:String(r[0]),icon:String(r[1]||"•"),budget:Number(r[2])||0})),
      expenses:V[2].map(row).filter(x=>has(x)&&x.r[0]!==undefined&&x.r[0]!=="").map(x=>({id:x.id,date:ser(x.r[0]),name:String(x.r[1]||""),amount:Number(x.r[2])||0,cat:String(x.r[3]||""),rec:String(x.r[6]||"")==="Ja"})),
      bills:V[3].map(row).filter(x=>has(x)&&x.r[2]!==undefined&&x.r[2]!=="").map(x=>({id:x.id,name:String(x.r[0]||""),amount:Number(x.r[1])||0,due:ser(x.r[2]),paid:String(x.r[3])==="Ja"?"Ja":"Nej",cat:String(x.r[4]||""),rec:String(x.r[7]||"")==="Ja"})),
      income:V[4].map(row).filter(has).map(x=>({id:x.id,name:String(x.r[0]||""),amount:Number(x.r[1])||0,month:x.r[2],type:String(x.r[3]||"Faktisk"),rec:String(x.r[4]||"")==="Ja"}))};
  },
  async saveExpense(o){const r=o.id?Number(o.id):await firstEmpty("Utgifter");if(r<2)throw new Error("Ogiltig rad");await put("Utgifter",`A${r}:D${r}`,[[dt(o.date),clean(o.name),nm(o.amount),clean(o.cat)]]);await put("Utgifter",`G${r}:G${r}`,[[o.rec?"Ja":""]])},
  async saveBill(o){const r=o.id?Number(o.id):await firstEmpty("Räkningar");if(r<2)throw new Error("Ogiltig rad");await put("Räkningar",`A${r}:E${r}`,[[clean(o.name),nm(o.amount),dt(o.due),o.paid?"Ja":"Nej",clean(o.cat)]]);await put("Räkningar",`H${r}:H${r}`,[[o.rec?"Ja":""]])},
  async saveIncome(o){const r=o.id?Number(o.id):await firstEmpty("Inkomster");if(r<2)throw new Error("Ogiltig rad");const p=String(o.month).split("-").map(Number);if(p.length!==2||p.some(isNaN))throw new Error("Ogiltig månad");await put("Inkomster",`A${r}:D${r}`,[[clean(o.name),nm(o.amount),p[0]*100+p[1],o.type==="Budget"?"Budget":"Faktisk"]]);await put("Inkomster",`E${r}:E${r}`,[[o.rec?"Ja":""]])},
  async markPaid(id){const r=Number(id);if(r<2)throw new Error("Ogiltig rad");await put("Räkningar",`D${r}:D${r}`,[["Ja"]])},
  async deleteRow(kind,id){const k=KIND[kind],r=Number(id);if(!k||r<2)throw new Error("Ogiltig rad");await g("/values/"+rng(k[0],`A${r}:${k[1]}${r}`)+":clear",{method:"POST",body:"{}"});if(k[2])await g("/values/"+rng(k[0],`${k[2]}${r}:${k[2]}${r}`)+":clear",{method:"POST",body:"{}"})},
  async deleteRows(kind,ids){const k=KIND[kind];const rs=ids.map(Number).filter(r=>r>=2);if(!k||!rs.length)throw new Error("Ogiltig rad");
    const ranges=[];rs.forEach(r=>{ranges.push("'"+k[0]+"'!A"+r+":"+k[1]+r);if(k[2])ranges.push("'"+k[0]+"'!"+k[2]+r+":"+k[2]+r)});
    await g("/values:batchClear",{method:"POST",body:JSON.stringify({ranges})})},
  async stopRec(kind,id){const k=KIND[kind],r=Number(id);if(!k||!k[2]||r<2)throw new Error("Ogiltig rad");await put(k[0],`${k[2]}${r}:${k[2]}${r}`,[[""]])},
  async deleteOne(kind,id,stopId){await SHEETAPI.deleteRow(kind,id);if(stopId)await SHEETAPI.stopRec(kind,stopId)},
  async saveSettings(o){const pd=Math.min(31,Math.max(1,Number(o.payday)||26));await put("Inställningar","B1:B1",[[pd]]);
    const rows=[];for(let i=0;i<MAXC;i++){const c=(o.cats||[])[i];rows.push(c?[clean(c.name).slice(0,60),clean(c.icon||"•").slice(0,8),Number(c.budget)||0]:["","",""])}
    await put("Inställningar","A5:C34",rows)}
};
const call=(fn,args)=>SHEETAPI[fn](...(args||[]));

/* ---------- återkommande utgifter och räkningar ---------- */
const sKey=x=>(x.name+"|"+x.cat).toLowerCase();
function latestBySeries(list,dateOf){const latest={};list.forEach(x=>{if(x.virt)return;const k=sKey(x),o=latest[k];if(!o||dateOf(x)>dateOf(o)||(dateOf(x)===dateOf(o)&&x.id>o.id))latest[k]=x});return Object.values(latest)}
/* Planerade (ej sparade) kopior visas i varje kommande månad. De blir riktiga
   rader i kalkylarket när månaden börjar (rollover nedan). */
const HORIZON=24;
function project(o){
  const lim=addMonths(today,HORIZON).slice(0,7);let n=0;
  latestBySeries(o.expenses,x=>x.date).forEach(x=>{if(!x.rec)return;for(let i=1;i<=HORIZON;i++){const ds=addMonths(x.date,i);if(ds.slice(0,7)>lim)break;o.expenses.push({...x,id:"v"+(n++),date:ds,virt:true,src:x.id})}});
  latestBySeries(o.bills,x=>x.due).forEach(x=>{if(!x.rec)return;for(let i=1;i<=HORIZON;i++){const ds=addMonths(x.due,i);if(ds.slice(0,7)>lim)break;o.bills.push({...x,id:"v"+(n++),due:ds,month:pkP(ds,o.payday),paid:false,virt:true,src:x.id})}});
  latestBySeries(o.income.filter(x=>/^\d{4}-\d{2}$/.test(x.month)),x=>x.month+"-01").forEach(x=>{if(!x.rec)return;for(let i=1;i<=HORIZON;i++){const m=addMonths(x.month+"-01",i).slice(0,7);if(m>lim)break;o.income.push({...x,id:"v"+(n++),month:m,virt:true,src:x.id})}});
  return o;
}
/*
   Den senaste raden i en serie (samma namn och kategori) styr. Är den markerad
   som återkommande skapas en kopia för varje ny månad fram till innevarande
   period, samma dag i månaden. Avmarkera den senaste raden för att sluta. */
const addMonths=(ds,n)=>{const[y,m,d]=ds.split("-").map(Number),t=new Date(y,m-1+n,1),last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();
  return t.getFullYear()+"-"+pad(t.getMonth()+1)+"-"+pad(Math.min(d,last))};
function dueCopies(list,dateOf,keyOf,cur){
  const out=[];latestBySeries(list,dateOf).forEach(x=>{if(!x.rec)return;
    for(let n=1;n<=12;n++){const ds=addMonths(dateOf(x),n);if(keyOf(ds)>cur)break;out.push({x,ds})}});
  return out;
}
let rolling=false;
async function rollover(r){
  if(rolling)return false;rolling=true;
  try{
    const pd=Number(r.payday)||26,pkr=ds=>pkP(ds,pd),cur=pkr(today);
    const ex=dueCopies(r.expenses,x=>x.date,pkr,cur),bi=dueCopies(r.bills,x=>x.due,pkr,cur);
    const inc=dueCopies(r.income.map(x=>({...x,month:ymStr(x.month),cat:x.type})).filter(x=>/^\d{4}-\d{2}$/.test(x.month)),x=>x.month+"-01",ds=>ds.slice(0,7),cur);
    if(!ex.length&&!bi.length&&!inc.length)return false;
    if(ex.length){let row=await firstEmpty("Utgifter");for(const{x,ds}of ex){await SHEETAPI.saveExpense({id:row++,date:ds,name:x.name,amount:x.amount,cat:x.cat,rec:true})}}
    if(bi.length){let row=await firstEmpty("Räkningar");for(const{x,ds}of bi){await SHEETAPI.saveBill({id:row++,due:ds,name:x.name,amount:x.amount,cat:x.cat,paid:false,rec:true})}}
    if(inc.length){let row=await firstEmpty("Inkomster");for(const{x,ds}of inc){await SHEETAPI.saveIncome({id:row++,month:ds.slice(0,7),name:x.name,amount:x.amount,type:x.type,rec:true})}}
    toast(`Lade in ${ex.length+bi.length+inc.length} återkommande ${ex.length+bi.length+inc.length===1?"post":"poster"} för den nya månaden`);
    return true;
  }finally{rolling=false}
}
let firstLoad=true;
function banner(t){let b=$("#offl");if(!t){if(b)b.remove();return}if(!b){b=document.createElement("div");b.id="offl";b.style.cssText="position:fixed;top:0;left:0;right:0;z-index:40;background:#B45309;color:#fff;text-align:center;padding:calc(6px + env(safe-area-inset-top)) 10px 6px;font-size:12.5px;font-weight:600";document.body.appendChild(b)}b.textContent=t}
function stale(on){let b=$("#stale");if(!on){if(b)b.remove();return}
  if(!b){b=document.createElement("button");b.id="stale";b.type="button";b.className="stale";
    b.onclick=async()=>{b.disabled=true;try{await requestToken("");closeModal();await load()}catch(e){toast(e.message||"Inloggningen misslyckades")}finally{b.disabled=false}};
    const s=$("#sub");s?s.after(b):document.body.prepend(b)}
  b.textContent="Visar sparat · Uppdatera"}
function autoMonth(){const has=i=>{const m=mstat(key(S.year,i));return m.spent||m.incAct||m.unpaid};
  if(has(S.mi))return;for(let i=11;i>=0;i--)if(has(i)){S.mi=i;return}}
function showLogin(msg){
  const c=CFG();
  if(!c.client){openConnect(true);return}
  modal(`<h3>Logga in</h3><p style="color:var(--mute);margin:0 0 14px">${esc(msg||"Logga in med ditt Google-konto för att hämta dina uppgifter.")}</p><div class="acts"><button class="btn soft" id="lc">Inställningar</button><button class="btn pri" id="lg">Fortsätt med Google</button></div><div id="lerr" class="note"></div>`);
  $("#lc").onclick=()=>openConnect(false);
  $("#lg").onclick=async()=>{try{await requestToken("");closeModal();load()}catch(e){$("#lerr").textContent=e.message}};
}
function cached(){try{const r=JSON.parse(localStorage.getItem(CACHEK));if(r&&!S.loaded){S.data=normalize(r);S.loaded=true;if(firstLoad){firstLoad=false;const k=today.slice(0,7);S.year=+k.slice(0,4);S.mi=+k.slice(5)-1}render();return true}}catch(_){}return false}
async function load(cb){
  const c=CFG();if(!c.client||!c.sheet){cached();openConnect(true);return}
  try{
    let r=await call("getData");
    try{if(await rollover(r))r=await call("getData")}catch(e){if(e.auth)throw e;console.warn("Återkommande:",e)}
    try{localStorage.setItem(CACHEK,JSON.stringify(r))}catch(e){}
    S.data=normalize(r);S.loaded=true;banner("");stale(false);
    if(firstLoad){firstLoad=false;const k=today.slice(0,7);S.year=+k.slice(0,4);S.mi=+k.slice(5)-1}
    render();cb&&cb();
  }catch(e){
    if(e.auth){cached();banner("");if(S.loaded)stale(true);else showLogin();return}
    cached();banner(S.loaded?"Ingen kontakt. Du ser senast sparade uppgifter.":"");
    toast("Kunde inte hämta data: "+(e&&e.message||e));
  }
}
async function api(fn,args,msg){
  toast("Sparar…");
  try{await call(fn,args);await load(()=>toast(msg||"Sparat"))}
  catch(e){if(e.auth){showLogin("Sessionen har gått ut. Logga in igen så sparas inte något förlorat – försök sedan igen.");return}toast("Misslyckades: "+(e&&e.message||e))}
}
function openConnect(first){
  const c=CFG();
  modal(`<form id="cf"><h3>Koppla till Google</h3><p style="color:var(--mute);margin:0 0 4px">Klistra in ditt OAuth-klient-ID från Google Cloud Console och Kalkylarkets ID.</p><label>OAuth-klient-ID</label><input name="client" required placeholder="123…apps.googleusercontent.com" autocomplete="off" value="${esc(c.client||"")}"><label>Din Google-mejl (valfritt, hoppar över kontoväljaren)</label><input name="hint" type="email" autocomplete="off" placeholder="namn@gmail.com" value="${esc(c.hint||"")}"><label>Kalkylarkets ID</label><input name="sheet" required autocomplete="off" value="${esc(c.sheet||DEFAULT_SHEET)}"><div class="note">Kalkylarkets ID är texten mellan /d/ och /edit i adressen.</div><div class="acts">${first?"":'<button type="button" class="btn soft" id="cc">Avbryt</button>'}<button type="button" class="btn soft" id="lo" style="margin-right:auto;color:var(--red)">Logga ut och rensa</button><button class="btn pri">Spara</button></div></form>`);
  if(!first)$("#cc").onclick=closeModal;
  $("#lo").onclick=()=>{try{if(GS.token&&window.google&&google.accounts)google.accounts.oauth2.revoke(GS.token)}catch(e){}GS.token="";GS.exp=0;saveTok();stale(false);try{localStorage.removeItem(CACHEK)}catch(e){}S.data={payday:26,savePct:.1,carry:false,cats:[],expenses:[],bills:[],income:[],budget:[],goals:[]};S.loaded=false;render();closeModal();toast("Utloggad. Sparade uppgifter på enheten är borttagna.")};
  $("#cf").onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));
    try{localStorage.setItem(CFGK,JSON.stringify({client:f.client.trim(),sheet:f.sheet.trim(),hint:(f.hint||"").trim()}))}catch(_){}
    GS.tc=null;closeModal();firstLoad=true;showLogin()};
}
const D=()=>S.data, key=(y,i)=>y+"-"+pad(i+1);
const curKey=()=>key(S.year,S.mi);
/* Löneperiod: perioden heter som månaden då lönen kommer. Lönedag 26: 26 dec–25 jan = december. */
function pkP(ds,pd){const [y,m,d]=String(ds).split("-").map(Number);let mm=m,yy=y;if(pd>1&&d<pd){mm--;if(mm<1){mm=12;yy--}}return yy+"-"+pad(mm)}
const pk=ds=>pkP(ds,D().payday);
const prevKey=k=>{let [y,m]=k.split("-").map(Number);m--;if(m<1){m=12;y--}return y+"-"+pad(m)};
const today=(()=>{const t=new Date();return t.getFullYear()+"-"+pad(t.getMonth()+1)+"-"+pad(t.getDate())})();
const catIcon=n=>(D().cats.find(c=>c.name===n)||{}).icon||"•";

function mstat(k,noCarry){
  const d=D();
  const incBud=sum(d.income.filter(i=>i.type==="Budget"&&(i.month===k||i.month==="Alla")).map(i=>i.amount));
  const incAct=sum(d.income.filter(i=>i.type==="Faktisk"&&i.month===k).map(i=>i.amount)),vinc=sum(d.income.filter(i=>i.virt&&i.type==="Faktisk"&&i.month===k).map(i=>i.amount));
  const ex=d.expenses.filter(e=>pk(e.date)===k), pb=d.bills.filter(b=>b.month===k&&b.paid), ub=d.bills.filter(b=>b.month===k&&!b.paid);
  const coming=sum(ex.filter(e=>e.virt||e.date>today).map(e=>e.amount));
  const vspent=sum(ex.filter(e=>e.virt).map(e=>e.amount)), vunpaid=sum(ub.filter(b=>b.virt).map(b=>b.amount));
  const rows=d.cats.map(c=>({name:c.name,icon:c.icon,
    bud:sum(d.budget.filter(b=>b.cat===c.name&&(b.month===k||b.month==="Alla")).map(b=>b.amount)),
    act:sum(ex.filter(e=>e.cat===c.name).map(e=>e.amount))+sum(pb.filter(b=>b.cat===c.name).map(b=>b.amount))}));
  const spent=sum(ex.map(e=>e.amount))+sum(pb.map(b=>b.amount));
  const unpaid=sum(ub.map(b=>b.amount)), budSpend=sum(rows.map(r=>r.bud));
  const saving=sum(rows.filter(r=>r.name==="Sparande").map(r=>r.act));
  let carry=0;
  if(d.carry&&!noCarry&&!k.endsWith("-01")){const p=mstat(prevKey(k));if(p.kvar>0)carry=p.kvar}
  const kvar=incAct-spent-unpaid+carry;
  let status="ok";
  if(!spent&&!incAct&&!unpaid)status="none";else if(budSpend>0&&spent+unpaid>budSpend)status="over";else if(budSpend>0&&spent+unpaid>=.9*budSpend)status="near";else if(kvar<0)status="minus";
  return{k,incBud,incAct,vinc,rows,spent,coming,unpaid,vspent,vunpaid,budSpend,saving,carry,kvar,status,ex,uncat:spent-sum(rows.map(r=>r.act))};
}
const yearStats=y=>Array.from({length:12},(_,i)=>mstat(key(y,i)));
const SL={ok:"Inom budget",near:"Nära gränsen",over:"Över budget",minus:"Minus",none:"Ingen data"};

/* ---------- ui helpers ---------- */
const tip=$("#tip");
function showTip(html,x,y){tip.innerHTML=html;tip.style.opacity=1;const w=tip.offsetWidth;tip.style.left=Math.min(innerWidth-w-8,Math.max(8,x+14))+"px";tip.style.top=Math.max(8,y-48)+"px"}
const hideTip=()=>tip.style.opacity=0;
let toastT;function toast(msg,undo){const t=$("#toast");t.innerHTML=`<span>${msg}</span>${undo?`<button id="tu">Ångra</button>`:""}`;t.classList.add("show");if(undo)$("#tu").onclick=()=>{undo();t.classList.remove("show")};clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("show"),4500)}
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* ---------- charts ---------- */
function monotone(pts){ // d3-lik monotone kurva
  const n=pts.length;if(n<2)return"";const dx=[],m=[],t=new Array(n);
  for(let i=0;i<n-1;i++){dx[i]=pts[i+1][0]-pts[i][0];m[i]=(pts[i+1][1]-pts[i][1])/(dx[i]||1)}
  t[0]=m[0];t[n-1]=m[n-2];
  for(let i=1;i<n-1;i++)t[i]=m[i-1]*m[i]<=0?0:(m[i-1]+m[i])/2;
  for(let i=0;i<n-1;i++){if(m[i]===0){t[i]=t[i+1]=0}else{const a=t[i]/m[i],b=t[i+1]/m[i],s=a*a+b*b;if(s>9){const k=3/Math.sqrt(s);t[i]=k*a*m[i];t[i+1]=k*b*m[i]}}}
  let d=`M${pts[0][0]},${pts[0][1]}`;
  for(let i=0;i<n-1;i++){const h=dx[i]/3;d+=`C${pts[i][0]+h},${pts[i][1]+t[i]*h} ${pts[i+1][0]-h},${pts[i+1][1]-t[i+1]*h} ${pts[i+1][0]},${pts[i+1][1]}`}
  return d;
}
const niceMax=v=>{if(v<=0)return 1;const p=Math.pow(10,Math.floor(Math.log10(v))),f=v/p;return(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p};
function lineChart(el,labels,series,h=270){
  const w=Math.max(260,el.clientWidth),m={l:46,r:12,t:14,b:30},iw=w-m.l-m.r,ih=h-m.t-m.b,n=labels.length;
  const max=niceMax(Math.max(...series.flatMap(s=>s.v),1)),x=i=>m.l+(n<2?iw/2:i*iw/(n-1)),y=v=>m.t+ih-(v/max)*ih;
  let g="",ax="";
  for(let i=0;i<=4;i++){const v=max*i/4,yy=y(v);g+=`<line x1="${m.l}" x2="${w-m.r}" y1="${yy}" y2="${yy}" stroke="${css("--line")}" ${i?'stroke-dasharray="3 5"':''}/>`;ax+=`<text x="${m.l-10}" y="${yy+4}" text-anchor="end" font-size="11" fill="${css("--faint")}">${short(v)}</text>`}
  const step=n>6?2:1;labels.forEach((l,i)=>{if(i%step===0||i===n-1)ax+=`<text x="${x(i)}" y="${h-8}" text-anchor="middle" font-size="11" fill="${css("--faint")}">${l}</text>`});
  let defs="",paths="";
  series.forEach((s,si)=>{const pts=s.v.map((v,i)=>[x(i),y(v)]),d=monotone(pts);
    defs+=`<linearGradient id="lg${si}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.c}" stop-opacity=".30"/><stop offset="1" stop-color="${s.c}" stop-opacity="0"/></linearGradient>`;
    paths+=`<path d="${d}L${x(n-1)},${m.t+ih}L${x(0)},${m.t+ih}Z" fill="url(#lg${si})"/><path d="${d}" fill="none" stroke="${s.c}" stroke-width="3" stroke-linecap="round"/>`});
  el.innerHTML=`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${defs}</defs>${g}${ax}${paths}<g id="hv" opacity="0"><line y1="${m.t}" y2="${m.t+ih}" stroke="${css("--mute")}" stroke-dasharray="3 4"/>${series.map(s=>`<circle r="6" fill="${s.c}" stroke="${css("--panel")}" stroke-width="3"/>`).join("")}</g><rect x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="transparent" id="hit"/></svg>`;
  const hv=el.querySelector("#hv"),hit=el.querySelector("#hit"),svg=el.querySelector("svg");
  const move=e=>{const r=svg.getBoundingClientRect(),px=(e.clientX-r.left)*(w/r.width),i=Math.max(0,Math.min(n-1,Math.round((px-m.l)/iw*(n-1))));
    hv.setAttribute("opacity",1);hv.querySelector("line").setAttribute("x1",x(i));hv.querySelector("line").setAttribute("x2",x(i));
    hv.querySelectorAll("circle").forEach((c,k)=>{c.setAttribute("cx",x(i));c.setAttribute("cy",y(series[k].v[i]))});
    showTip(`<b>${labels[i]}</b>`+series.map(s=>`<span style="color:${s.c}">●</span> ${s.n}: ${kr(s.v[i])}`).join("<br>"),e.clientX,e.clientY)};
  hit.addEventListener("pointermove",move);hit.addEventListener("pointerdown",move);hit.addEventListener("pointerleave",()=>{hv.setAttribute("opacity",0);hideTip()});
}
function colChart(el,vals,labels,sel,color,h=250){
  const w=Math.max(220,el.clientWidth),m={l:40,r:6,t:12,b:28},iw=w-m.l-m.r,ih=h-m.t-m.b,n=vals.length,max=niceMax(Math.max(...vals,1)),bw=iw/n,y=v=>m.t+ih-v/max*ih;
  let s=`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`;
  for(let i=0;i<=3;i++){const v=max*i/3;s+=`<line x1="${m.l}" x2="${w-m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${css("--line")}" ${i?'stroke-dasharray="3 5"':''}/><text x="${m.l-8}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="${css("--faint")}">${short(v)}</text>`}
  vals.forEach((v,i)=>{const bh=Math.max(v>0?4:0,v/max*ih),bx=m.l+i*bw+bw*.2,ww=bw*.6;
    s+=`<rect data-i="${i}" x="${bx}" y="${m.t+ih-bh}" width="${ww}" height="${bh}" rx="${Math.min(8,ww/2)}" fill="${color}" opacity="${i===sel?1:.55}"/><text x="${m.l+i*bw+bw/2}" y="${h-8}" text-anchor="middle" font-size="10.5" fill="${css("--faint")}">${labels[i]}</text>`});
  el.innerHTML=s+"</svg>";
  el.querySelectorAll("rect").forEach(r=>{const f=e=>{const i=+r.dataset.i;showTip(`<b>${MN[i]}</b>${kr(vals[i])}`,e.clientX,e.clientY)};r.addEventListener("pointermove",f);r.addEventListener("pointerdown",f);r.addEventListener("pointerleave",hideTip)});
}
function spark(vals,color,id){
  const w=200,h=60,max=Math.max(...vals,1),pts=vals.map((v,i)=>[i*w/(vals.length-1),h-6-(v/max)*(h-14)]),d=monotone(pts);
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" width="100%" height="100%"><defs><linearGradient id="sp${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${d}L${w},${h}L0,${h}Z" fill="url(#sp${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}
function donut(el,items,total,label){
  const R=70,C=2*Math.PI*R,sz=190;let off=0,arcs="";
  const tot=sum(items.map(i=>i.v));
  items.forEach((it,i)=>{if(it.v<=0)return;const len=it.v/tot*C,gap=items.filter(x=>x.v>0).length>1?3:0;
    arcs+=`<circle data-i="${i}" cx="95" cy="95" r="${R}" fill="none" stroke="${DCOL[i%6]}" stroke-width="24" stroke-dasharray="${Math.max(0,len-gap)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 95 95)" stroke-linecap="butt"/>`;off+=len});
  el.innerHTML=`<div style="width:${sz}px;height:${sz}px;position:relative;flex:none"><svg viewBox="0 0 190 190" width="${sz}" height="${sz}"><circle cx="95" cy="95" r="${R}" fill="none" stroke="${css("--chip")}" stroke-width="24"/>${arcs}</svg>
  <div style="position:absolute;inset:0;display:grid;place-content:center;text-align:center"><small style="color:var(--mute);font-size:11.5px">${esc(label)}</small><b style="font-size:21px;font-weight:800;letter-spacing:-.02em">${kr(total)}</b></div></div>
  <div class="leg">${items.map((it,i)=>`<div><i style="background:${DCOL[i%6]}"></i>${esc(it.n)}<b>${tot?Math.round(it.v/tot*100):0} %</b></div>`).join("")}</div>`;
  el.querySelectorAll("circle[data-i]").forEach(c=>{const f=e=>{const it=items[+c.dataset.i];showTip(`<b>${esc(it.n)}</b>${kr(it.v)}`,e.clientX,e.clientY)};c.addEventListener("pointermove",f);c.addEventListener("pointerdown",f);c.addEventListener("pointerleave",hideTip)});
}

/* ---------- render ---------- */
const SVG={
 lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
 palette:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.8 0-1.3-1-1.5-1-2.7 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/></svg>',
 grid:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
 chart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
 bill:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
 goal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></svg>',
 table:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M9 10v10"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 up:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>',
 down:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12M7 11l5 5 5-5M5 20h14"/></svg>',
 inc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5C9.5 8 14.5 8 14.5 10c0 2.5-5 1.5-5 4 0 2 5 2 5.1.5"/></svg>',
 reset:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>',
 sun:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
 moon:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/></svg>',
 check:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>'
};
const NAV=[["grid","sCards","Hem","home"],["chart","sStat","Statistik","stat"],["bill","sUnp","Räkningar","bills"],["goal","sGoal","Mer","more"],["table","sTbl","Tabell","table"]];
const isMob=()=>matchMedia("(max-width:860px)").matches;
function setTab(t){S.tab=t;document.body.dataset.tab=t;document.querySelectorAll(".nb[data-k]").forEach(x=>x.classList.toggle("on",x.dataset.k===t));render();window.scrollTo(0,0)}
function renderNav(){
  const rail=NAV.map(([i,t,l,k],n)=>`<button class="nb ${n?"":"on"}" data-t="${t}" data-k="${k}" title="${l}" aria-label="${l}">${SVG[i]}</button>`).join("");
  const bot=NAV.map(([i,t,l,k],n)=>`<button class="nb ${n?"":"on"}" data-t="${t}" data-k="${k}" aria-label="${l}">${SVG[i]}<span>${l}</span></button>`).join("");
  $("#rail").innerHTML=`<div class="logo"><svg width="24" height="24" viewBox="0 0 20 20" fill="none"><rect x="2" y="11" width="4" height="7" rx="1.5" fill="#fff" opacity=".6"/><rect x="8" y="7" width="4" height="11" rx="1.5" fill="#fff" opacity=".85"/><path d="M13.5 6.5l2 2 3-4" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>${rail}<div class="sp"></div><button class="nb" id="navCat" title="Kategorier och inställningar" aria-label="Inställningar">${SVG.table}</button>`;
  $("#bot").innerHTML=bot;
  document.body.dataset.tab=S.tab||"home";
  document.querySelectorAll(".nb[data-t]").forEach(b=>b.onclick=()=>{
    if(isMob()){setTab(b.dataset.k);return}
    document.getElementById(b.dataset.t).scrollIntoView({behavior:"smooth",block:"start"});
    document.querySelectorAll(".nb[data-t]").forEach(x=>x.classList.toggle("on",x.dataset.t===b.dataset.t))});
  const ni=$("#navCat");if(ni)ni.onclick=()=>openSettings();
}
function render(){
  const d=D(),k=curKey(),M=mstat(k),Y=yearStats(S.year),pm=mstat(prevKey(k));
  document.documentElement.dataset.theme=S.theme;$("#theme").innerHTML=S.theme==="dark"?SVG.sun:SVG.moon;
  $("#sub").textContent=`${MN[S.mi]} ${S.year} · löneperiod från den ${d.payday>1?d.payday+":e":"1:a"}`;
  // väljare
  const ys=new Set([S.year,2025,2026,2027,2028]);d.expenses.forEach(e=>ys.add(+pk(e.date).slice(0,4)));
  $("#selY").innerHTML=[...ys].sort().map(y=>`<option ${y===S.year?"selected":""}>${y}</option>`).join("");
  $("#selM").innerHTML=MN.map((m,i)=>`<option value="${i}" ${i===S.mi?"selected":""}>${m}</option>`).join("");
  // kort
  const yInc=sum(Y.map(m=>m.incAct-m.vinc)),ySp=sum(Y.map(m=>m.spent-m.coming)),yUn=sum(Y.map(m=>m.unpaid-m.vunpaid)),ySav=sum(Y.map(m=>m.saving)),yBud=sum(Y.map(m=>m.budSpend));
  const maxM=Y.reduce((a,m,i)=>m.spent>Y[a].spent?i:a,0);
  $("#cards").innerHTML=`
   <div class="kc b"><div class="t">Kvar att disponera i ${MN[S.mi].toLowerCase()}<span class="chipi">◔</span></div><div class="big">${kr(M.incAct-M.spent-M.unpaid)}</div><div class="f"><div>Inkomst i ${MS[S.mi]}<b>${kr(M.incAct)}</b></div><div>Betalt<b>${kr(M.spent-M.coming)}</b></div><div>Kommande<b>${kr(M.coming+M.unpaid)}</b></div></div></div>
   <div class="kc k"><div class="t">Utgifter i år<span class="chipi">◑</span></div><div class="big">${kr(ySp)}</div><div class="f"><div>Budget i år<b>${kr(yBud)}</b></div><div>Dyraste månad<b>${ySp?MN[maxM]:"–"}</b></div></div></div>
   <div class="kc g"><div class="t">Sparat i år<span class="chipi">◕</span></div><div class="big">${kr(ySav)}</div><div class="f"><div>Sparprocent<b>${yInc?Math.round(ySav/yInc*100):0} %</b></div><div>Mål<b>${Math.round(d.savePct*100)} %</b></div></div></div>`;
  // påminnelser
  const unp=d.bills.filter(b=>!b.paid&&!b.virt).sort((a,b)=>a.due.localeCompare(b.due));
  const due=[...d.bills.filter(b=>!b.paid&&(b.month===k||(!b.virt&&b.month<k))).map(b=>({id:b.id,name:b.name,amount:b.amount,date:b.due,a:"b"})),
    ...M.ex.filter(e=>e.virt||e.date>today).map(e=>({id:e.id,name:e.name,amount:e.amount,date:e.date,a:"e"}))].sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
  S.due=due;
  $("#rem").innerHTML=Array.from({length:4},(_,i)=>{const b=due[i];if(!b)return`<div class="rt empty">–</div>`;const dd=b.date.split("-").map(Number);
    return`<div class="rt ${b.date<today?"late":""}" data-${b.a}="${b.id}" style="cursor:pointer"><div class="d">${dd[2]}</div><div class="m">${MS[dd[1]-1]}</div><div class="n" title="${esc(b.name)}">${esc(b.name)}</div><div class="a">${kr(b.amount)}</div></div>`}).join("");
  $("#remMore").innerHTML=due.length?`<a class="link" data-q="due">${due.length>4?`+${due.length-4} till · `:""}${kr(sum(due.map(x=>x.amount)))}</a>`:"";
  // utgifter i månaden (alla, klicka för att ändra)
  $("#txT").textContent="Utgifter i "+MN[S.mi].toLowerCase();
  const last=M.ex.map((e,i)=>({...e,i})).sort((a,b)=>b.date.localeCompare(a.date)||b.i-a.i);
  $("#tx").innerHTML=last.length?last.map((e,i)=>{const dd=e.date.split("-").map(Number);return`<div class="row" data-e="${e.id}" style="cursor:pointer"><div class="ico" style="background:${CHIPS[i%6]}">${catIcon(e.cat)}</div><div class="tx"><b>${esc(e.name)}</b><span>${esc(e.cat)} · ${dd[2]} ${MS[dd[1]-1]}${e.virt||e.date>today?" · kommande":""}${e.rec?" · ↻":""}</span></div><div class="am neg">−${kr(e.amount)}</div><div class="trend dn">↘</div></div>`}).join(""):`<div class="empty">Inga utgifter i ${MN[S.mi].toLowerCase()}. Tryck på Ny utgift.</div>`;
  // donut
  const sorted=[...M.rows].filter(r=>r.act>0).sort((a,b)=>b.act-a.act),top=sorted.slice(0,5).map(r=>({n:r.name,v:r.act})),rest=M.spent-sum(top.map(t=>t.v));
  if(rest>0)top.push({n:"Övriga",v:rest});
  if(M.spent>0)donut($("#donut"),top,M.spent,"Utgifter "+MS[S.mi]);else $("#donut").innerHTML=`<div class="empty">Inga utgifter i ${MN[S.mi].toLowerCase()}.</div>`;
  // obetalda
  $("#unp").innerHTML=(unp.length?unp.slice(0,4).map((b,i)=>{const dd=b.due.split("-").map(Number);return`<div class="row" data-b="${b.id}" style="cursor:pointer"><div class="ico" style="background:${["#6D4AE0","#D1357A","#2E8B6B","#C98A12"][i]};color:#fff;font-weight:800">${esc(b.name[0]||"?").toUpperCase()}</div><div class="tx"><b>${esc(b.name)}</b><span style="${b.due<today?"color:var(--red)":""}">${dd[2]} ${MS[dd[1]-1]}${b.due<today?" · förfallen":""}${b.rec?" · ↻":""}</span></div><div class="am neg">−${kr(b.amount)}</div>${b.virt?"":`<button class="chk" data-pay="${b.id}" title="Markera som betald" aria-label="Markera som betald">${SVG.check}</button>`}</div>`}).join(""):`<div class="good">✓ Alla räkningar är betalda.</div>`)
   +`<div class="note">Obetalt i ${MN[S.mi].toLowerCase()}: <b style="color:var(--ink)">${kr(M.unpaid)}</b></div>`;
  // statistik
  const q=S.view==="q",lab=q?["Kv 1","Kv 2","Kv 3","Kv 4"]:MS.map(m=>m[0].toUpperCase()+m.slice(1));
  const agg=f=>q?[0,1,2,3].map(i=>sum(Y.slice(i*3,i*3+3).map(f))):Y.map(f);
  $("#kpis").innerHTML=`<div class="kpi"><div class="ki" style="background:rgba(56,189,248,.16);color:var(--sky)">↗</div><div><small>Inkomst i år</small><b>${kr(yInc)}</b></div></div><div class="kpi"><div class="ki" style="background:rgba(255,92,157,.16);color:var(--pink)">↘</div><div><small>Utgifter i år</small><b>${kr(ySp)}</b></div></div>`;
  $("#seg").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===S.view));
  lineChart($("#line"),lab,[{n:"Inkomst",c:"#38BDF8",v:agg(m=>m.incAct)},{n:"Utgifter",c:"#FF5C9D",v:agg(m=>m.spent)}]);
  // månadssammanfattning
  const dl=(c,p)=>p>0?(c>=p?1:-1)*Math.abs(c/p-1)*100:null;
  const tile=(t,cur,prev,bud,color,upGood,id,vals)=>{const x=dl(cur,prev),g=x===null?null:(x>=0)===upGood;
    return`<div class="tile"><small>${t} · ${MN[S.mi]}</small><div class="v" style="color:${color}">${kr(cur)}</div><div class="sp">${spark(vals,color,id)}</div>
    <div class="delta">${x===null?`<span class="mut">–</span>`:`<i style="background:${g?"#4C9A12":"#E5337F"}">${x>=0?"▲":"▼"}</i>${Math.abs(x).toFixed(1).replace(".",",")} %`}</div>
    <div class="sm">${bud>0?`${Math.round(cur/bud*100)} % av budget (${kr(bud)})`:"Ingen budget angiven"} · mot förra månaden</div></div>`};
  $("#sum").innerHTML=tile("Inkomst",M.incAct,pm.incAct,M.incBud,"var(--sky)",true,"a",Y.map(m=>m.incAct))+tile("Utgifter",M.spent,pm.spent,M.budSpend,"var(--pink)",false,"b",Y.map(m=>m.spent));
  // snabbval
  $("#quick").innerHTML=`<button class="qb" data-q="exp">${SVG.plus}Ny utgift</button><button class="qb" data-q="bill">${SVG.bill}Ny räkning</button><button class="qb" data-q="inc">${SVG.inc}Ny inkomst</button><button class="qb" data-q="cat">${SVG.table}Kategorier</button><button class="qb" data-q="ref">${SVG.reset}Uppdatera</button><button class="qb" data-q="all">${SVG.grid}Alla räkningar</button><button class="qb" data-q="sec">${SVG.lock}Säkerhet</button><button class="qb" data-q="thm">${SVG.palette}Teman</button><button class="btn pri wide" style="grid-column:1/-1" data-q="rep">Öppna årsrapport ›</button>`;
  // budget mot utfall
  const br=M.rows.filter(r=>r.bud>0||r.act>0).sort((a,b)=>b.act-a.act);
  $("#bars").innerHTML=br.length?br.map(r=>{const mx=Math.max(r.bud,r.act,1),cl=r.bud>0&&r.act>r.bud?"over":r.bud>0&&r.act>=.9*r.bud?"near":"";
    return`<div class="bar"><div class="nm"><span>${r.icon}</span>${esc(r.name)}</div><div class="tr"><div class="fl ${cl}" style="width:${r.act/mx*100}%"></div>${r.bud>0?`<div class="mk" style="left:calc(${r.bud/mx*100}% - 1px)"></div>`:""}</div><div class="vl"><b>${kr(r.act)}</b> / ${r.bud?kr(r.bud):"ingen budget"}</div></div>`}).join("")+`<div class="note">Strecket visar budgeten. Orange = över 90 %, rosa = över budget.</div>`:`<div class="empty">Inga budgetrader eller utgifter för ${MN[S.mi].toLowerCase()}.</div>`;
  // sparande per månad
  colChart($("#cols"),Y.map(m=>m.saving),MS.map(m=>m[0].toUpperCase()),S.mi,"#9BE22B");
  // varningar
  const wr=M.rows.filter(r=>r.bud>0&&r.act>r.bud).sort((a,b)=>(b.act-b.bud)-(a.act-a.bud)).slice(0,5);
  $("#warn").innerHTML=wr.length?wr.map(r=>`<div class="warn"><div class="ico">⚠️</div><div class="tx" style="flex:1;min-width:0"><b>${esc(r.name)}</b><br><span style="color:var(--mute);font-size:12px">Budget ${kr(r.bud)} · utfall ${kr(r.act)}</span></div><b class="neg" style="color:var(--red)">+${kr(r.act-r.bud)}</b></div>`).join("")+`<div class="note">Belopp visar hur mycket du gått över budget.</div>`:`<div class="good">✓ Inga kategorier över budget. Bra jobbat.</div>`;
  // tabell
  $("#tbl").innerHTML=`<thead><tr><th>Månad</th><th class="hm">Budg. inkomst</th><th>Fakt. inkomst</th><th class="hm">Budg. utgifter</th><th>Fakt. utgifter</th><th class="hm">Sparande</th><th>Kvar</th><th></th></tr></thead><tbody>${Y.map((m,i)=>`<tr class="m ${i===S.mi?"sel":""}" data-m="${i}"><td><b>${MN[i]}</b></td><td class="hm">${m.incBud?kr(m.incBud):"–"}</td><td>${m.incAct?kr(m.incAct):"–"}</td><td class="hm">${m.budSpend?kr(m.budSpend):"–"}</td><td>${m.spent?kr(m.spent):"–"}</td><td class="hm">${m.saving?kr(m.saving):"–"}</td><td class="${m.kvar<0?"neg":""}">${m.status==="none"?"–":kr(m.kvar)}</td><td title="${SL[m.status]}"><span class="dot ${m.status}"></span></td></tr>`).join("")}</tbody><tfoot><tr><td>Totalt</td><td class="hm">${kr(sum(Y.map(m=>m.incBud)))}</td><td>${kr(yInc)}</td><td class="hm">${kr(yBud)}</td><td>${kr(ySp)}</td><td class="hm">${kr(ySav)}</td><td>${kr(yInc-ySp-yUn)}</td><td></td></tr></tfoot>`;
  // inkomster i månaden
  const incs=d.income.filter(i=>i.month===k||i.month==="Alla");
  $("#goals").innerHTML=incs.length?incs.map(i=>`<div class="row" data-i="${i.id}" style="cursor:pointer"><div class="ico" style="background:rgba(56,189,248,.16)">💰</div><div class="tx"><b>${esc(i.name)}</b><span>${i.type}${i.virt?" · ↻ planerad":i.rec?" · ↻ varje månad":""}</span></div><div class="am pos">+${kr(i.amount)}</div></div>`).join("")+`<div class="note">Sparprocent i år: ${yInc?Math.round(ySav/yInc*100):0} %</div>`:`<div class="empty">Ingen inkomst i ${MN[S.mi].toLowerCase()}.</div>`;
  save();
}

/* ---------- händelser ---------- */
$("#selY").onchange=e=>{S.year=+e.target.value;render()};
$("#selM").onchange=e=>{S.mi=+e.target.value;render()};
$("#theme").onclick=()=>{S.theme=S.theme==="dark"?"light":"dark";render()};
$("#seg").onclick=e=>{const b=e.target.closest("button");if(!b)return;S.view=b.dataset.v;render()};
$("#addExp").onclick=()=>openForm("exp");$("#fab").onclick=()=>openForm("exp");
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-q],[data-pay],[data-e],[data-b],.row[data-i],tr.m");if(!t)return;
  if(t.dataset.pay!==undefined){e.stopPropagation();api("markPaid",[+t.dataset.pay],"Räkningen är markerad som betald");return}
  const real=(list,id)=>{const x=list.find(y=>String(y.id)===String(id));return x&&x.virt?list.find(y=>y.id===x.src):x};
  if(t.dataset.e!==undefined){const x=real(D().expenses,t.dataset.e);if(String(t.dataset.e)[0]==="v")toast("Planerad kopia. Ändringar här gäller kommande månader.");openForm("exp",x);return}
  if(t.dataset.b!==undefined){const x=real(D().bills,t.dataset.b);if(String(t.dataset.b)[0]==="v")toast("Planerad kopia. Ändringar här gäller kommande månader.");openForm("bill",x);return}
  if(t.dataset.i!==undefined){const x=real(D().income,t.dataset.i);if(String(t.dataset.i)[0]==="v")toast("Planerad kopia. Ändringar här gäller kommande månader.");openForm("inc",x);return}
  if(t.matches("tr.m")){S.mi=+t.dataset.m;render();window.scrollTo({top:0,behavior:"smooth"});return}
  const q=t.dataset.q;
  if(q==="exp"||q==="bill"||q==="inc")openForm(q);
  if(q==="cat")openSettings();
  if(q==="ref")load(()=>toast("Uppdaterat"));
  if(q==="all")openBills();
  if(q==="due")openDue();
  if(q==="sec")openSecurity();
  if(q==="thm")openThemes();
  if(q==="rep")document.getElementById("sTbl").scrollIntoView({behavior:"smooth"});
});
window.addEventListener("resize",(()=>{let t;return()=>{clearTimeout(t);t=setTimeout(render,120)}})());

/* ---------- formulär ---------- */
function modal(html){const m=$("#modal");m.innerHTML=`<div class="modal"><div class="mc">${html}</div></div>`;m.querySelector(".modal").addEventListener("click",e=>{if(e.target.classList.contains("modal"))closeModal()});return m}
const closeModal=()=>$("#modal").innerHTML="";
function openForm(kind,it){
  const d=D(),edit=!!it,cats=d.cats.map(c=>`<option ${it&&it.cat===c.name?"selected":""}>${esc(c.name)}</option>`).join("");
  const months=MN.map((m,i)=>`<option value="${key(S.year,i)}" ${(it&&it.month===key(S.year,i))||(!it&&i===S.mi)?"selected":""}>${m} ${S.year}</option>`).join("");
  const v=(x,def="")=>esc(it&&it[x]!==undefined?it[x]:def);
  const T={exp:["utgift",`<label>Vad</label><input name="name" required value="${v("name")}"><label>Belopp (kr)</label><input name="amount" type="number" min="0" step="any" inputmode="decimal" required value="${v("amount")}"><label>Datum</label><input name="date" type="date" value="${v("date",today)}" required><label>Kategori</label><select name="cat">${cats}</select><label class="chkl"><input type="checkbox" name="rec" ${it&&it.rec?"checked":""}> Återkommande varje månad</label>`],
   bill:["räkning",`<label>Räkning</label><input name="name" required value="${v("name")}"><label>Belopp (kr)</label><input name="amount" type="number" min="0" step="any" inputmode="decimal" required value="${v("amount")}"><label>Förfaller</label><input name="due" type="date" value="${v("due",today)}" required><label>Kategori</label><select name="cat">${cats}</select><label>Betald</label><select name="paid"><option value="Nej" ${it&&it.paid?"":"selected"}>Nej</option><option value="Ja" ${it&&it.paid?"selected":""}>Ja</option></select><label class="chkl"><input type="checkbox" name="rec" ${it&&it.rec?"checked":""}> Återkommande varje månad</label>`],
   inc:["inkomst",`<label>Namn</label><input name="name" required value="${v("name")}"><label>Belopp (kr)</label><input name="amount" type="number" min="0" step="any" inputmode="decimal" required value="${v("amount")}"><label>Månad</label><select name="month">${months}</select><label>Typ</label><select name="type"><option ${it&&it.type==="Faktisk"?"selected":""}>Faktisk</option><option ${it&&it.type==="Budget"?"selected":""}>Budget</option></select><label class="chkl"><input type="checkbox" name="rec" ${it&&it.rec?"checked":""}> Återkommande varje månad</label>`]}[kind];
  modal(`<form id="f"><h3>${edit?"Ändra":"Ny"} ${T[0]}</h3>${T[1]}<div class="acts">${edit?`<button type="button" class="btn soft" id="fd" style="margin-right:auto;color:var(--red)">Ta bort</button>`:""}<button type="button" class="btn soft" id="fc">Avbryt</button><button class="btn pri">Spara</button></div></form>`);
  $("#fc").onclick=closeModal;
  if(edit)$("#fd").onclick=()=>askDelete(kind,it);
  $("#f").onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),a=Number(f.amount);if(!f.name||!(a>=0))return;
    const o={id:it?it.id:null,name:f.name.trim(),amount:a,rec:f.rec==="on"};
    let note="Sparat";if(kind==="exp"){o.date=f.date;o.cat=f.cat;const k=pk(f.date);if(k!==curKey())note=`Sparat i löneperioden för ${MN[+k.slice(5)-1].toLowerCase()} ${k.slice(0,4)}`}
    if(kind==="bill"){o.due=f.due;o.cat=f.cat;o.paid=f.paid==="Ja"}
    if(kind==="inc"){o.month=f.month;o.type=f.type}
    closeModal();api({exp:"saveExpense",bill:"saveBill",inc:"saveIncome"}[kind],[o],note);};
}
function askDelete(kind,it){
  const list=(kind==="exp"?D().expenses:kind==="bill"?D().bills:D().income).filter(x=>!x.virt&&sKey(x)===sKey(it)),dateOf=kind==="exp"?x=>x.date:kind==="bill"?x=>x.due:x=>x.month;
  if(list.length<2&&!it.rec){if(!confirm("Ta bort raden?"))return;closeModal();api("deleteRow",[kind,it.id],"Borttaget");return}
  const sorted=[...list].sort((a,b)=>dateOf(a).localeCompare(dateOf(b))),latest=sorted[sorted.length-1],isLatest=latest.id===it.id,prev=sorted.length>1?sorted[sorted.length-2]:null;
  modal(`<h3>Ta bort ${esc(it.name)}?</h3><p style="color:var(--mute);margin:0 0 14px">${esc(it.name)} finns i ${list.length} ${list.length===1?"månad":"månader"}${it.rec?" och kommer tillbaka varje månad":""}.</p>
  <div class="acts" style="flex-direction:column;align-items:stretch;gap:8px"><button class="btn pri" id="da" style="justify-content:center;background:var(--red)">Ta bort alla (${list.length} st) och sluta upprepa</button><button class="btn soft" id="d1" style="justify-content:center">Ta bort bara den här${isLatest&&it.rec?" och sluta upprepa":""}</button><button class="btn soft" id="dc" style="justify-content:center">Avbryt</button></div>`);
  $("#dc").onclick=closeModal;
  $("#da").onclick=()=>{closeModal();api("deleteRows",[kind,list.map(x=>x.id)],`${list.length} rader borttagna`)};
  $("#d1").onclick=()=>{closeModal();api("deleteOne",[kind,it.id,isLatest&&prev&&prev.rec?prev.id:null],"Borttaget")};
}
function openDue(){
  const due=S.due||[];
  modal(`<h3>Kommande betalningar · ${MN[S.mi]}</h3>${due.length?due.map(b=>{const dd=b.date.split("-").map(Number);return`<div class="row" data-${b.a}="${b.id}" style="cursor:pointer"><div class="ico" style="background:rgba(139,92,246,.2)">${b.date<today?"⚠️":"📅"}</div><div class="tx"><b>${esc(b.name)}</b><span style="${b.date<today?"color:var(--red)":""}">${dd[2]} ${MS[dd[1]-1]}${b.date<today?" · förfallen":""}${b.a==="b"?" · räkning":""}</span></div><div class="am neg">−${kr(b.amount)}</div></div>`}).join("")+`<div class="note">Totalt: <b style="color:var(--ink)">${kr(sum(due.map(x=>x.amount)))}</b>. Utgifter räknas som betalda när datumet har passerat.</div>`:`<div class="good">✓ Inget kvar att betala den här månaden.</div>`}<div class="acts"><button class="btn soft" id="dz">Stäng</button></div>`);
  $("#dz").onclick=closeModal;
}
function openBills(){
  const bs=D().bills.filter(b=>!b.virt).sort((a,b)=>b.due.localeCompare(a.due));
  modal(`<h3>Alla räkningar</h3>${bs.length?bs.map(b=>{const dd=b.due.split("-").map(Number);return`<div class="row" data-b="${b.id}" style="cursor:pointer"><div class="ico" style="background:rgba(139,92,246,.2)">${catIcon(b.cat)}</div><div class="tx"><b>${esc(b.name)}</b><span>${dd[2]} ${MS[dd[1]-1]} ${dd[0]} · ${b.paid?"betald":"obetald"}${b.rec?" · ↻ varje månad":""}</span></div><div class="am ${b.paid?"":"neg"}">${kr(b.amount)}</div></div>`}).join(""):`<div class="empty">Inga räkningar.</div>`}<div class="acts"><button class="btn soft" id="bc">Stäng</button><button class="btn pri" id="bn">＋ Ny räkning</button></div>`);
  $("#bc").onclick=closeModal;$("#bn").onclick=()=>openForm("bill");
}
function openSettings(){
  const d=D(),n0=Math.min(MAXC,d.cats.length+1);
  const row=(c,i)=>`<div class="crow" style="display:grid;grid-template-columns:1fr 64px 96px;gap:8px;margin-bottom:8px"><input name="n${i}" placeholder="Namn" value="${esc(c.name)}"><input name="i${i}" placeholder="🙂" value="${esc(c.icon)}" style="text-align:center"><input name="b${i}" type="number" min="0" placeholder="kr" value="${c.budget===""?"":c.budget}"></div>`;
  modal(`<form id="sf"><h3>Kategorier och inställningar</h3><label>Lönedag (dag i månaden)</label><input name="payday" type="number" min="1" max="31" value="${d.payday}">
  <label>Kategorier: namn, ikon och budget per månad</label><div id="crows">${Array.from({length:n0},(_,i)=>row(d.cats[i]||{name:"",icon:"",budget:""},i)).join("")}</div>
  <button type="button" class="btn soft" id="addc" style="width:100%;margin-bottom:8px">＋ Ny kategori</button>
  <div class="note">Byter du namn på en kategori behåller gamla poster det gamla namnet. Lägg hellre till en ny kategori. Du kan ha upp till ${MAXC}. För att ta bort en kategori tömmer du namnet.</div>
  <div class="acts"><button type="button" class="btn soft" id="sc">Avbryt</button><button class="btn pri">Spara</button></div></form>`);
  let cnt=n0;
  $("#addc").onclick=()=>{if(cnt>=MAXC){toast("Högst "+MAXC+" kategorier");return}
    $("#crows").insertAdjacentHTML("beforeend",row({name:"",icon:"",budget:""},cnt));cnt++;
    const inp=$("#crows").lastElementChild.querySelector("input");inp.focus();inp.scrollIntoView({block:"center"})};
  $("#sc").onclick=closeModal;
  $("#sf").onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),cats=[];
    for(let i=0;i<cnt;i++){const n=(f["n"+i]||"").trim();if(n)cats.push({name:n,icon:(f["i"+i]||"").trim()||"•",budget:Number(f["b"+i])||0})}
    closeModal();api("saveSettings",[{payday:Number(f.payday)||26,cats}],"Inställningarna är sparade")};
}

/* ---------- Teman: lägg till nya i listan nedan ---------- */
const THEMES=[
 {id:"glass",name:"Glas",desc:"Mörkt frostat glas med orange accent",sw:["#0B0806","#FF9A2E","#F97316"]},
 {id:"frost",name:"Frost",desc:"Ljust pastellglas i lila, rosa och blått",sw:["#F3EEFF","#7C5CFF","#FF8AD0"]},
 {id:"classic",name:"Klassisk",desc:"Det ursprungliga mörka utseendet med lila",sw:["#080D1B","#8B5CF6","#38BDF8"]}
];
const curTheme=()=>document.documentElement.dataset.style||"glass";
function openThemes(){
  const cur=curTheme();
  modal(`<h3>Teman</h3><p style="color:var(--mute);margin:0 0 14px">Välj utseende. Det sparas på den här enheten.</p><div id="thl" style="display:grid;gap:10px">${THEMES.map(t=>`<button type="button" data-th="${t.id}" style="display:flex;align-items:center;gap:14px;text-align:left;padding:12px 14px;border-radius:20px;border:1.5px solid ${t.id===cur?"var(--purple)":"var(--line)"};background:var(--panel2);width:100%"><span style="width:58px;height:58px;border-radius:16px;flex:none;background:linear-gradient(135deg,${t.sw[0]} 0 45%,${t.sw[1]} 45% 75%,${t.sw[2]} 75%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)"></span><span style="flex:1;min-width:0"><b style="display:block;font-size:15px">${t.name}</b><span style="color:var(--mute);font-size:12.5px">${t.desc}</span></span>${t.id===cur?`<span style="color:var(--purple)">${SVG.check}</span>`:""}</button>`).join("")}</div><div class="acts"><button class="btn soft" id="thc">Stäng</button></div>`);
  $("#thc").onclick=closeModal;
  $("#thl").onclick=e=>{const b=e.target.closest("[data-th]");if(!b)return;
    document.documentElement.dataset.style=b.dataset.th;try{localStorage.setItem("mk.style",b.dataset.th)}catch(_){}
    openThemes()};
}

/* ---------- PIN-lås ---------- */
const PINK="mk.pin",LOCK_AFTER=300000,SESSK="mk.sess";
const stamp=()=>{try{sessionStorage.setItem(SESSK,String(Date.now()))}catch(e){}};
const fresh=()=>{try{return Date.now()-(+sessionStorage.getItem(SESSK)||0)<LOCK_AFTER}catch(e){return false}};
/* Pull-to-refresh laddar om sidan men räknas inte som att appen stängts: koden kommer först efter 5 min utan aktivitet. */
["pointerdown","touchstart","keydown"].forEach(ev=>document.addEventListener(ev,()=>{if(!$("#lock"))stamp()},{passive:true,capture:true}));
const PIN=()=>{try{return JSON.parse(localStorage.getItem(PINK))}catch(e){return null}};
const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a)));
async function pinHash(pin,salt){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:Uint8Array.from(atob(salt),c=>c.charCodeAt(0)),iterations:200000},k,256))}
async function pinSet(pin){const salt=b64(crypto.getRandomValues(new Uint8Array(16)));localStorage.setItem(PINK,JSON.stringify({salt,hash:await pinHash(pin,salt),len:pin.length,fails:0,until:0}))}
function wipeLocal(){try{localStorage.removeItem(TOKK);localStorage.removeItem(CACHEK);localStorage.removeItem(PINK);localStorage.removeItem(CFGK)}catch(e){}}
let lockedAt=0,hiddenAt=0;
function lockScreen(force){
  const p=PIN();if(!p)return false;if($("#lock"))return true;if(!force&&fresh())return false;
  const d=document.createElement("div");d.id="lock";
  d.innerHTML=`<div class="lk"><div class="lkl">Månadskoll</div><div class="lkh" id="lkh">Ange PIN-kod</div><div class="dots" id="lkd"></div><div class="pad">${[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map(k=>k===""?"<span></span>":`<button type="button" data-k="${k}">${k}</button>`).join("")}</div></div>`;
  document.body.appendChild(d);document.body.style.overflow="hidden";
  let v="";const dots=()=>{$("#lkd").innerHTML=[0,1,2,3,4,5].map(i=>`<i class="${i<v.length?"on":""}"></i>`).join("")};dots();
  const msg=t=>$("#lkh").textContent=t;
  /* final=false: tyst kontroll medan du fortfarande kan skriva fler siffror (räknas inte som fel) */
  const try_=async(final=true)=>{const q=PIN();if(!q)return unlock();
    if(Date.now()<q.until){msg("Vänta "+Math.ceil((q.until-Date.now())/1000)+" s");v="";dots();return}
    const tried=v;
    if(await pinHash(tried,q.salt)===q.hash){q.fails=0;q.until=0;q.len=tried.length;localStorage.setItem(PINK,JSON.stringify(q));unlock();return}
    if(!final||tried!==v)return;
    q.fails=(q.fails||0)+1;
    if(q.fails>=10){wipeLocal();unlock();location.reload();return}
    q.until=q.fails>=3?Date.now()+Math.min(300,5*2**(q.fails-3))*1000:0;localStorage.setItem(PINK,JSON.stringify(q));
    msg(q.fails>=7?"Fel PIN. "+(10-q.fails)+" försök kvar innan data rensas":"Fel PIN-kod");v="";dots()};
  const unlock=()=>{stamp();d.remove();document.body.style.overflow="";start()};
  d.onclick=e=>{const b=e.target.closest("button");if(!b)return;const k=b.dataset.k;
    if(k==="⌫")v=v.slice(0,-1);else if(v.length<6)v+=k;dots();
    clearTimeout(lockScreen.t);if(k==="⌫"||v.length<4)return;
    const L=(PIN()||{}).len;
    if(L){if(v.length>=L)try_()}            // känd längd: kontrollera först när alla siffror är inmatade
    else if(v.length===6)try_();            // okänd längd (äldre PIN): 6 siffror = slutgiltigt försök
    else{try_(false);lockScreen.t=setTimeout(()=>{if(v.length>=4&&v.length<6)try_()},2500)}}; // 4–5 siffror: tyst koll, fel först efter 2,5 s paus
  return true;
}
document.addEventListener("visibilitychange",()=>{if(document.hidden){hiddenAt=Date.now();if(!$("#lock"))stamp()}else if(PIN()&&hiddenAt&&Date.now()-hiddenAt>LOCK_AFTER){lockScreen(true)}});
function openSecurity(){
  const has=!!PIN();
  modal(`<h3>Säkerhet</h3><p style="color:var(--mute);margin:0 0 14px">${has?"PIN-lås är på. Appen låses när du öppnar den och efter 30 sekunder i bakgrunden.":"Lägg till en PIN-kod så att ingen kan öppna appen om de får tag i din telefon."}</p><div class="acts" style="flex-wrap:wrap;gap:8px"><button class="btn pri" id="sp">${has?"Byt PIN-kod":"Ställ in PIN-kod"}</button>${has?'<button class="btn soft" id="sr">Ta bort PIN</button>':""}<button class="btn soft" id="sg">Google-koppling</button><button class="btn soft" id="sc">Stäng</button></div><div class="note">PIN-koden skyddar mot nyfikna blickar. Den ersätter inte skärmlåset på telefonen. Efter 10 felförsök rensas sparade uppgifter på enheten.</div>`);
  $("#sc").onclick=closeModal;$("#sg").onclick=()=>openConnect(false);
  if(has)$("#sr").onclick=()=>{localStorage.removeItem(PINK);closeModal();toast("PIN borttagen")};
  $("#sp").onclick=()=>{
    modal(`<form id="pf"><h3>${has?"Byt":"Ny"} PIN-kod</h3><label>4–6 siffror</label><input name="a" inputmode="numeric" pattern="\\d{4,6}" maxlength="6" required autocomplete="off" type="password"><label>Upprepa</label><input name="b" inputmode="numeric" pattern="\\d{4,6}" maxlength="6" required autocomplete="off" type="password"><div id="pe" class="note"></div><div class="acts"><button type="button" class="btn soft" id="pc">Avbryt</button><button class="btn pri">Spara</button></div></form>`);
    $("#pc").onclick=openSecurity;
    $("#pf").onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));
      if(!/^\d{4,6}$/.test(f.a))return $("#pe").textContent="Använd 4–6 siffror";
      if(f.a!==f.b)return $("#pe").textContent="PIN-koderna är olika";
      await pinSet(f.a);closeModal();toast("PIN-kod sparad")}};
}
/* Start: med giltig token hämtas färsk data direkt. Utan token visas sparade
   uppgifter och en liten knapp. Google öppnas bara när du trycker. */
/* ---------- Nyheter ----------
   Lägg till en ny post ÖVERST med nästa nummer när appen ändras.
   Den visas en gång efter att PIN-koden är godkänd. */
const NEWS=[
 {n:7,d:"2026-12-04",t:"Nytt i Månadskoll",items:[
  "Ny knapp Teman under Mer. Där samlas alla utseenden med förhandsvisning, och du byter med ett tryck.",
  "Säkerhet har fått en egen ikon."]},
 {n:6,d:"2026-12-04",t:"Nytt i Månadskoll",items:[
  "Nytt utseende: Frost, med ljust frostat glas i lila, rosa och blått.",
  "Byt utseende under Mer > Säkerhet > Utseende. Varje tryck går vidare till nästa: Glas, Frost och Klassisk."]},
 {n:5,d:"2026-12-04",t:"Nytt i Månadskoll",items:[
  "Nytt utseende: Glas, med frostade kort, orange accent och en flytande meny längst ner.",
  "Du kan byta tillbaka till det gamla utseendet under Mer > Säkerhet > Utseende."]},
 {n:4,d:"2026-12-04",t:"Nytt i Månadskoll",items:[
  "Uppdaterar du genom att dra nedåt kommer PIN-koden inte längre fram. Koden efterfrågas när appen har varit stängd eller i bakgrunden i mer än 5 minuter."]},
 {n:3,d:"2026-12-03",t:"Nytt i Månadskoll",items:[
  "Du kan nu ha upp till 30 kategorier. Under Mer > Kategorier finns knappen Ny kategori.",
  "På mobilen visas ett nyckeltalskort i taget, med prickar under som visar vilket kort du ser.",
  "Appen försöker inte längre logga in mot Google i bakgrunden vid start. Du loggar in när du anger PIN-koden eller trycker på knappen."]},
 {n:2,d:"2026-12-01",t:"Nytt i Månadskoll",items:[
  "Påminnelser visar nu alla kommande betalningar i månaden, även utgifter som hyra och lån. Tryck på summan för hela listan.",
  "Kvar att disponera visar månaden uppdelad i Betalt och Kommande.",
  "Utgifter räknas som betalda när datumet har passerat. Räkningar bockar du av själv.",
  "Lön och andra inkomster kan vara återkommande.",
  "Återkommande poster syns som planerade i alla kommande månader. Ta bort en post: välj bara den här eller alla.",
  "December är lönen 26 dec–25 jan. Appen öppnar alltid på innevarande månad.",
  "Inloggningen sparas i en timme och PIN-koden kontrolleras först när alla siffror är inmatade."]},
 {n:1,d:"2026-12-01",t:"Nyheter",items:["Nu visas nyheter här när appen har uppdaterats."]}
];
const NEWSK="mk.news";
function showNews(){
  let seen=0;try{seen=+localStorage.getItem(NEWSK)||0}catch(e){}
  const top=NEWS[0].n;if(seen>=top)return;
  const list=seen?NEWS.filter(x=>x.n>seen):[NEWS[0]];
  const open=()=>{if($("#modal").innerHTML||$("#lock")){setTimeout(open,1500);return}
    modal(`<h3>✨ ${esc(list[0].t)}</h3>${list.map(x=>`<ul style="margin:0 0 10px;padding-left:20px;color:var(--ink);line-height:1.5">${x.items.map(i=>`<li style="margin-bottom:6px">${esc(i)}</li>`).join("")}</ul>`).join("")}<div class="note">${esc(list[0].d)}</div><div class="acts"><button class="btn pri" id="nok">Okej</button></div>`);
    $("#nok").onclick=closeModal;try{localStorage.setItem(NEWSK,String(top))}catch(e){}};
  setTimeout(open,700);
}
function start(){showNews();const c=CFG();if(!c.client||!c.sheet||hasTok()||!S.loaded)load();else stale(true)}
loadTok();renderNav();render();cached();
if(!lockScreen())start();
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").then(reg=>{reg.addEventListener("updatefound",()=>{const w=reg.installing;w&&w.addEventListener("statechange",()=>{if(w.state==="installed"&&navigator.serviceWorker.controller){toast("Ny version finns",()=>location.reload());const t=$("#tu");if(t)t.textContent="Uppdatera"}})})}).catch(()=>{}));

/* prickar under kortraden (mobil) */
(function(){const el=document.getElementById("cards");if(!el)return;
  const d=document.createElement("div");d.id="cdots";el.after(d);
  const upd=()=>{const n=el.children.length;if(!n){d.innerHTML="";return}
    const i=Math.round(el.scrollLeft/Math.max(1,el.clientWidth));
    if(d.children.length!==n)d.innerHTML="<i></i>".repeat(n);
    [...d.children].forEach((x,k)=>x.classList.toggle("on",k===i))};
  el.addEventListener("scroll",upd,{passive:true});
  new MutationObserver(upd).observe(el,{childList:true});upd()})();
