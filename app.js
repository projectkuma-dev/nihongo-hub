// Nihongo Practice Hub — app logic. Local-only storage, offline-capable.
const KEY = 'nihongo_state_v5';
const INTERVALS = [1,3,7,14,30,90]; // SM-style days
const app = document.getElementById('app');

// ---------- state ----------
function fmtDate(x){ return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); }
function today(){ return fmtDate(new Date()); } // local date — streaks & due dates roll over at local midnight
function newState(){
  return {
    xp:0, level:1, streak:0, lastPractice:null, sessions:[],
    vocab: SEED_VOCAB.map((v,i)=>({id:i+1, jp:v[0], reading:v[1], en:v[2], source:v[3], srs:0, due:today(), reps:0})),
  };
}
function vkey(en,reading){ return (en||'').toLowerCase().trim()+'|'+(reading||'').toLowerCase().replace(/\s/g,''); }
// Add any seed words the device doesn't already have. Never touches XP/streak or user-added words.
function mergeSeed(s){
  const have=new Set(s.vocab.map(v=>vkey(v.en,v.reading)));
  let maxId=Math.max(0,...s.vocab.map(v=>v.id||0)), added=0;
  for(const v of SEED_VOCAB){
    const k=vkey(v[2],v[1]);
    if(have.has(k)) continue;
    have.add(k);
    s.vocab.push({id:++maxId, jp:v[0], reading:v[1], en:v[2], source:v[3], srs:0, due:today(), reps:0});
    added++;
  }
  return added;
}
let MERGED=0; // words added by merge-on-load this launch (not persisted)
function load(){
  try{
    const s=JSON.parse(localStorage.getItem(KEY));
    if(s&&s.vocab){ const n=mergeSeed(s); if(n){ save(s); MERGED=n; } return s; }
  }catch(e){}
  const s=newState(); save(s); return s;
}
function save(s){ localStorage.setItem(KEY, JSON.stringify(s)); }
let S = load();

// ---------- helpers ----------
function addDays(d,n){ const x=new Date(d+'T00:00:00'); x.setDate(x.getDate()+n); return fmtDate(x); }
function xpNeeded(){ return 100; }
function grantXP(n){
  S.xp += n; while(S.xp >= S.level*xpNeeded()){ S.xp -= S.level*xpNeeded(); S.level++; toast('🎉 Level '+S.level+'!'); }
}
function bumpStreak(){
  const t=today();
  if(S.lastPractice===t) return;
  if(S.lastPractice===addDays(t,-1)) S.streak++;
  else S.streak = 1;
  S.lastPractice = t;
}
function logSession(mode,correct,total,xp){
  S.sessions.unshift({date:new Date().toISOString(), mode, correct, total, xp});
  S.sessions = S.sessions.slice(0,200);
}
function toast(msg){
  const t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show');
  clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove('show'),1600);
}
function pick(arr,n){ return [...arr].sort(()=>Math.random()-0.5).slice(0,n); }
function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
let SXP=0; // XP earned this session (for the session log)

// ---------- home ----------
function home(){
  const dueCount = S.vocab.filter(v=>v.due<=today()).length;
  const mastered = S.vocab.filter(v=>v.srs>=INTERVALS.length-1).length;
  app.innerHTML = `
    <h1>日本語 Practice Hub<span class="en">daily Japanese practice</span></h1>
    <div class="stats">
      <div class="stat"><b>${S.level}</b><span>LEVEL</span></div>
      <div class="stat"><b>${S.streak}🔥</b><span>DAY STREAK</span></div>
      <div class="stat"><b>${S.vocab.length}</b><span>WORDS</span></div>
      <div class="stat"><b>${mastered}</b><span>MASTERED</span></div>
    </div>
    <div class="xpbar"><i style="width:${Math.min(100,S.xp/(S.level*xpNeeded())*100)}%"></i></div>
    <div class="modes">
      <button class="mode" onclick="flash()"><div class="ico">🎴</div><div class="t">Flash</div><div class="d">${dueCount} card${dueCount!==1?'s':''} due</div></button>
      <button class="mode" onclick="build()"><div class="ico">🧩</div><div class="t">Build</div><div class="d">grammar drills</div></button>
      <button class="mode" onclick="speak()"><div class="ico">💬</div><div class="t">Speak</div><div class="d">conversation</div></button>
      <button class="mode" onclick="companion()"><div class="ico">➕</div><div class="t">Add Words</div><div class="d">from your lesson</div></button>
    </div>
    <div class="foot">
      <button onclick="vocabList()">Vocab (${S.vocab.length})</button>
      <button onclick="exportJSON()">Backup ⬇</button>
      <button onclick="importJSON()">Restore ⬆</button>
      <button onclick="exportMD()">Progress .md</button>
      <button onclick="settings()">Stats ⚙</button>
    </div>`;
}
function header(title){
  return `<div class="top"><button class="back" onclick="home()">‹ Home</button><span class="counter">${title}</span></div>`;
}

// ---------- Flash (SRS) ----------
function flash(){
  SXP=0;
  let due = S.vocab.filter(v=>v.due<=today());
  if(due.length===0) due = pick(S.vocab,10); // nothing due -> free review
  due = pick(due, Math.min(12,due.length));
  runFlash(due,0,0);
}
function runFlash(deck,i,correct){
  if(i>=deck.length){ return done('Flash',correct,deck.length); }
  const c=deck[i];
  app.innerHTML = header(`Flash ${i+1}/${deck.length}`)+`
    <div class="card">
      <div class="prompt">What is…</div>
      <div class="big">${esc(c.en)}</div>
      <div id="rev" class="hidden">
        <div class="jp" style="font-size:30px;color:var(--pink-d);font-weight:800">${esc(c.reading)}</div>
        <div class="sub">${esc(c.jp)}</div>
      </div>
    </div>
    <button class="btn" id="show">Show answer</button>
    <div class="row hidden" id="judge">
      <button class="btn bad" onclick="gradeFlash(${i},${correct},false)">✗ Missed</button>
      <button class="btn good" onclick="gradeFlash(${i},${correct},true)">✓ Got it</button>
    </div>`;
  app._deck=deck;
  document.getElementById('show').onclick=()=>{
    document.getElementById('rev').classList.remove('hidden');
    document.getElementById('show').classList.add('hidden');
    document.getElementById('judge').classList.remove('hidden');
  };
}
function gradeFlash(i,correct,ok){
  const deck=app._deck, c=deck[i], v=S.vocab.find(x=>x.id===c.id);
  if(ok){ v.srs=Math.min(v.srs+1,INTERVALS.length-1); grantXP(10); SXP+=10; correct++; }
  else { v.srs=0; grantXP(2); SXP+=2; }
  v.reps++; v.due=addDays(today(),INTERVALS[v.srs]);
  save(S);
  runFlash(deck,i+1,correct);
}

// ---------- Build (grammar) ----------
function build(){ SXP=0; runQ('Build', pick(SEED_GRAMMAR,5), 0,0); }
// ---------- Speak (scenarios) ----------
function speak(){ SXP=0; runQ('Speak', pick(SEED_SCENARIOS,4), 0,0); }
function runQ(mode,deck,i,correct){
  if(i>=deck.length){ return done(mode,correct,deck.length); }
  const q=deck[i];
  app.innerHTML = header(`${mode} ${i+1}/${deck.length}`)+`
    <div class="card">
      <div class="prompt">${mode==='Build'?'Translate / build:':'Scenario:'}</div>
      <div style="font-size:19px;font-weight:700;margin:14px 0">${q.prompt}</div>
      <div id="rev" class="hidden">
        <div class="jp" style="font-size:22px;color:var(--pink-d);font-weight:800">${q.answer}</div>
        <div class="sub">${q.jp}</div>
      </div>
    </div>
    <button class="btn" id="show">Show answer</button>
    <div class="row hidden" id="judge">
      <button class="btn bad" onclick="gradeQ('${mode}',${i},${correct},false)">✗ Missed</button>
      <button class="btn good" onclick="gradeQ('${mode}',${i},${correct},true)">✓ Got it</button>
    </div>`;
  app._deck=deck;
  document.getElementById('show').onclick=()=>{
    document.getElementById('rev').classList.remove('hidden');
    document.getElementById('show').classList.add('hidden');
    document.getElementById('judge').classList.remove('hidden');
  };
}
function gradeQ(mode,i,correct,ok){
  if(ok){ grantXP(15); SXP+=15; correct++; } else { grantXP(5); SXP+=5; }
  save(S);
  runQ(mode,app._deck,i+1,correct);
}

// ---------- session complete ----------
function done(mode,correct,total){
  bumpStreak(); logSession(mode,correct,total,SXP); save(S);
  const pct = total? Math.round(correct/total*100):0;
  const medal = pct>=90?'🏆':pct>=70?'🌟':pct>=50?'👍':'💪';
  app.innerHTML = `<div class="card">
      <div class="medal">${medal}</div>
      <div class="big" style="font-size:26px">${mode} complete</div>
      <div class="sub">${correct}/${total} correct · ${pct}% · +${SXP} XP</div>
      <div class="sub">🔥 ${S.streak}-day streak · Level ${S.level}</div>
    </div>
    <button class="btn" onclick="home()">Done</button>
    <button class="btn ghost" onclick="${mode==='Flash'?'flash':mode==='Build'?'build':'speak'}()">Again</button>`;
}

// ---------- Lesson Companion ----------
function companion(){
  app.innerHTML = header('Add Words')+`
    <div class="card" style="text-align:left;display:block">
      <div class="prompt">Add vocab from your tutor session. One per line:</div>
      <div class="sub" style="margin:6px 0">Format: <b>english | romaji | 日本語</b> (Japanese optional)</div>
      <textarea id="inp" rows="7" placeholder="weekend | shuumatsu | 週末&#10;to practice | renshuu suru | 練習する"></textarea>
    </div>
    <button class="btn" onclick="addWords()">Add to rotation</button>`;
}
function addWords(){
  const lines=document.getElementById('inp').value.split('\n').map(l=>l.trim()).filter(Boolean);
  let added=0, maxId=Math.max(0,...S.vocab.map(v=>v.id));
  for(const ln of lines){
    const p=ln.split('|').map(x=>x.trim());
    if(p.length<2||!p[0]||!p[1]) continue;
    S.vocab.push({id:++maxId, en:p[0], reading:p[1], jp:p[2]||'', source:'lesson', srs:0, due:today(), reps:0});
    grantXP(5); added++;
  }
  save(S); toast(added?`Added ${added} word${added!==1?'s':''} (+${added*5} XP)`:'Nothing added — check format');
  home();
}

// ---------- vocab list ----------
function vocabList(){
  const rows=S.vocab.map(v=>`<div class="v"><span><b>${esc(v.reading)}</b> — ${esc(v.en)}<br><small>${esc(v.jp||'')} · ${esc(v.source)} · seen ${v.reps}×</small></span></div>`).join('');
  app.innerHTML = header(`Vocab (${S.vocab.length})`)+`<div class="card" style="display:block"><div class="list">${rows}</div></div>
    <button class="btn ghost" onclick="home()">Back</button>`;
}

// ---------- backup / restore / progress ----------
function download(name,text,type){
  const b=new Blob([text],{type}); const u=URL.createObjectURL(b);
  const a=document.createElement('a'); a.href=u; a.download=name; a.click(); URL.revokeObjectURL(u);
}
function exportJSON(){ download('nihongo-backup-'+today()+'.json', JSON.stringify(S,null,2),'application/json'); toast('Backup downloaded'); }
function importJSON(){
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.json';
  inp.onchange=e=>{ const f=e.target.files[0]; if(!f)return; const r=new FileReader();
    r.onload=()=>{ try{ const s=JSON.parse(r.result); if(!s.vocab) throw 0; S=s; const n=mergeSeed(S); save(S); toast(n?`Restored ✓ (+${n} new seed words)`:'Restored ✓'); home(); }
      catch(err){ toast('Invalid backup file'); } }; r.readAsText(f); };
  inp.click();
}
function exportMD(){
  const mastered=S.vocab.filter(v=>v.srs>=INTERVALS.length-1).length;
  let md=`# 日本語 Practice — Progress Log\n\n*Saved: ${new Date().toLocaleString()}*\n\n## 📊 Stats\n\n| Stat | Value |\n|------|------|\n| Level | ${S.level} |\n| XP (this level) | ${S.xp}/${S.level*100} |\n| Day Streak | ${S.streak} |\n| Sessions | ${S.sessions.length} |\n| Vocab | ${S.vocab.length} |\n| Mastered | ${mastered} |\n\n## 📅 Recent Sessions\n\n`;
  S.sessions.slice(0,20).forEach(s=>{ md+=`- ${s.date.slice(0,10)} · ${s.mode} · ${s.correct}/${s.total}\n`; });
  md+=`\n## 📚 Vocabulary (${S.vocab.length})\n\n| Romaji | 日本語 | English | Source |\n|--------|--------|---------|--------|\n`;
  S.vocab.forEach(v=>{ md+=`| ${v.reading} | ${v.jp||''} | ${v.en} | ${v.source} |\n`; });
  download('nihongo_progress.md', md, 'text/markdown'); toast('Progress .md downloaded');
}

// ---------- settings / edit stats (migration) ----------
function settings(){
  app.innerHTML = header('Stats')+`
    <div class="card" style="display:block;text-align:left">
      <div class="prompt">Adjust your stats (e.g. to migrate your streak from the old app).</div>
      <label>Level</label><input id="s_lvl" type="number" value="${S.level}">
      <label>XP (into current level)</label><input id="s_xp" type="number" value="${S.xp}">
      <label>Day streak 🔥</label><input id="s_st" type="number" value="${S.streak}">
    </div>
    <button class="btn" onclick="saveStats()">Save</button>
    <button class="btn ghost" onclick="if(confirm('Reset ALL progress?')){localStorage.removeItem(KEY);S=load();home();}">Reset everything</button>`;
}
function saveStats(){
  S.level=Math.max(1,+document.getElementById('s_lvl').value||1);
  S.xp=Math.max(0,+document.getElementById('s_xp').value||0);
  S.streak=Math.max(0,+document.getElementById('s_st').value||0);
  if(S.streak>0 && !S.lastPractice) S.lastPractice=today();
  save(S); toast('Stats saved'); home();
}

// ---------- service worker ----------
if('serviceWorker' in navigator){ window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{})); }

home();
if(MERGED){ setTimeout(()=>toast('🌱 +'+MERGED+' new words added to your deck'),500); }
