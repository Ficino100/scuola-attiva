// Votazioni, proposte e accesso con Google del sito Scuola Attiva e Democratica.
import {initializeApp} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,onAuthStateChanged,signOut} from 'firebase/auth';
import {getFirestore,collection,doc,getDoc,setDoc,addDoc,updateDoc,deleteDoc,onSnapshot,query,orderBy,serverTimestamp,Timestamp} from 'firebase/firestore';

const app=initializeApp({apiKey:"AIzaSyDJuEvPhPR0AIyEWlVcUnq0c1UB1RbBPXw",authDomain:"scuola-attiva-e-democratica.firebaseapp.com",projectId:"scuola-attiva-e-democratica",storageBucket:"scuola-attiva-e-democratica.firebasestorage.app",messagingSenderId:"904652752037",appId:"1:904652752037:web:ce35a74c5e8f64b49ff94c"});
const auth=getAuth(app),db=getFirestore(app);
const ADMINS=['rappresentanti.ficino@gmail.com'];
const CLS=[['1M','1ª media'],['2M','2ª media'],['3M','3ª media'],['1L','1ª liceo'],['2L','2ª liceo'],['3L','3ª liceo'],['4L','4ª liceo'],['5L','5ª liceo']];
const LBL=Object.fromEntries(CLS);
const LICEO=['1L','2L','3L','4L','5L'],MEDIE=['1M','2M','3M'];
const FIRME=30; // metà più uno dei 58 studenti del liceo
const ST={firme:['Raccolta firme','st-open'],esame:['Al Consiglio d\'istituto','st-soon'],ok:['Approvata','st-done'],no:['Respinta','st-closed']};

const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const when=t=>t?t.toDate().toLocaleString('it-IT',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}):'';
const day=t=>t?t.toDate().toLocaleDateString('it-IT',{day:'numeric',month:'long'}):'adesso';
const who=c=>c.length===8?'tutti, liceo e medie':(LICEO.every(x=>c.includes(x))&&c.length===5?'tutto il liceo':(MEDIE.every(x=>c.includes(x))&&c.length===3?'tutte le medie':c.map(x=>LBL[x]).join(', ')));
function toast(m){const t=$('toast');t.textContent=m;t.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=true,4500)}
function fail(e){console.warn(e);toast(e&&e.code==='permission-denied'?'Operazione non permessa: forse hai già votato o la votazione è chiusa.':'Qualcosa non ha funzionato. Riprova tra poco.')}

let user=null,cls=null,admin=false;
let polls=[],votes={},props=[],signs={};const subs={};

/* ---------- accesso ---------- */
async function login(){
  const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
  try{await signInWithPopup(auth,p)}catch(e){
    if(['auth/popup-blocked','auth/operation-not-supported-in-this-environment','auth/cancelled-popup-request'].includes(e.code))return signInWithRedirect(auth,p);
    if(e.code!=='auth/popup-closed-by-user')fail(e)}
}
getRedirectResult(auth).catch(()=>{});
document.addEventListener('click',e=>{const b=e.target.closest('[data-login]');if(b){e.preventDefault();login()}});

onAuthStateChanged(auth,async u=>{
  user=u;cls=null;admin=!!(u&&u.emailVerified&&ADMINS.includes(u.email));
  if(u){try{const s=await getDoc(doc(db,'users',u.uid));cls=s.exists()?s.data().cls:null}catch(e){console.warn(e)}
    if(!cls)openCls()}
  acct();renderPolls();renderProps();$('adminBox').hidden=!admin;
});

function acct(){
  const b=$('lBtn').querySelector('span');
  if(!user){b.textContent='Accedi';$('acct').innerHTML=`<p class="h5">Accedi con Google</p><p class="meta" style="margin-top:8px">Serve solo per votare e firmare le proposte, una volta a testa. Usa il tuo account Google personale: sul sito non compaiono né il tuo nome né la tua email.</p><button class="gbtn on" data-login>${G}Accedi con Google</button>`;return}
  b.textContent=(user.displayName||'Account').split(' ')[0];
  $('acct').innerHTML=`<p class="h5">Ciao ${esc((user.displayName||'').split(' ')[0])}!</p><p class="meta" style="margin-top:8px">${cls?`Classe: <b>${LBL[cls]}</b>. Per correggerla scrivi ai rappresentanti.`:`<button class="lnk" id="pickCls">Scegli la tua classe</button> per poter votare.`}${admin?'<br><b>Sei nell\'account dei rappresentanti:</b> trovi il pannello di gestione in fondo alla pagina Votazioni.':''}</p><button class="gbtn on" id="logout">Esci</button>`;
  $('logout').onclick=()=>signOut(auth);const pc=$('pickCls');if(pc)pc.onclick=openCls;
}
const G='<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.5-9.5 6.5-16.2z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.1 15.5 46 24 46z"/><path fill="#FBBC05" d="M11.8 28.3c-.4-1.3-.7-2.8-.7-4.3s.3-3 .7-4.3V14H4.5C3 17 2 20.4 2 24s1 7 2.5 10z"/><path fill="#EA4335" d="M24 10.7c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.5 2 8.1 6.9 4.5 14l7.3 5.7c1.7-5.2 6.5-9 12.2-9z"/></svg>';

/* ---------- classe ---------- */
let pick=null;
function openCls(){const d=$('clsDlg');pick=null;$('clsGo').disabled=true;
  $('clsGrid').innerHTML=CLS.map(([k,l])=>`<button type="button" class="chip" data-c="${k}">${l}</button>`).join('');
  $('clsGrid').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;pick=b.dataset.c;[...$('clsGrid').children].forEach(x=>x.classList.toggle('sel',x===b));$('clsGo').disabled=false;$('clsGo').textContent='Confermo: '+LBL[pick]};
  if(!d.open)d.showModal()}
$('clsLater').onclick=()=>$('clsDlg').close();
$('clsGo').onclick=async()=>{if(!pick||!user)return;$('clsGo').disabled=true;
  try{await setDoc(doc(db,'users',user.uid),{cls:pick,at:serverTimestamp()});cls=pick;$('clsDlg').close();toast('Fatto! Ora puoi votare e firmare.');acct();renderPolls();renderProps()}catch(e){fail(e);$('clsGo').disabled=false}};

/* ---------- votazioni ---------- */
onSnapshot(query(collection(db,'polls'),orderBy('created','desc')),s=>{
  polls=s.docs.map(d=>({id:d.id,...d.data()}));
  polls.forEach(p=>{if(!subs['p'+p.id])subs['p'+p.id]=onSnapshot(collection(db,'polls',p.id,'votes'),v=>{votes[p.id]=v.docs.map(d=>({id:d.id,...d.data()}));renderPolls()},e=>console.warn(e))});
  renderPolls()},e=>{console.warn(e);$('polls').innerHTML='<p class="meta center">Le votazioni online non si sono caricate. Riprova tra poco.</p>'});

const isOpen=p=>p.open&&p.closes&&p.closes.toDate()>new Date();
function bars(p,vs){const n=p.options.map((_,i)=>vs.filter(v=>v.o===i).length),tot=vs.length,mx=Math.max(...n);
  return `<ul class="bars">${p.options.map((o,i)=>{const pc=tot?Math.round(n[i]*100/tot):0;return `<li class="${n[i]===mx&&tot?'top':''}"><span class="bl"><b>${esc(o)}</b><span>${n[i]} · ${pc}%</span></span><span class="bt"><i style="width:${pc}%"></i></span></li>`}).join('')}</ul><p class="meta">${tot} ${tot===1?'voto':'voti'} in tutto.</p>`}
function renderPolls(){
  const box=$('polls');if(!box)return;
  if(!polls.length){box.innerHTML=`<div class="ballot" style="text-align:center;justify-items:center"><p class="h5">Nessuna votazione online in corso</p><p class="meta">Quando ne apriamo una, la trovi qui. ${user?'':'Intanto puoi già fare l\'accesso, così sei pronto.'}</p>${user?'':`<button class="btn" data-login>Accedi con Google</button>`}</div>`;return}
  box.innerHTML=polls.map(p=>{
    const vs=votes[p.id]||[],mine=user&&vs.find(v=>v.id===user.uid),open=isOpen(p),allowed=cls&&p.classes.includes(cls);
    const head=`<span class="state ${open?'st-open':'st-closed'}">${open?'Aperta fino al '+when(p.closes):'Chiusa'}</span><p class="h5">${esc(p.t)}</p>${p.d?`<p class="meta">${esc(p.d)}</p>`:''}<p class="meta">Votano: <b>${who(p.classes)}</b></p>`;
    let body='';
    if(open&&!mine){
      if(!user)body=`<ul class="opts one">${p.options.map(o=>`<li>${esc(o)}</li>`).join('')}</ul><button class="btn" data-login>Accedi per votare</button>`;
      else if(!cls)body=`<button class="btn" data-pickcls>Scegli la tua classe per votare</button>`;
      else if(!allowed)body=`<p class="meta">Questa votazione è riservata a ${who(p.classes)}. Tu sei in ${LBL[cls]}.</p>`;
      else body=`<form class="vote" data-p="${p.id}">${p.options.map((o,i)=>`<label class="vopt"><input type="radio" name="o" value="${i}" required><span>${esc(o)}</span></label>`).join('')}<button class="btn" type="submit">Vota</button><p class="meta">Il voto non si può cambiare. Sul sito nessuno vede cosa hai votato.</p></form>`}
    if(mine)body+=`<p class="voted">Hai votato: <b>${esc(p.options[mine.o])}</b> ✓</p>`;
    if(mine||!open||admin)body+=(open&&admin&&!mine?'<p class="meta"><b>Risultati parziali</b>, li vedete solo voi finché la votazione è aperta e chi ha già votato.</p>':'')+bars(p,vs);
    else if(open)body+=`<p class="meta">${vs.length} ${vs.length===1?'persona ha':'persone hanno'} già votato. I risultati compaiono dopo il tuo voto.</p>`;
    if(admin)body+=`<div class="adm"><button class="btn sm" data-toggle="${p.id}">${p.open?'Chiudi ora':'Riapri'}</button><button class="btn sm red" data-del="${p.id}">Elimina</button></div>`;
    return `<div class="ballot">${head}${body}</div>`}).join('');
}
document.addEventListener('submit',async e=>{const f=e.target.closest('form.vote');if(!f)return;e.preventDefault();
  const p=polls.find(x=>x.id===f.dataset.p),o=+new FormData(f).get('o');if(!p||isNaN(o))return;
  if(!confirm(`Confermi il voto per «${p.options[o]}»? Non si potrà cambiare.`))return;
  f.querySelector('button').disabled=true;
  try{await setDoc(doc(db,'polls',p.id,'votes',user.uid),{o,cls,at:serverTimestamp()});toast('Voto registrato. Grazie!')}catch(er){fail(er);f.querySelector('button').disabled=false}});
document.addEventListener('click',async e=>{
  const pc=e.target.closest('[data-pickcls]');if(pc)return openCls();
  const tg=e.target.closest('[data-toggle]');if(tg&&admin){const p=polls.find(x=>x.id===tg.dataset.toggle);
    const upd={open:!p.open};if(!p.open&&p.closes.toDate()<new Date())upd.closes=Timestamp.fromDate(new Date(Date.now()+7*864e5));
    try{await updateDoc(doc(db,'polls',p.id),upd)}catch(er){fail(er)}return}
  const dl=e.target.closest('[data-del]');if(dl&&admin){if(!confirm('Eliminare la votazione? I voti restano salvati ma non si vedono più.'))return;try{await deleteDoc(doc(db,'polls',dl.dataset.del))}catch(er){fail(er)}return}
  const dp=e.target.closest('[data-delp]');if(dp&&admin){if(!confirm('Eliminare questa proposta?'))return;try{await deleteDoc(doc(db,'proposals',dp.dataset.delp))}catch(er){fail(er)}return}
  const sg=e.target.closest('[data-sign]');if(sg){if(!confirm('Firmi questa proposta? La firma non si può togliere.'))return;sg.disabled=true;
    try{await setDoc(doc(db,'proposals',sg.dataset.sign,'signs',user.uid),{cls,at:serverTimestamp()});toast('Firma aggiunta. Grazie!')}catch(er){fail(er);sg.disabled=false}}
});
document.addEventListener('change',async e=>{const s=e.target.closest('[data-st]');if(!s||!admin)return;try{await updateDoc(doc(db,'proposals',s.dataset.st),{st:s.value})}catch(er){fail(er)}});

/* ---------- pannello dei rappresentanti ---------- */
const nf=$('newPoll');
nf.closes.value=new Date(Date.now()+7*864e5-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16);
$('npCls').innerHTML=CLS.map(([k,l])=>`<label class="chk"><input type="checkbox" name="c" value="${k}">${l}</label>`).join('');
nf.addEventListener('click',e=>{const q=e.target.closest('[data-q]');if(!q)return;const set={liceo:LICEO,medie:MEDIE,tutti:CLS.map(c=>c[0])}[q.dataset.q];nf.querySelectorAll('[name=c]').forEach(x=>x.checked=set.includes(x.value))});
nf.addEventListener('submit',async e=>{e.preventDefault();if(!admin)return;
  const options=nf.opts.value.split('\n').map(s=>s.trim()).filter(Boolean),classes=[...nf.querySelectorAll('[name=c]:checked')].map(x=>x.value),cl=new Date(nf.closes.value);
  if(options.length<2||options.length>12)return toast('Servono da 2 a 12 opzioni, una per riga.');
  if(!classes.length)return toast('Scegli almeno una classe che vota.');
  if(!(cl>new Date()))return toast('La chiusura deve essere nel futuro.');
  try{await addDoc(collection(db,'polls'),{t:nf.t.value.trim(),d:nf.d.value.trim(),options,classes,open:true,closes:Timestamp.fromDate(cl),created:serverTimestamp()});nf.reset();nf.closes.value=new Date(Date.now()+7*864e5-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16);toast('Votazione aperta! La trovi in cima alla pagina.')}catch(er){fail(er)}});

/* ---------- proposte ---------- */
onSnapshot(query(collection(db,'proposals'),orderBy('at','desc')),s=>{
  props=s.docs.map(d=>({id:d.id,...d.data()}));
  props.forEach(p=>{if(!subs['s'+p.id])subs['s'+p.id]=onSnapshot(collection(db,'proposals',p.id,'signs'),v=>{signs[p.id]=v.docs.map(d=>({id:d.id,...d.data()}));renderProps()},e=>console.warn(e))});
  renderProps()},e=>{console.warn(e);$('props').innerHTML='<p class="meta center">Le proposte non si sono caricate. Riprova tra poco.</p>'});
function renderProps(){
  const box=$('props');if(!box)return;
  const pc=$('propCount');if(pc)pc.textContent=props.length;
  const f=$('propForm');f.hidden=!(user&&cls);$('propLogin').hidden=!!(user&&cls);
  $('propLogin').innerHTML=user?`<button class="btn" data-pickcls>Scegli la tua classe per scrivere una proposta</button>`:`<button class="btn" data-login>Accedi per scrivere o firmare</button>`;
  if(!props.length){box.innerHTML='<p class="meta center">Ancora nessuna proposta online. La prima può essere la tua.</p>';return}
  box.innerHTML=props.map(p=>{const ss=signs[p.id]||[],li=ss.filter(s=>LICEO.includes(s.cls)).length,mine=user&&ss.some(s=>s.id===user.uid),st=ST[p.st]||ST.firme,reached=li>=FIRME;
    return `<div class="ballot"><span class="state ${reached&&p.st==='firme'?'st-done':st[1]}">${reached&&p.st==='firme'?'Firme raggiunte! Va al Consiglio':st[0]}</span><p class="h5">${esc(p.t)}</p><p class="ptext">${esc(p.x)}</p><p class="meta">Da uno studente di ${LBL[p.cls]||'?'} · ${day(p.at)}</p>
    <div><span class="bl"><b>Firme del liceo</b><span>${li} su ${FIRME}</span></span><span class="bt"><i style="width:${Math.min(100,li*100/FIRME)}%"></i></span>${ss.length>li?`<p class="meta" style="margin-top:6px">Più ${ss.length-li} ${ss.length-li===1?'firma':'firme'} dalle medie.</p>`:''}</div>
    ${mine?'<p class="voted">Hai firmato ✓</p>':(p.st==='firme'?(user&&cls?`<button class="btn" data-sign="${p.id}">Firma</button>`:(user?'<button class="btn" data-pickcls>Scegli la classe per firmare</button>':'<button class="btn" data-login>Accedi per firmare</button>')):'')}
    ${admin?`<div class="adm"><select data-st="${p.id}">${Object.entries(ST).map(([k,v])=>`<option value="${k}"${p.st===k?' selected':''}>${v[0]}</option>`).join('')}</select><button class="btn sm red" data-delp="${p.id}">Elimina</button></div>`:''}</div>`}).join('');
}
$('propForm').addEventListener('submit',async e=>{e.preventDefault();const f=e.target,t=f.t.value.trim(),x=f.x.value.trim();
  if(t.length<5||x.length<10)return toast('Scrivi un titolo e qualche riga di spiegazione.');
  if(!confirm('Pubblichi la proposta? La vedranno tutti, con la tua classe ma senza il tuo nome.'))return;
  f.querySelector('button').disabled=true;
  try{await addDoc(collection(db,'proposals'),{t,x,cls,by:user.uid,at:serverTimestamp(),st:'firme'});f.reset();toast('Proposta pubblicata! Ora falla firmare.')}catch(er){fail(er)}f.querySelector('button').disabled=false});
