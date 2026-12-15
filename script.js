/* ===== Пророчество о новогодней сударыне ===== */
(() => {
"use strict";
const D = window.QUEST_DATA;
const app = document.getElementById("app");
const worldStack = document.getElementById("worldStack");
const garland = document.getElementById("garland");
if (!D || !app || !worldStack || !garland) {
  if (app) app.innerHTML = '<div class="loading-screen"><p>Сказка не смогла проснуться: проверь файл data.js.</p></div>';
  return;
}

const KEY = "novogodniyVestnikQuest_v1";
const SOUND_KEY = "novogodniyVestnikQuest_sound";
const RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
const ASSETS = String((D.paths && D.paths.assets) || "assets").replace(/\/+$/, "");
const COMPANION = (D.paths && D.paths.companion) || "vasiliy_character.png";
const JOURNAL_PATH = (D.paths && D.paths.journal) || "журнал/index.html";
const H = Object.assign({
  vasiliyAsk:"Попросить подсказку Василия", vasiliyHide:"Скрыть подсказку Василия",
  vasiliyWho:"Василий шепчет", wiseAsk:"Обратиться к Великой мудрой сударыне",
  wiseWho:"Великая мудрая сударыня", close:"Скрыть подсказку"
}, D.hints || {});

const NAME = Object.assign(
  { nom:"Катерина", gen:"Катерины", dat:"Катерине", acc:"Катерину", ins:"Катериной", pre:"Катерине" },
  D.name || {}
);
const lady = s => String(s).replace(/\{name(?::(nom|gen|dat|acc|ins|pre))?\}/g, (_, c) => NAME[c || "nom"]);
const src = f => esc(ASSETS) + "/" + f;

let state = loadState();
let memoryTimer = null, memoryInterval = null, flyTimer = null, worldTimer = null, toastTimer = null;
let morozkoPhase = "ready";
let selectedSymbols = [], selectedChoice = null, order = [], extra = null, extraHome = 0;
let selectedClues = [], assignments = {};
let pendingBall = null;
let worldKey = null, currentLayer = null, garlandKey = "";
let hintOwner = null, hintTrial = 0;

/* ---------- утилиты ---------- */
function freshState(){ return { completed:false, unlocked:0, balls:[], completedAt:null, journalUnlocked:false, choice:null }; }
function loadState(){
  try { const s = JSON.parse(localStorage.getItem(KEY));
    return s && Array.isArray(s.balls) ? Object.assign(freshState(), s) : freshState();
  } catch(e){ return freshState(); }
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(state)); } catch(e){} }
function esc(s){ return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
function mix(a,b,t){
  const pa=parseInt(a.slice(1),16), pb=parseInt(b.slice(1),16);
  const r=Math.round(((pa>>16)&255)+(((pb>>16)&255)-((pa>>16)&255))*t);
  const g=Math.round(((pa>>8)&255)+(((pb>>8)&255)-((pa>>8)&255))*t);
  const bl=Math.round((pa&255)+((pb&255)-(pa&255))*t);
  return "#"+((1<<24)+(r<<16)+(g<<8)+bl).toString(16).slice(1);
}
function shuffle(arr){ const a=arr.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }
function rng(seed){ let s=seed; return ()=>((s=(s*9301+49297)%233280)/233280); }
function vib(p){ if(navigator.vibrate){ try{ navigator.vibrate(p); }catch(e){} } }
function toast(msg){
  const t=document.getElementById("toast"); if(!t) return; clearTimeout(toastTimer);
  t.textContent=msg; t.classList.add("show");
  toastTimer=setTimeout(()=>t.classList.remove("show"),2400);
}
function preload(file){ if(!file) return; const im=new Image(); im.src=ASSETS+"/"+file; }
const reported = new Set();
document.addEventListener("error", e => {
  const t=e.target;
  if(t && t.tagName==="IMG"){
    const s=t.getAttribute("src")||"";
    if(!reported.has(s)){ reported.add(s); console.info("[Сказка] файл не найден:",s,"— показана рисованная сцена. Проверь paths.assets в data.js"); }
  }
}, true);
function syncImgs(root){
  if(!root) return;
  root.querySelectorAll("img").forEach(img=>{
    if(img.complete){
      if(img.naturalWidth>0){ const s=img.previousElementSibling; if(s && s.tagName && s.tagName.toLowerCase()==="svg") s.style.display="none"; }
      else img.remove();
    }
  });
}
const IMG_ATTR = 'onload="var s=this.previousElementSibling;if(s)s.style.display=\'none\'" onerror="this.remove()"';

/* ---------- звук ---------- */
const AudioFX = (() => {
  let ctx=null, master=null, unlocked=false, enabled=true;
  try { enabled = localStorage.getItem(SOUND_KEY) !== "0"; } catch(e){}
  function ensure(){
    if(!unlocked) return false;
    if(!ctx){
      const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return false;
      ctx=new AC(); master=ctx.createGain(); master.gain.value=enabled?1:0; master.connect(ctx.destination); wind();
    }
    if(ctx.state==="suspended") ctx.resume();
    return true;
  }
  function wind(){
    const n=2*ctx.sampleRate, buf=ctx.createBuffer(1,n,ctx.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<n;i++) d[i]=Math.random()*2-1;
    const s=ctx.createBufferSource(); s.buffer=buf; s.loop=true;
    const bp=ctx.createBiquadFilter(); bp.type="bandpass"; bp.frequency.value=480; bp.Q.value=.6;
    const g=ctx.createGain(); g.gain.value=.014;
    const l1=ctx.createOscillator(); l1.frequency.value=.08; const g1=ctx.createGain(); g1.gain.value=220;
    l1.connect(g1); g1.connect(bp.frequency);
    const l2=ctx.createOscillator(); l2.frequency.value=.05; const g2=ctx.createGain(); g2.gain.value=.007;
    l2.connect(g2); g2.connect(g.gain);
    s.connect(bp); bp.connect(g); g.connect(master); s.start(); l1.start(); l2.start();
  }
  function env(vol,t,dur){ const g=ctx.createGain(); g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0001,t+dur); g.connect(master); return g; }
  function bell(f,when,dur,vol){
    if(!enabled||!ensure()) return;
    const t=ctx.currentTime+(when||0); dur=dur||1.2; vol=vol||.14;
    const o=ctx.createOscillator(); o.type="sine"; o.frequency.value=f;
    const o2=ctx.createOscillator(); o2.type="sine"; o2.frequency.value=f*2.76;
    o.connect(env(vol,t,dur)); o2.connect(env(vol*.22,t,dur*.5));
    o.start(t); o2.start(t); o.stop(t+dur+.05); o2.stop(t+dur+.05);
  }
  function noise(dur,f0,f1,vol){
    if(!enabled||!ensure()) return;
    const t=ctx.currentTime, n=Math.floor(ctx.sampleRate*dur);
    const buf=ctx.createBuffer(1,n,ctx.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<n;i++) d[i]=Math.random()*2-1;
    const s=ctx.createBufferSource(); s.buffer=buf;
    const bp=ctx.createBiquadFilter(); bp.type="bandpass"; bp.Q.value=1.1;
    bp.frequency.setValueAtTime(f0,t); bp.frequency.exponentialRampToValueAtTime(f1,t+dur);
    s.connect(bp); bp.connect(env(vol,t,dur)); s.start(t); s.stop(t+dur);
  }
  return {
    get enabled(){ return enabled; },
    unlock(){ unlocked=true; if(enabled) ensure(); },
    setEnabled(v){
      enabled=v; try{ localStorage.setItem(SOUND_KEY,v?"1":"0"); }catch(e){}
      if(v){ unlocked=true; if(ensure()) master.gain.linearRampToValueAtTime(1,ctx.currentTime+.2); }
      else if(ctx){ master.gain.linearRampToValueAtTime(0,ctx.currentTime+.15); }
    },
    tick(){ bell(880,0,.1,.035); },
    select(){ bell(659.25,0,.22,.05); },
    page(){ noise(.28,500,1500,.045); },
    hint(){ bell(1318.5,0,.8,.07); bell(1760,.12,.8,.05); },
    land(){ bell(1046.5,0,1.1,.1); bell(1568,.07,.9,.06); },
    wrong(){
      if(!enabled||!ensure()) return;
      const t=ctx.currentTime;
      [146.8,138.6].forEach(f=>{ const o=ctx.createOscillator(); o.type="triangle"; o.frequency.value=f; o.connect(env(.09,t,.35)); o.start(t); o.stop(t+.4); });
    },
    win(){ [523.25,659.25,783.99,1046.5].forEach((f,k)=>bell(f,k*.1,1.5,.13)); },
    final(){ [261.63,329.63,392,523.25,659.25,783.99,1046.5,1318.5].forEach((f,k)=>bell(f,.12*k,2,.11)); }
  };
})();

const ICON_ON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
const ICON_OFF='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><line x1="16" y1="9" x2="22" y2="15"/><line x1="22" y1="9" x2="16" y2="15"/></svg>';
const soundBtn=document.getElementById("soundToggle");
function paintSound(){
  soundBtn.setAttribute("aria-pressed",AudioFX.enabled?"true":"false");
  soundBtn.title=AudioFX.enabled?"Звук включён — нажать, чтобы выключить":"Звук выключен — нажать, чтобы включить";
  soundBtn.innerHTML=AudioFX.enabled?ICON_ON:ICON_OFF;
}
soundBtn.addEventListener("click",()=>{ AudioFX.setEnabled(!AudioFX.enabled); paintSound(); if(AudioFX.enabled) AudioFX.select(); });
document.getElementById("restartBtn").addEventListener("click",()=>{ AudioFX.tick(); confirmReplay(); });
paintSound();
window.addEventListener("pointerdown",()=>AudioFX.unlock(),{once:true});
window.addEventListener("keydown",()=>AudioFX.unlock(),{once:true});

/* ---------- снег ---------- */
const Snow = (() => {
  const cv=document.getElementById("snow"), cx=cv.getContext("2d");
  let W=0,H0=0,flakes=[],sparks=[],raf=null,running=false,last=0;
  function flake(any){ return {x:Math.random()*W,y:any?Math.random()*H0:-8,r:.8+Math.random()*2.3,s:.25+Math.random()*.7,ph:Math.random()*6.283,amp:.3+Math.random()*.8,o:.3+Math.random()*.5}; }
  function resize(){
    const dpr=Math.min(window.devicePixelRatio||1,2);
    W=innerWidth;H0=innerHeight;
    cv.width=Math.round(W*dpr); cv.height=Math.round(H0*dpr);
    cv.style.width=W+"px"; cv.style.height=H0+"px";
    cx.setTransform(dpr,0,0,dpr,0,0);
    const n=Math.round(Math.max(40,Math.min(120,W*H0/16000)));
    flakes=Array.from({length:n},()=>flake(true));
    if(RM){ cx.clearRect(0,0,W,H0); cx.fillStyle="#ebf4f8";
      flakes.forEach(f=>{cx.globalAlpha=f.o;cx.beginPath();cx.arc(f.x,f.y,f.r,0,6.283);cx.fill();}); cx.globalAlpha=1; }
  }
  function step(t){
    if(!running) return;
    const k=Math.min(2.5,Math.max(.4,(t-last)/16.7||1)); last=t;
    cx.clearRect(0,0,W,H0); cx.fillStyle="#ebf4f8";
    for(const f of flakes){
      f.y+=f.s*k; f.x+=(Math.sin(t/1600+f.ph)*f.amp*.4+.12)*k;
      if(f.y>H0+8){f.y=-8;f.x=Math.random()*W;}
      if(f.x>W+8)f.x=-8; if(f.x<-8)f.x=W+8;
      cx.globalAlpha=f.o; cx.beginPath(); cx.arc(f.x,f.y,f.r,0,6.283); cx.fill();
    }
    cx.globalAlpha=1;
    if(sparks.length){
      sparks=sparks.filter(p=>p.life>0);
      for(const p of sparks){ p.x+=p.vx*k;p.y+=p.vy*k;p.vy+=.06*k;p.life-=k;
        cx.globalAlpha=Math.max(0,p.life/p.max); cx.fillStyle=p.c;
        cx.beginPath(); cx.arc(p.x,p.y,p.r,0,6.283); cx.fill(); }
      cx.globalAlpha=1;
    }
    raf=requestAnimationFrame(step);
  }
  function start(){ if(RM||running||document.hidden) return; running=true; last=performance.now(); raf=requestAnimationFrame(step); }
  function stop(){ running=false; if(raf) cancelAnimationFrame(raf); raf=null; }
  addEventListener("resize",resize);
  document.addEventListener("visibilitychange",()=>{document.hidden?stop():start();});
  resize(); start();
  return {
    burst(color,delay,x,y){
      if(RM) return;
      setTimeout(()=>{
        const px=x==null?W/2:x, py=y==null?H0*.3:y;
        for(let i=0;i<30;i++){ const a=Math.random()*6.283,v=2+Math.random()*4.5;
          sparks.push({x:px,y:py,vx:Math.cos(a)*v,vy:Math.sin(a)*v-2.2,r:1.4+Math.random()*2.4,life:55+Math.random()*35,max:90,c:Math.random()<.5?color:"#f4dfa0"}); }
        start();
      },delay||0);
    }
  };
})();

/* ---------- рисованные сцены (запасной фон) ---------- */
function stars(seed,n){ const r=rng(seed); let o="";
  for(let k=0;k<n;k++) o+=`<circle class="tw" style="animation-delay:${(r()*4).toFixed(1)}s" cx="${(r()*800).toFixed(0)}" cy="${(r()*300).toFixed(0)}" r="${(0.8+r()*1.4).toFixed(1)}" fill="#f7f1df"/>`;
  return o; }
function treeline(baseY,minH,maxH,color,seed,step){
  step=step||54; const r=rng(seed); let d=`M0 500 L0 ${baseY}`;
  for(let x=0;x<800;x+=step){ const h=minH+r()*(maxH-minH); d+=` L${(x+step/2).toFixed(0)} ${(baseY-h).toFixed(0)} L${x+step} ${baseY}`; }
  return `<path d="${d} L800 500 Z" fill="${color}"/>`;
}
function ground(p){ return `<path d="M0 415 Q200 392 420 412 T800 402 L800 500 L0 500 Z" fill="url(#${p}snow)"/><path d="M0 452 Q260 430 520 452 T800 444 L800 500 L0 500 Z" fill="#eef5f8" opacity=".92"/>`; }
function moon(x,y,r,p){ return `<circle cx="${x}" cy="${y}" r="${r*2.4}" fill="url(#${p}halo)"/><circle cx="${x}" cy="${y}" r="${r}" fill="#f6ecd4"/><circle cx="${x-r*.3}" cy="${y-r*.2}" r="${r*.18}" fill="#e4d6b4" opacity=".7"/>`; }
function litWindow(p,x,y,w,h){ return `<circle cx="${x+w/2}" cy="${y+h/2}" r="${Math.max(w,h)*1.5}" fill="url(#${p}gold)" opacity=".5"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#ffd98a"/>`; }
function sceneSVG(p,label,sky1,sky2,inner,extraDefs){
  return `<svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(label)}"><defs><linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient><linearGradient id="${p}snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfeaf0"/><stop offset="1" stop-color="#a9c2cd"/></linearGradient><radialGradient id="${p}halo"><stop offset="0" stop-color="#f6ecd4" stop-opacity=".55"/><stop offset="1" stop-color="#f6ecd4" stop-opacity="0"/></radialGradient><radialGradient id="${p}gold"><stop offset="0" stop-color="#ffdf9e" stop-opacity=".85"/><stop offset="1" stop-color="#ffdf9e" stop-opacity="0"/></radialGradient><radialGradient id="${p}ice"><stop offset="0" stop-color="#9fd8ec" stop-opacity=".6"/><stop offset="1" stop-color="#9fd8ec" stop-opacity="0"/></radialGradient><radialGradient id="${p}coin"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#d6ad5b"/></radialGradient>${extraDefs||""}</defs><rect width="800" height="500" fill="url(#${p}sky)"/>${inner}</svg>`;
}
const SCENES = {
  kingdom(){ const p="k_"; return sceneSVG(p,"Сказочное царство","#274b5e","#0e2230",
    stars(7,26)+moon(130,95,40,p)+
    `<path class="aurora" d="M-50 120 Q200 40 420 110 T850 70 L850 150 Q600 190 380 150 T-50 190 Z" fill="url(#${p}aur)" opacity=".3"/>`+
    treeline(392,40,95,"#122834",7)+treeline(408,25,60,"#0d1f2a",13,70)+ground(p)+
    `<rect x="470" y="258" width="150" height="160" fill="#152e3a"/><rect x="452" y="212" width="38" height="206" fill="#1a3644"/><polygon points="446,212 496,212 471,168" fill="#22434f"/><rect x="600" y="196" width="40" height="222" fill="#1a3644"/><polygon points="594,196 646,196 620,148" fill="#22434f"/><rect x="523" y="150" width="46" height="268" fill="#1e3c4a"/><polygon points="516,150 576,150 546,92" fill="#264a58"/><rect x="544" y="70" width="4" height="26" fill="#e6c77a"/><polygon points="548,70 570,78 548,86" fill="#b8433c"/>`+
    litWindow(p,466,240,10,16)+litWindow(p,612,224,10,16)+litWindow(p,538,180,12,18)+litWindow(p,538,232,12,18)+litWindow(p,496,290,12,18)+litWindow(p,566,290,12,18)+
    `<path d="M520 418 L520 372 Q545 352 570 372 L570 418 Z" fill="#0d1f28"/>`,
    `<linearGradient id="${p}aur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fe0b0"/><stop offset="1" stop-color="#59c2e0"/></linearGradient>`); },
  prophecy(){ const p="pr_"; return sceneSVG(p,"Книга пророчеств","#3a2f26","#191310",
    `<rect y="368" width="800" height="132" fill="#4a382a"/><rect y="360" width="800" height="12" rx="4" fill="#5a4632"/><ellipse cx="400" cy="250" rx="160" ry="75" fill="url(#${p}gold)" opacity=".5"/><path d="M245 362 Q320 332 398 356 L398 252 Q320 228 245 254 Z" fill="#f6ecd4" stroke="#d9c9a4" stroke-width="2"/><path d="M555 362 Q480 332 402 356 L402 252 Q480 228 555 254 Z" fill="#efe3c4" stroke="#d9c9a4" stroke-width="2"/><path d="M400 356 L400 252" stroke="#c9b98f" stroke-width="3"/><text x="320" y="300" text-anchor="middle" font-size="24" fill="#b98a2e" class="tw">✦ ❄ ✦</text><text x="480" y="300" text-anchor="middle" font-size="24" fill="#b98a2e" class="tw" style="animation-delay:1.2s">❄ ✦ ❄</text><rect x="600" y="300" width="24" height="62" rx="4" fill="#e8dcc0"/><circle cx="612" cy="282" r="36" fill="url(#${p}gold)" opacity=".6"/><path class="flicker" d="M612 296 Q604 282 612 268 Q620 282 612 296 Z" fill="#ffce7a"/><rect width="800" height="500" fill="url(#${p}vig)"/>`,
    `<radialGradient id="${p}vig" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>`); },
  baba(){ const p="ba_"; return sceneSVG(p,"Избушка Бабы-яги — полка","#3b2f24","#181109",
    `<path d="M0 60 H800 M0 130 H800 M0 200 H800 M0 340 H800" stroke="#00000022" stroke-width="2"/>
     <rect x="60" y="70" width="150" height="120" rx="6" fill="#16303c" stroke="#5a4632" stroke-width="8"/>
     <circle cx="135" cy="118" r="30" fill="url(#${p}halo)"/><circle cx="135" cy="118" r="13" fill="#f6ecd4"/>
     <circle class="tw" cx="95" cy="150" r="2" fill="#dff2f8"/><circle class="tw" style="animation-delay:.9s" cx="172" cy="98" r="2" fill="#dff2f8"/>
     <path d="M135 70 V190 M60 130 H210" stroke="#5a4632" stroke-width="6"/>
     <ellipse cx="430" cy="240" rx="320" ry="160" fill="url(#${p}gold)" opacity=".35"/>
     <path d="M700 56 q-8 42 -30 62 M732 52 q-4 48 -26 70" stroke="#7a6a3a" stroke-width="3" fill="none"/>
     <circle cx="676" cy="120" r="6" fill="#8fd8a8" opacity=".8"/><circle cx="708" cy="124" r="5" fill="#c98a4a" opacity=".8"/>
     <rect x="90" y="270" width="620" height="14" rx="4" fill="#6b543c"/>
     <path d="M120 284 l16 24 M680 284 l-16 24" stroke="#5a4632" stroke-width="8" stroke-linecap="round"/>
     <rect x="147" y="150" width="6" height="84" fill="#a8845c"/>
     <path d="M128 234 L172 234 L165 270 L135 270 Z" fill="#d9a441" stroke="#b98a2e" stroke-width="2"/>
     <path d="M138 240 L136 266 M150 240 L150 268 M162 240 L164 266" stroke="#b98a2e" stroke-width="2"/>
     <path d="M238 232 L282 232 L275 270 L245 270 Z" fill="#8a6a4a" stroke="#e6c77a" stroke-width="2"/>
     <ellipse cx="260" cy="232" rx="22" ry="6" fill="#a8845c" stroke="#e6c77a" stroke-width="2"/>
     <rect x="266" y="196" width="8" height="40" rx="4" transform="rotate(18 270 216)" fill="#a8845c" stroke="#e6c77a" stroke-width="1.5"/>
     <path d="M320 240 Q320 268 350 268 Q380 268 380 240 Z" fill="#3f4a52" stroke="#8fa0aa" stroke-width="2"/>
     <ellipse cx="350" cy="240" rx="30" ry="7" fill="#55636d" stroke="#8fa0aa" stroke-width="2"/>
     <ellipse cx="350" cy="240" rx="20" ry="4" fill="#8fd8a8" opacity=".7"/>
     <path d="M332 268 l-5 8 M368 268 l5 8" stroke="#3f4a52" stroke-width="4" stroke-linecap="round"/>
     <ellipse cx="445" cy="268" rx="26" ry="4" fill="#00000026"/>
     <path d="M430 250 q6 8 0 16 M460 248 q-5 9 0 18" stroke="#c9b98f33" stroke-width="2" fill="none"/>
     <path d="M520 216 Q510 240 520 268 L560 268 Q570 240 560 216 Z" fill="#d6ad5b" stroke="#b98a2e" stroke-width="2"/>
     <rect x="532" y="200" width="16" height="16" rx="3" fill="#e6c77a"/><rect x="536" y="192" width="8" height="10" rx="2" fill="#b98a2e"/>
     <rect x="526" y="268" width="28" height="6" rx="2" fill="#b98a2e"/>
     <path d="M520 224 Q506 228 510 244 M560 224 Q574 228 570 244" stroke="#b98a2e" stroke-width="3" fill="none"/>
     <rect x="556" y="250" width="10" height="6" rx="2" fill="#b98a2e"/><path d="M566 252 q8 2 6 12" stroke="#b98a2e" stroke-width="3" fill="none"/>
     <circle cx="640" cy="252" r="18" fill="#c0453e" stroke="#e0654f" stroke-width="2"/>
     <path d="M624 246 Q640 236 656 248 M624 258 Q640 248 656 260 M628 266 Q640 260 652 268" stroke="#f2c9b8" stroke-width="2" fill="none"/>
     <path d="M656 262 q10 4 12 14" stroke="#e0654f" stroke-width="2.5" fill="none"/>
     <rect x="712" y="238" width="16" height="32" rx="3" fill="#e8dcc0"/><rect x="708" y="268" width="24" height="6" rx="2" fill="#b98a2e"/>
     <circle cx="720" cy="226" r="24" fill="url(#${p}gold)" opacity=".6"/><path class="flicker" d="M720 236 Q714 226 720 216 Q726 226 720 236 Z" fill="#ffce7a"/>
     <rect y="430" width="800" height="70" fill="#3a2c20"/>
     <path d="M0 452 H800 M0 476 H800 M120 430 V500 M320 430 V500 M540 430 V500 M700 430 V500" stroke="#2e2216" stroke-width="3"/>
     <rect width="800" height="500" fill="url(#${p}vig)"/>`,
    `<radialGradient id="${p}vig" cx=".5" cy=".42" r=".78"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>`); },
  koschei(){ const p="ko_"; return sceneSVG(p,"Сокровищница Кощея","#2a2438","#131022",
    `<rect y="400" width="800" height="100" fill="#1c1830"/><ellipse cx="400" cy="330" rx="230" ry="125" fill="url(#${p}gold)" opacity=".4"/><path d="M295 302 Q400 238 505 302 L505 316 L295 316 Z" fill="#7d5836" stroke="#3a2c20" stroke-width="3"/><path d="M295 302 Q400 238 505 302" stroke="#e6c77a" stroke-width="6" fill="none"/><rect x="295" y="316" width="210" height="96" rx="8" fill="#6b4a2f" stroke="#3a2c20" stroke-width="3"/><rect x="332" y="316" width="14" height="96" fill="#e6c77a" opacity=".9"/><rect x="454" y="316" width="14" height="96" fill="#e6c77a" opacity=".9"/><circle cx="400" cy="330" r="14" fill="#e6c77a"/><circle cx="270" cy="414" r="9" fill="url(#${p}coin)"/><circle cx="252" cy="421" r="8" fill="url(#${p}coin)"/><circle cx="520" cy="416" r="9" fill="url(#${p}coin)"/><circle cx="540" cy="422" r="8" fill="url(#${p}coin)"/><path d="M540 392 L540 362 L556 376 L568 352 L580 376 L596 362 L596 392 Z" fill="#e6c77a" stroke="#b98a2e" stroke-width="2"/><rect x="120" y="250" width="18" height="46" rx="3" fill="#e8dcc0"/><circle cx="129" cy="234" r="30" fill="url(#${p}gold)" opacity=".55"/><path class="flicker" d="M129 246 Q122 234 129 222 Q136 234 129 246 Z" fill="#ffce7a"/>`); },
  morozko(){ const p="mo_"; let arms="";
    for(let a=0;a<360;a+=60) arms+=`<g transform="rotate(${a} 400 235)"><line x1="400" y1="235" x2="400" y2="140"/><line x1="400" y1="180" x2="378" y2="160"/><line x1="400" y1="180" x2="422" y2="160"/></g>`;
    return sceneSVG(p,"Морозный лес","#1d3a5e","#0c1d31",
      stars(41,30)+moon(680,80,28,p)+treeline(390,40,90,"#2c4a66",41)+treeline(412,25,60,"#7fa8c4b3",47,66)+ground(p)+
      `<circle cx="400" cy="235" r="150" fill="url(#${p}ice)" opacity=".55"/><g class="spin-slow" stroke="#bfe8f5" stroke-width="5" stroke-linecap="round">${arms}</g><circle cx="400" cy="235" r="10" fill="#e8f6ff"/>`); },
  vasilisa(){ const p="vs_"; return sceneSVG(p,"Терем Василисы","#2b4a58","#11242c",
    stars(51,20)+moon(120,85,32,p)+treeline(398,30,75,"#122834",51)+ground(p)+
    `<rect x="492" y="250" width="140" height="168" fill="#6b4f3a"/><polygon points="478,244 646,244 562,178" fill="#3a2c20"/><path d="M478 244 L562 178 L646 244" stroke="#eef5f8" stroke-width="6" fill="none" opacity=".85"/><rect x="536" y="178" width="52" height="46" fill="#5a4632"/><polygon points="528,178 596,178 562,132" fill="#46362a"/><rect x="559" y="112" width="6" height="24" fill="#e6c77a"/>`+
    litWindow(p,514,282,26,36)+litWindow(p,584,282,26,36)+litWindow(p,548,344,28,44)); },
  ivan(){ const p="iv_"; let m="";
    for(let x=0;x<800;x+=60) m+=`<rect x="${x}" y="314" width="28" height="18" fill="#142c38"/>`;
    return sceneSVG(p,"Царский сад","#24424e","#0f1e26",
      stars(61,20)+moon(690,80,30,p)+`<rect y="330" width="800" height="90" fill="#142c38"/>${m}`+ground(p)+
      `<path d="M298 424 Q292 350 306 306 M306 306 Q300 280 284 262 M306 306 Q318 282 336 268" stroke="#4a3826" stroke-width="16" fill="none" stroke-linecap="round"/><circle cx="296" cy="252" r="66" fill="#1e4d40"/><circle cx="244" cy="284" r="46" fill="#235749"/><circle cx="352" cy="280" r="50" fill="#1e4d40"/><circle cx="268" cy="262" r="10" fill="url(#${p}coin)"/><circle cx="322" cy="240" r="10" fill="url(#${p}coin)"/><ellipse cx="600" cy="404" rx="74" ry="18" fill="#8fb9c9"/><rect x="592" y="330" width="16" height="66" fill="#9fb6c2"/><path class="water" d="M600 326 Q570 300 566 336 M600 326 Q630 300 634 336" stroke="#dff2f8" stroke-width="4" fill="none"/>`); },
  queen(){ const p="qu_"; return sceneSVG(p,"Ледяной дворец","#1e2a52","#0d1430",
    stars(71,34)+`<path class="aurora" d="M-50 90 Q240 20 480 80 T850 40 L850 120 Q560 160 320 120 T-50 160 Z" fill="url(#${p}aur)" opacity=".3"/>`+
    treeline(408,20,50,"#16204a",71,64)+ground(p)+
    `<polygon points="248,420 248,272 292,186 336,272 336,420" fill="url(#${p}ice2)" opacity=".85"/><polygon points="464,420 464,272 508,186 552,272 552,420" fill="url(#${p}ice2)" opacity=".85"/><polygon points="330,420 330,225 400,118 470,225 470,420" fill="url(#${p}ice1)" opacity=".92"/><polygon points="392,118 400,52 408,118" fill="#cfe8f8"/>`,
    `<linearGradient id="${p}aur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8f7fd8"/><stop offset="1" stop-color="#59c2e0"/></linearGradient><linearGradient id="${p}ice1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3f5"/><stop offset="1" stop-color="#5b7fd4"/></linearGradient><linearGradient id="${p}ice2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9d4ee"/><stop offset="1" stop-color="#7f6fc4"/></linearGradient>`); },
  press(){ const p="ps_"; let sheets="";
    [[566,100,-6],[652,112,4],[738,96,-3]].forEach((s,i)=>{
      const rot=`rotate(${s[2]} ${s[0]+28} ${s[1]+37})`;
      sheets+=`<g class="float" style="animation-delay:${(i*.7).toFixed(1)}s"><rect x="${s[0]}" y="${s[1]}" width="56" height="74" rx="2" fill="#f6ecd4" transform="${rot}"/><path d="M${s[0]+10} ${s[1]+16} H${s[0]+46} M${s[0]+10} ${s[1]+26} H${s[0]+40} M${s[0]+10} ${s[1]+36} H${s[0]+46}" stroke="#c9b98f" stroke-width="3" transform="${rot}"/></g>`;
    });
    return sceneSVG(p,"Типография Морозко","#3b3128","#1a1410",
      `<rect y="372" width="800" height="128" fill="#4a382a"/><rect x="60" y="70" width="150" height="120" rx="8" fill="#16303c" stroke="#5a4632" stroke-width="8"/><circle cx="135" cy="118" r="30" fill="url(#${p}halo)"/><circle cx="135" cy="118" r="14" fill="#f6ecd4"/><path d="M135 70 V190 M60 130 H210" stroke="#5a4632" stroke-width="6"/><path d="M540 88 Q660 122 796 84" stroke="#8a6a4a" stroke-width="3" fill="none"/>${sheets}<ellipse cx="410" cy="270" rx="200" ry="110" fill="url(#${p}gold)" opacity=".35"/><rect x="300" y="150" width="26" height="230" fill="#5a4632"/><rect x="494" y="150" width="26" height="230" fill="#5a4632"/><rect x="290" y="130" width="240" height="24" rx="6" fill="#6b543c"/><rect x="396" y="154" width="28" height="72" fill="#8a6a4a"/><circle cx="410" cy="146" r="30" fill="none" stroke="#b98a2e" stroke-width="7"/><path d="M380 146 H440 M410 116 V176" stroke="#b98a2e" stroke-width="6"/><rect x="336" y="226" width="148" height="22" rx="4" fill="#6b543c"/><rect x="344" y="272" width="132" height="30" rx="2" fill="#f6ecd4"/><rect x="326" y="302" width="168" height="18" rx="4" fill="#6b543c"/><rect x="150" y="316" width="30" height="48" rx="4" fill="#e8dcc0"/><circle cx="165" cy="300" r="34" fill="url(#${p}gold)" opacity=".6"/><path class="flicker" d="M165 312 Q157 298 165 284 Q173 298 165 312 Z" fill="#ffce7a"/><rect width="800" height="500" fill="url(#${p}vig)"/>`,
      `<radialGradient id="${p}vig" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>`); },
  final(){ const p="fi_"; const P=[[356,182],[446,190],[330,272],[472,276],[302,362],[500,362]];
    let defs="",orbsSvg="";
    P.forEach((pt,i)=>{
      const got=state.balls.includes(i), c=D.characters[i];
      if(got){ defs+=`<radialGradient id="${p}b${i}" cx="32%" cy="28%" r="80%"><stop offset="0" stop-color="${mix(c.hue,"#ffffff",.75)}"/><stop offset="55%" stop-color="${c.hue}"/><stop offset="100%" stop-color="${mix(c.hue,"#000000",.45)}"/></radialGradient>`;
        orbsSvg+=`<g class="tree-orb" style="--d:${(.2+i*.15).toFixed(2)}s"><circle cx="${pt[0]}" cy="${pt[1]}" r="15" fill="url(#${p}b${i})"/></g>`; }
      else orbsSvg+=`<circle cx="${pt[0]}" cy="${pt[1]}" r="15" fill="#ffffff10" stroke="#ffffff35" stroke-dasharray="3 3"/>`;
    });
    return sceneSVG(p,"Волшебная ёлка","#22434f","#0d2029",
      stars(81,24)+moon(120,80,28,p)+treeline(400,30,70,"#122834",81)+ground(p)+
      `<rect x="384" y="392" width="32" height="42" fill="#5a4632"/><polygon points="400,214 268,394 532,394" fill="url(#${p}fir)"/><polygon points="400,148 298,292 502,292" fill="url(#${p}fir)"/><polygon points="400,86 328,202 472,202" fill="url(#${p}fir)"/><path class="lights" d="M340 190 Q400 214 462 186 M312 276 Q400 306 490 272 M286 366 Q400 398 516 362" stroke="#e6c77a" stroke-width="3" stroke-dasharray="2 10" fill="none"/><circle cx="400" cy="80" r="30" fill="url(#${p}gold)" opacity=".8"/><polygon class="star-glow" points="400,58 406,74 424,74 410,84 415,102 400,91 385,102 390,84 376,74 394,74" fill="#ffe9a8"/>${orbsSvg}`,
      `<linearGradient id="${p}fir" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e6b52"/><stop offset="1" stop-color="#1c4636"/></linearGradient>${defs}`); }
};

/* ---------- Василий, печать сударыни и шары ---------- */
const VASILIY_SVG = `<svg viewBox="0 0 260 300" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Василий"><defs><linearGradient id="vscap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8574a"/><stop offset="1" stop-color="#a83c36"/></linearGradient></defs><ellipse cx="130" cy="280" rx="64" ry="10" fill="#000" opacity=".3"/><g class="bob"><path d="M92 150 Q86 250 98 272 L162 272 Q174 250 168 150 Z" fill="#f2e6cf"/><path d="M40 158 Q130 30 220 158 Q130 192 40 158 Z" fill="url(#vscap)"/><ellipse cx="85" cy="112" rx="17" ry="11" fill="#f7f1df" opacity=".95"/><ellipse cx="142" cy="82" rx="20" ry="13" fill="#f7f1df" opacity=".95"/><ellipse cx="186" cy="130" rx="13" ry="9" fill="#f7f1df" opacity=".9"/><ellipse cx="113" cy="150" rx="10" ry="7" fill="#f7f1df" opacity=".9"/><ellipse cx="60" cy="142" rx="9" ry="6" fill="#f7f1df" opacity=".85"/><path d="M40 158 Q130 192 220 158 Q130 178 40 158 Z" fill="#eef5f8" opacity=".8"/><circle cx="112" cy="196" r="6" fill="#3a2f28"/><circle cx="148" cy="196" r="6" fill="#3a2f28"/><circle cx="114" cy="194" r="1.8" fill="#fff"/><circle cx="150" cy="194" r="1.8" fill="#fff"/><path d="M112 216 Q130 231 148 216" stroke="#3a2f28" stroke-width="3.6" fill="none" stroke-linecap="round"/><circle cx="98" cy="210" r="6.5" fill="#e8a08e" opacity=".55"/><circle cx="162" cy="210" r="6.5" fill="#e8a08e" opacity=".55"/><path d="M90 236 Q130 250 170 236 L170 252 Q130 266 90 252 Z" fill="#e6c77a"/><rect x="144" y="248" width="16" height="30" rx="6" fill="#d9b866"/></g></svg>`;
const WISE_SVG = `<svg viewBox="0 0 120 120" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Великая мудрая сударыня"><defs><radialGradient id="wsg" cx="34%" cy="28%" r="80%"><stop offset="0" stop-color="#fff3cf"/><stop offset="55%" stop-color="#e6c77a"/><stop offset="100%" stop-color="#9a6f24"/></radialGradient></defs><circle cx="60" cy="62" r="50" fill="url(#wsg)" stroke="#fff3cf" stroke-width="2"/><path d="M32 78 L32 48 L46 62 L60 40 L74 62 L88 48 L88 78 Z" fill="#7a4a1e" opacity=".85"/><rect x="32" y="78" width="56" height="7" rx="3" fill="#7a4a1e" opacity=".85"/><circle cx="46" cy="44" r="4" fill="#b8433c"/><circle cx="74" cy="44" r="4" fill="#59c2e0"/><circle cx="60" cy="34" r="4.5" fill="#8fd8a8"/></svg>`;

function ballSVG(i){
  const c=D.characters[i], id="bg"+i;
  return `<svg viewBox="0 0 100 120" role="img" aria-label="${esc(c.ball)}"><defs><radialGradient id="${id}" cx="32%" cy="28%" r="80%"><stop offset="0" stop-color="${mix(c.hue,"#ffffff",.8)}"/><stop offset="45%" stop-color="${c.hue}"/><stop offset="100%" stop-color="${mix(c.hue,"#000000",.5)}"/></radialGradient></defs><circle cx="50" cy="10" r="6" fill="none" stroke="#e6c77a" stroke-width="3"/><rect x="41" y="14" width="18" height="12" rx="3" fill="#e6c77a"/><circle cx="50" cy="70" r="46" fill="url(#${id})"/><ellipse cx="34" cy="50" rx="13" ry="8" fill="#fff" opacity=".45"/><path d="M14 78 Q50 96 86 78" stroke="#fff" opacity=".25" stroke-width="3" fill="none"/><text x="50" y="82" text-anchor="middle" font-size="34">${c.glyph}</text></svg>`;
}
function ballInner(i){ return ballSVG(i)+`<img src="${src("ball_"+(i+1)+".png")}" alt="${esc(D.characters[i].ball)}" ${IMG_ATTR}>`; }
function companionHTML(){
  return `<div class="companion" id="companion">${VASILIY_SVG}<img src="${src(COMPANION)}" alt="Василий, проводник" ${IMG_ATTR}></div>`;
}
function renderGarland(){
  const key=state.balls.join(",")+"|"+(pendingBall==null?"-":pendingBall);
  if(key===garlandKey) return;
  garlandKey=key;
  const dy=[0,5,8,8,5,0];
  garland.innerHTML =
    `<svg class="wire" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4 Q150 23 300 4" fill="none" stroke="#e6c77a" stroke-width="1.6" opacity=".5"/></svg>`+
    D.characters.map((c,i)=>{
      const got = state.balls.includes(i) && pendingBall!==i;
      return `<div class="hook${got?" got":""}" data-ball="${i}" style="--c:${c.hue};--dy:${dy[i]}px" title="${got?esc(c.ball):"Шарик ещё не получен"}"><span class="hook-line"></span><span class="hook-ball">${got?ballInner(i):""}</span></div>`;
    }).join("");
  syncImgs(garland);
}

/* ---------- подсказка: маленький Василий с облачком ---------- */
function guideSlot(){
  let slot=document.getElementById("guideSlot");
  if(!slot){
    const inner=app.querySelector(".sheet-inner");
    if(!inner) return null;
    inner.insertAdjacentHTML("afterbegin",'<div id="guideSlot"></div>');
    slot=document.getElementById("guideSlot");
  }
  return slot;
}
function paintHintButtons(){
  const vb=app.querySelector('[data-action="hint"]');
  const wb=app.querySelector('[data-action="wise"]');
  if(vb){
    const on=hintOwner==="vasiliy";
    vb.textContent=on?H.vasiliyHide:H.vasiliyAsk;
    vb.setAttribute("aria-expanded",on?"true":"false");
    vb.classList.toggle("active",on);
  }
  if(wb){
    const on=hintOwner==="wise";
    wb.setAttribute("aria-expanded",on?"true":"false");
    wb.classList.toggle("active",on);
  }
}
function closeHint(){
  hintOwner=null;
  const slot=document.getElementById("guideSlot");
  if(slot) slot.innerHTML="";
  paintHintButtons();
}
function openHint(kind,i){
  const c=D.characters[i];
  if(!c){ toast("Подсказка сейчас недоступна."); return; }
  const text = kind==="wise" ? lady(D.wiseLady.text) : lady(c.hint || "Подсказки к этому испытанию пока нет — но ты справишься.");
  const who  = kind==="wise" ? H.wiseWho : H.vasiliyWho;
  const slot = guideSlot();
  if(!slot){ toast(text); return; }
  hintOwner=kind; hintTrial=i;
  const figure = kind==="wise"
    ? `<div class="guide-figure seal">${WISE_SVG}</div>`
    : `<div class="guide-figure">${VASILIY_SVG}<img src="${src(COMPANION)}" alt="Василий" ${IMG_ATTR}></div>`;
  slot.innerHTML =
    `<div class="guide-call" id="guideCall">${figure}`+
    `<div class="guide-bubble" role="status"><b>${esc(who)}</b><p>${esc(text)}</p>`+
    `<button class="guide-close" type="button" data-action="hint-close" title="${esc(H.close)}" aria-label="${esc(H.close)}">✕</button>`+
    `</div></div>`;
  syncImgs(slot);
  paintHintButtons();
  AudioFX.hint();
  window.scrollTo({top:0,behavior:RM?"auto":"smooth"});
}
function toggleVasiliyHint(i){
  if(hintOwner==="vasiliy" && hintTrial===i) closeHint();
  else openHint("vasiliy",i);
}
function askWiseLady(i){
  toast(lady(D.wiseLady.toast));
  openHint("wise",i);
}

/* ---------- фон-мир ---------- */
function setWorld(cfg){
  if(!cfg) return;
  const key=cfg.scene+"|"+(cfg.image||"");
  if(key===worldKey) return;
  worldKey=key;
  clearTimeout(worldTimer);
  Array.from(worldStack.children).forEach(el=>{ if(el!==currentLayer) el.remove(); });
  const old=currentLayer;
  const layer=document.createElement("div");
  layer.className="world-layer";
  layer.innerHTML=(SCENES[cfg.scene]?SCENES[cfg.scene]():"")+
    (cfg.image?`<img src="${src(cfg.image)}" alt="${esc(cfg.label)}" ${IMG_ATTR}>`:"");
  worldStack.appendChild(layer);
  currentLayer=layer;
  syncImgs(layer);
  requestAnimationFrame(()=>{ layer.classList.add("in"); if(old) old.classList.add("out"); });
  worldTimer=setTimeout(()=>{ if(old && old.parentNode) old.remove(); },720);
}

/* ---------- каркас экрана ---------- */
function setScreen(html,opts){
  opts=opts||{};
  clearTimeout(memoryTimer); clearInterval(memoryInterval); clearTimeout(flyTimer);
  memoryTimer=null; memoryInterval=null; flyTimer=null;
  document.querySelectorAll(".ball-ghost").forEach(g=>g.remove());
  pendingBall=null; renderGarland();
  morozkoPhase="ready"; hintOwner=null; hintTrial=0;
  setWorld(opts.world);
  app.innerHTML=`<div class="scene-space"></div><section class="sheet${opts.center?" center":""}"><div class="sheet-inner screen" tabindex="-1">${opts.companion?companionHTML():""}${html}</div></section>`;
  syncImgs(app);
  const inner=app.querySelector(".sheet-inner");
  if(inner) inner.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:RM?"auto":"smooth"});
  AudioFX.page();
}
function setFeedback(html,type){
  const f=document.getElementById("feedback");
  if(f) f.innerHTML=`<div class="feedback ${type||""}">${html}</div>`;
}
function wrong(msg){
  msg=String(msg);
  setFeedback(esc(msg.charAt(0).toUpperCase()+msg.slice(1))+"<br><b>Попробуй ещё раз.</b>","bad");
  AudioFX.wrong(); vib(60);
}
function shake(el){ if(!el) return; el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }

/* ---------- экраны ---------- */
function goIntro(){
  setScreen(`<div class="eyebrow">Сказочное царство приглашает</div><div><h1 class="title">${esc(D.title)}</h1><p class="subtitle">${esc(D.subtitle)}</p></div><button class="btn" data-action="start">Начать приключение</button><p class="footer-note">${esc(lady(D.introFooter))}</p>`,
    {world:D.worlds.intro,center:true});
}
function showGuide(){
  setScreen(`<div class="nameplate"><span class="np-name">Василий</span><span class="np-trial">Проводник и специалист по сомнительным поручениям</span></div><div class="speech from-guide">${esc(lady(D.guideText))}</div><div class="panel"><p class="body-copy" style="margin:0">${esc(lady(D.introText))}</p></div><button class="btn" data-action="prophecy">Узнать пророчество</button>`,
    {world:D.worlds.guide,companion:true});
}
function showProphecy(){
  setScreen(`<div class="panel"><div class="eyebrow">${esc(D.prophecy.eyebrow)}</div><h2>${esc(D.prophecy.title)}</h2><p class="body-copy">${esc(D.prophecy.text)}</p><p class="body-copy" style="margin-bottom:0">${esc(lady(D.prophecy.call))}</p></div><button class="btn" data-action="start-trial" data-i="0">Отправиться к Бабе-яге</button>`,
    {world:D.worlds.prophecy,center:true});
}
function showCompletedHome(){
  const J=D.journal;
  setScreen(`<div><div class="eyebrow">Пророчество исполнено</div><h1 class="title">Сказка исполнена!</h1><p class="subtitle">Шесть испытаний пройдены. Новогоднее чудо свершилось.</p></div><div class="panel"><div class="eyebrow">${esc(J.eyebrow)}</div><h2>${esc(J.title)}</h2><p class="body-copy">${esc(lady(J.desc))}</p>${J.ready?"":`<p class="small">${esc(J.pendingNote)}</p>`}<button class="btn" data-action="journal">${esc(J.ready?J.openLabel:J.pendingLabel)}</button></div><button class="btn secondary" data-action="replay-confirm">Пережить сказку ещё раз</button><p class="footer-note">Ты можешь возвращаться сюда, когда захочешь.</p>`,
    {world:D.worlds.final,center:true});
}
function openJournal(){
  if(!state.journalUnlocked){ toast("Сначала нужно исполнить пророчество."); return; }
  if(D.journal && D.journal.ready){ window.location.href=JOURNAL_PATH; return; }
  showJournalPending();
}
function showJournalPending(){
  const P=D.journal.pending;
  setScreen(`<div><div class="eyebrow">${esc(P.eyebrow)}</div><h1 class="title">${esc(P.title)}</h1><p class="subtitle">${esc(lady(P.text))}</p></div><div class="panel"><div class="eyebrow">Анонс номера</div><h2>${esc(P.announceTitle)}</h2><ul class="announce">${P.announce.map(a=>`<li><b>${esc(a.title)}</b>${esc(lady(a.text))}</li>`).join("")}</ul><div class="divider"></div><p class="small" style="margin:0">${esc(P.footer)}</p></div><button class="btn secondary" data-action="home">${esc(P.backLabel)}</button>`,
    {world:D.worlds.press,center:true});
}
function confirmReplay(){
  setScreen(`<div class="panel"><div class="eyebrow">Новое приключение</div><h2>Начать сказку сначала?</h2><p class="body-copy">Все собранные шары снимутся с гирлянды, а прохождение начнётся заново.</p><div class="stack"><button class="btn" data-action="replay">Да, начать заново</button><button class="btn secondary" data-action="replay-back">Вернуться</button></div></div>`,
    {world:D.worlds.final,center:true});
}
function replay(){ state=freshState(); save(); worldKey=null; garlandKey=""; renderGarland(); goIntro(); }

function startTrial(i){
  if(i>state.unlocked){ toast("Это испытание пока закрыто."); return; }
  if(i>=6){ finishQuest(); return; }
  selectedSymbols=[]; selectedChoice=null;
  extra=null; extraHome=0; selectedClues=[]; assignments={}; morozkoPhase="ready";
  if(i===3){
    const c=D.characters[3], initial=c.cards.map(x=>x.id).join("");
    do { order=shuffle(c.cards.map(x=>x.id)); }
    while(order.join("")===initial || order.slice(0,5).join("")===c.correctOrder.join(""));
  } else order=[];
  renderTrial(i);
}
function renderTrial(i){
  const c=D.characters[i];
  let game="";
  if(i===0) game=renderBaba(c);
  else if(i===1) game=renderKoschei(c);
  else if(i===2) game=renderMorozko();
  else if(i===3) game=renderVasilisa(c);
  else if(i===4) game=renderIvan(c);
  else game=renderQueen(c);
  setScreen(`<div id="guideSlot"></div><div class="nameplate"><span class="np-name">${esc(c.name)}</span><span class="np-trial">Испытание ${i+1} из 6 · ${esc(c.trial)}</span></div><div class="speech">${esc(lady(c.intro))}</div><div class="panel"><p class="question">${esc(lady(c.task))}</p>${game}<div id="feedback" aria-live="polite"></div><div class="divider"></div><div class="stack"><button class="btn secondary" data-action="hint" data-i="${i}" aria-expanded="false">${esc(H.vasiliyAsk)}</button><button class="btn ghost" data-action="wise" data-i="${i}" aria-expanded="false">${esc(H.wiseAsk)}</button></div></div><p class="footer-note">Сказочное царство · ${i+1} / 6</p>`,
    {world:{image:c.image,scene:c.scene,label:c.trial}});
  if(i===3) refreshSequence();
  preload(i<5?D.characters[i+1].image:D.worlds.final.image);
}

/* ---------- испытание 1: Баба-яга ----------
   Пиктограмм нет: предметы видны на большом фоне избушки.
   Ниже — только варианты ответа. */
function renderBaba(c){
  return `<p class="small">Полка стоит прямо в избушке позади. Приглядись, чего из рукоделия на ней не хватает.</p><div class="options" id="babaOptions">${c.options.map((o,idx)=>`<button class="choice" data-action="baba-answer" data-idx="${idx}">${esc(o)}</button>`).join("")}</div>`;
}
function answerBaba(idx){
  const c=D.characters[0];
  if(c.options[idx]===c.answer) win(0);
  else { wrong(c.wrong); shake(document.getElementById("babaOptions")); }
}

/* ---------- испытание 2 ---------- */
function renderKoschei(c){
  return `<div class="panel-in"><div class="small">Ключ к шифру</div><div class="cipher-key">${c.cipher.map(([s,l])=>`<div class="key-card"><b>${s}</b><span>${l}</span></div>`).join("")}</div></div><div class="cipher-row">${c.encoded.map((s,i)=>`<div class="cipher-cell"><span class="cipher-sym">${s}</span><span class="cipher-slot" id="ks${i}">·</span></div>`).join("")}</div><input id="koscheiAnswer" class="choice cipher-input" maxlength="12" autocomplete="off" placeholder="Введи разгаданное слово" aria-label="Разгаданное слово"><button class="btn" style="margin-top:10px" data-action="koschei-check">Проверить ответ</button>`;
}
function updateKosPreview(){
  const inp=document.getElementById("koscheiAnswer"); if(!inp) return;
  const v=inp.value.toUpperCase().split("Ё").join("Е");
  D.characters[1].encoded.forEach((_,i)=>{ const el=document.getElementById("ks"+i); if(el) el.textContent=v[i]||"·"; });
}
function answerKoschei(){
  const inp=document.getElementById("koscheiAnswer"); if(!inp) return;
  const v=inp.value.trim().toUpperCase().split("Ё").join("Е");
  if(v===D.characters[1].answer) win(1);
  else { wrong(D.characters[1].wrong); shake(inp); }
}

/* ---------- испытание 3 ---------- */
function renderMorozko(){
  return `<div id="morozkoGame"><p class="small">Узор из шести символов появится на 5 секунд. Запомни его — потом Морозко поменяет местами два символа.</p><div class="grid-six">${Array.from({length:6},()=>'<div class="symbol frosted">❄</div>').join("")}</div><button class="btn" style="margin-top:12px" data-action="morozko-begin">Показать узор</button></div>`;
}
function beginMemory(){
  const c=D.characters[2]; morozkoPhase="memorize"; selectedSymbols=[];
  const g=document.getElementById("morozkoGame"); if(!g) return;
  g.innerHTML=`<p class="small">Запоминай расположение…</p><div class="mem-bar"><div class="mem-fill" id="memFill"></div></div><div class="grid-six">${c.original.map(s=>`<div class="symbol">${s}</div>`).join("")}</div>`;
  setFeedback("Запоминай…");
  const started=performance.now();
  clearInterval(memoryInterval); clearTimeout(memoryTimer);
  memoryInterval=setInterval(()=>{ const el=document.getElementById("memFill");
    const p=Math.max(0,1-(performance.now()-started)/5000); if(el) el.style.width=(p*100)+"%"; },100);
  memoryTimer=setTimeout(()=>{
    clearInterval(memoryInterval);
    if(morozkoPhase!=="memorize") return;
    morozkoPhase="answer";
    g.innerHTML=`<p class="small">Выбери два символа, которые поменялись местами.</p><div class="grid-six" id="memGrid">${c.changed.map((s,idx)=>`<button class="symbol pick" data-action="morozko-pick" data-idx="${idx}">${s}</button>`).join("")}</div><button class="btn ghost" style="margin-top:12px" data-action="morozko-again">Попросить показать узор снова</button>`;
    setFeedback("Выбрано: 0 / 2"); AudioFX.hint();
  },5000);
}
function pickSymbol(idx){
  if(morozkoPhase!=="answer") return;
  const c=D.characters[2], s=c.changed[idx];
  if(selectedSymbols.includes(s)) selectedSymbols=selectedSymbols.filter(x=>x!==s);
  else if(selectedSymbols.length<2) selectedSymbols.push(s);
  document.querySelectorAll("#memGrid .symbol").forEach((b,k)=>b.classList.toggle("picked",selectedSymbols.includes(c.changed[k])));
  setFeedback(`Выбрано: ${selectedSymbols.join(" ")} (${selectedSymbols.length}/2)`);
  if(selectedSymbols.length===2){
    if(c.answer.every(a=>selectedSymbols.includes(a))) win(2);
    else { wrong(c.wrong); selectedSymbols=[];
      document.querySelectorAll("#memGrid .symbol").forEach(b=>b.classList.remove("picked"));
      shake(document.getElementById("memGrid")); }
  }
}

/* ---------- испытание 4 ---------- */
function renderVasilisa(c){
  return `<p class="small">Пять страниц нужно поставить в правильном порядке, шестую — отправить в раздел «Лишняя страница».</p><div id="sequence" class="sequence-list"></div><div class="divider"></div><div class="small">Лишняя страница</div><div id="extraSlot" class="extra-tray">Пока не выбрана</div><div class="stack" style="margin-top:12px"><div class="small">Какая страница лишняя? Нажми на её букву:</div><div class="chips" id="extraChips">${c.cards.map(card=>`<button class="chip" data-action="vasilisa-extra" data-id="${card.id}">${card.id}</button>`).join("")}</div><button class="btn" data-action="vasilisa-check">Проверить порядок</button></div>`;
}
function sequenceHTML(){
  const c=D.characters[3];
  return order.map((id,pos)=>{
    const card=c.cards.find(x=>x.id===id);
    return `<div class="sequence-item" data-seq="${id}"><span class="pos">${pos+1}</span><strong>${id}</strong><span class="txt">${esc(card.text)}</span><button data-action="vasilisa-move" data-id="${id}" data-dir="-1" aria-label="Выше" ${pos===0?"disabled":""}>↑</button><button data-action="vasilisa-move" data-id="${id}" data-dir="1" aria-label="Ниже" ${pos===order.length-1?"disabled":""}>↓</button></div>`;
  }).join("");
}
function refreshSequence(){
  const c=D.characters[3];
  const seq=document.getElementById("sequence"); if(seq) seq.innerHTML=sequenceHTML();
  const slot=document.getElementById("extraSlot");
  if(slot){
    if(extra){ const card=c.cards.find(x=>x.id===extra); slot.classList.add("filled"); slot.innerHTML=`<strong>${extra}</strong> · ${esc(card.text)}`; }
    else { slot.classList.remove("filled"); slot.textContent="Пока не выбрана"; }
  }
  document.querySelectorAll("#extraChips .chip").forEach(ch=>ch.classList.toggle("selected",ch.dataset.id===extra));
}
function moveCard(id,dir){
  if(extra===id) return;
  const idx=order.indexOf(id), to=idx+dir;
  if(idx<0||to<0||to>=order.length) return;
  [order[idx],order[to]]=[order[to],order[idx]];
  refreshSequence();
  const el=document.querySelector(`[data-seq="${id}"]`); if(el) el.classList.add("moved");
  AudioFX.select();
}
function chooseExtra(id){
  if(extra===id){ order.splice(Math.min(extraHome,order.length),0,id); extra=null; }
  else { if(extra) order.splice(Math.min(extraHome,order.length),0,extra);
    extraHome=order.indexOf(id); extra=id; order=order.filter(x=>x!==id); }
  refreshSequence(); AudioFX.select();
}
function checkVasilisa(){
  const c=D.characters[3];
  const orderOK=order.join("")===c.correctOrder.join(""), extraOK=extra===c.extra;
  if(orderOK&&extraOK){ win(3); return; }
  if(extraOK) wrong("Лишняя страница найдена верно! Осталось выстроить пять действий по порядку.");
  else if(orderOK) wrong("Порядок действий верен, но лишняя страница ещё не отправлена в отдельную область.");
  else wrong(c.wrong);
}

/* ---------- испытание 5 ---------- */
function renderIvan(c){
  return `<div class="stack"><div class="small">Показания свидетелей</div>${c.statements.map((s,i)=>`<div class="stat-card pin">${i+1}. ${esc(s)}</div>`).join("")}<div class="small">Улики — отметь две, которые прямо указывают на похитителя</div>${c.clues.map((s,i)=>`<label class="choice clue"><input type="checkbox" data-clue="${i}"><span>${esc(s)}</span></label>`).join("")}<div class="divider"></div><div class="small">Доска расследования: кто где находился?</div><div class="assignment">${c.suspects.map((s,i)=>`<div class="select-row"><label for="place${i}">${esc(s)}</label><select id="place${i}" data-place="${i}"><option value="">Выбрать место</option>${c.places.map(p=>`<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select></div>`).join("")}</div><div class="small" style="margin-top:10px">Кто похитил яблоко?</div><div class="chips" id="culpritRow">${c.suspects.map((s,i)=>`<button class="chip" data-action="ivan-culprit" data-idx="${i}">${esc(s)}</button>`).join("")}</div><button class="btn" style="margin-top:12px" data-action="ivan-check">Завершить расследование</button></div>`;
}
function toggleClue(i,on){
  if(on){ if(!selectedClues.includes(i)) selectedClues.push(i); }
  else selectedClues=selectedClues.filter(x=>x!==i);
}
function setCulprit(idx){
  selectedChoice=D.characters[4].suspects[idx];
  document.querySelectorAll("#culpritRow .chip").forEach((ch,k)=>ch.classList.toggle("selected",k===idx));
  AudioFX.select();
}
function checkIvan(){
  const c=D.characters[4];
  const allPlaced=c.suspects.every(s=>assignments[s]);
  const placesOK=c.suspects.every(s=>assignments[s]===c.correct[s]);
  const cluesOK=selectedClues.length===2&&c.correctClues.every(i=>selectedClues.includes(i));
  const culpritOK=selectedChoice===c.culprit;
  if(allPlaced&&placesOK&&cluesOK&&culpritOK){ win(4); return; }
  const parts=[];
  if(!allPlaced) parts.push("сначала установи, где находился каждый");
  else if(!placesOK) parts.push("места расставлены не все верно — сверь показания садовника");
  if(allPlaced){
    if(selectedClues.length!==2) parts.push("выбери ровно две улики");
    else if(!cluesOK) parts.push("улики выбраны не те: нужны те, что прямо указывают на похитителя");
    if(!culpritOK) parts.push(selectedChoice?"виновный определён неверно — ищи того, чьи следы у яблони":"назови похитителя");
  }
  wrong(parts.join("; "));
}

/* ---------- испытание 6 ---------- */
const GIFT_ICONS={
  lantern:'<svg viewBox="0 0 64 64"><circle cx="32" cy="34" r="24" fill="#e6c77a" opacity=".25"/><path d="M26 12 Q32 6 38 12" stroke="#e6c77a" stroke-width="3" fill="none"/><rect x="22" y="14" width="20" height="6" rx="2" fill="#b98a2e"/><rect x="20" y="20" width="24" height="30" rx="6" fill="#ffd98a" stroke="#b98a2e" stroke-width="2.5"/><path class="flicker" d="M32 44 Q27 36 32 28 Q37 36 32 44 Z" fill="#f0a04b"/><rect x="24" y="50" width="16" height="5" rx="2" fill="#b98a2e"/></svg>',
  snowflake:'<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="24" fill="#6fd3ea" opacity=".2"/><g stroke="#bfe8f5" stroke-width="3" stroke-linecap="round">'+[0,60,120,180,240,300].map(a=>`<g transform="rotate(${a} 32 32)"><line x1="32" y1="32" x2="32" y2="10"/><line x1="32" y1="18" x2="26" y2="12"/><line x1="32" y1="18" x2="38" y2="12"/></g>`).join("")+'</g><circle cx="32" cy="32" r="4" fill="#e8f6ff"/></svg>',
  heart:'<svg viewBox="0 0 64 64"><circle cx="32" cy="34" r="24" fill="#b39df0" opacity=".2"/><path d="M32 52 C18 42 12 32 16 24 C20 17 29 18 32 26 C35 18 44 17 48 24 C52 32 46 42 32 52 Z" fill="#9fd8ec" stroke="#e8f6ff" stroke-width="2"/><path d="M32 26 L26 36 L32 52 M32 26 L38 36 L32 52 M26 36 L38 36" stroke="#e8f6ff" stroke-width="1.5" opacity=".8" fill="none"/></svg>'
};
function renderQueen(c){
  return `<div class="gift-grid">${c.choices.map(ch=>`<button class="gift choice" data-action="queen-pick" data-id="${ch.id}">${GIFT_ICONS[ch.id]}<b>${esc(ch.name)}</b><span class="small">${esc(ch.desc)}</span></button>`).join("")}</div>`;
}
function chooseQueen(id){
  selectedChoice=id;
  const ch=D.characters[5].choices.find(x=>x.id===id);
  document.querySelectorAll(".gift").forEach(g=>g.classList.toggle("selected",g.dataset.id===id));
  setFeedback(`${esc(lady(ch.reply))}<br><button class="btn" style="margin-top:12px" data-action="queen-confirm">Принять дар</button>`);
  AudioFX.hint();
}
function confirmQueen(){ if(!selectedChoice) return; state.choice=selectedChoice; win(5); }

/* ---------- победа: шар занимает место на гирлянде ---------- */
function win(i){
  if(!state.balls.includes(i)){ state.balls.push(i); state.balls.sort((a,b)=>a-b); }
  state.unlocked=Math.max(state.unlocked,i+1); save();
  const c=D.characters[i];
  AudioFX.win(); vib([30,40,30]);
  setScreen(`<div class="reward" id="rewardBall">${ballInner(i)}</div><div class="eyebrow">Испытание ${i+1} пройдено</div><h2>${esc(c.ball)}</h2><p class="body-copy">${esc(lady(c.success))}</p><button class="btn" data-action="continue" data-i="${i}">${i===5?"Завершить сказку":"Продолжить путь"}</button>`,
    {world:{image:c.image,scene:c.scene,label:c.trial},center:true});
  pendingBall=i; renderGarland();
  const r=document.getElementById("rewardBall");
  if(r){ const b=r.getBoundingClientRect(); Snow.burst(c.hue,120,b.left+b.width/2,b.top+b.height/2); }
  flyTimer=setTimeout(()=>flyBall(i),1250);
}
function flyBall(i){
  const from=document.getElementById("rewardBall");
  const slot=garland.querySelector(`.hook[data-ball="${i}"] .hook-ball`);
  if(!from||!slot||RM){ pendingBall=null; renderGarland(); AudioFX.land(); return; }
  const a=from.getBoundingClientRect(), b=slot.getBoundingClientRect();
  const ghost=document.createElement("div");
  ghost.className="ball-ghost";
  ghost.innerHTML=from.innerHTML;
  ghost.style.cssText=`left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;transition:transform .8s cubic-bezier(.4,0,.2,1),opacity .8s ease`;
  document.body.appendChild(ghost);
  from.style.animation="none";
  from.style.transition="opacity .35s ease";
  from.style.opacity="0";
  const dx=b.left+b.width/2-(a.left+a.width/2);
  const dy=b.top+b.height/2-(a.top+a.height/2);
  const s=Math.max(.08,b.width/a.width);
  requestAnimationFrame(()=>{ ghost.style.transform=`translate(${dx}px,${dy}px) scale(${s})`; ghost.style.opacity=".9"; });
  flyTimer=setTimeout(()=>{
    ghost.remove(); pendingBall=null; renderGarland(); AudioFX.land();
    Snow.burst(D.characters[i].hue,0,b.left+b.width/2,b.top+b.height/2);
  },820);
}
function continueAfterWin(i){ if(i===5){ finishQuest(); return; } startTrial(i+1); }
function finishQuest(){
  state.completed=true; state.completedAt=new Date().toISOString();
  state.journalUnlocked=true; state.unlocked=6; save();
  showFinal();
}
function showFinal(){
  AudioFX.final(); Snow.burst("#e8c877"); Snow.burst("#b39df0",450);
  vib([40,60,40,60,80]);
  const F=D.final;
  const scroll=D.characters.map((c,i)=>`<div class="farewell"><div class="face">${c.glyph}</div><div><b>${esc(c.name)}</b><p>${esc(lady(D.farewells[i]))}</p></div></div>`).join("");
  setScreen(`<div><div class="eyebrow">Пророчество исполнено</div><h1 class="title">${esc(F.title)}</h1><p class="subtitle">${esc(lady(F.subtitle))}</p></div><div class="panel"><div class="eyebrow">Слово героям</div><h2>${esc(F.scrollTitle)}</h2><p class="small">${esc(lady(F.scrollIntro))}</p><div class="scroll-list">${scroll}<div class="farewell witness"><div class="face">🍄</div><div><b>Василий</b><p>${esc(lady(F.witness))}</p></div></div></div></div><div class="panel" style="text-align:center"><h2>${esc(F.teaserTitle)}</h2><p class="body-copy">${esc(F.teaser)}</p><button class="btn" data-action="home">Открыть финальную страницу</button></div>`,
    {world:D.worlds.final});
}

/* ---------- события ---------- */
app.addEventListener("click",e=>{
  const el=e.target.closest("[data-action]"); if(!el) return;
  const a=el.dataset.action, i=+el.dataset.i||0, idx=+el.dataset.idx||0, id=el.dataset.id;
  if(a!=="morozko-pick") AudioFX.tick();
  switch(a){
    case "start": showGuide(); break;
    case "prophecy": showProphecy(); break;
    case "start-trial": startTrial(i); break;
    case "baba-answer": answerBaba(idx); break;
    case "koschei-check": answerKoschei(); break;
    case "morozko-begin":
    case "morozko-again": beginMemory(); break;
    case "morozko-pick": AudioFX.select(); pickSymbol(idx); break;
    case "vasilisa-move": moveCard(id,+el.dataset.dir); break;
    case "vasilisa-extra": chooseExtra(id); break;
    case "vasilisa-check": checkVasilisa(); break;
    case "ivan-culprit": setCulprit(idx); break;
    case "ivan-check": checkIvan(); break;
    case "queen-pick": chooseQueen(id); break;
    case "queen-confirm": confirmQueen(); break;
    case "hint": toggleVasiliyHint(i); break;
    case "wise": askWiseLady(i); break;
    case "hint-close": closeHint(); break;
    case "continue": continueAfterWin(i); break;
    case "home": showCompletedHome(); break;
    case "journal": openJournal(); break;
    case "replay-confirm": confirmReplay(); break;
    case "replay": replay(); break;
    case "replay-back": boot(); break;
  }
});
app.addEventListener("change",e=>{
  const t=e.target;
  if(t.matches("select[data-place]")){ assignments[D.characters[4].suspects[+t.dataset.place]]=t.value; AudioFX.select(); }
  if(t.matches("input[data-clue]")){ toggleClue(+t.dataset.clue,t.checked); AudioFX.tick(); }
});
app.addEventListener("input",e=>{ if(e.target.id==="koscheiAnswer") updateKosPreview(); });
app.addEventListener("keydown",e=>{ if(e.target.id==="koscheiAnswer"&&e.key==="Enter"){ e.preventDefault(); answerKoschei(); } });
document.addEventListener("keydown",e=>{ if(e.key==="Escape"&&hintOwner) closeHint(); });

/* ---------- старт ---------- */
function boot(){
  renderGarland();
  preload(COMPANION);
  if(state.completed){ showCompletedHome(); return; }
  if(state.unlocked>0){
    setScreen(`<div class="panel"><div class="eyebrow">С возвращением</div><h2>Сказка ждёт продолжения</h2><p class="body-copy">На гирлянде уже ${state.balls.length} из 6 волшебных шаров.</p><div class="stack"><button class="btn" data-action="start-trial" data-i="${Math.min(state.unlocked,5)}">Продолжить приключение</button><button class="btn secondary" data-action="start">Начать с самого начала</button></div></div>`,
      {world:D.worlds.intro,center:true});
    return;
  }
  goIntro();
}
boot();
})();