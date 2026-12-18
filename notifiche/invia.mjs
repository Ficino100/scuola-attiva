// Controllo automatico (GitHub Actions, gratis): se è stata aperta una votazione nuova,
// manda una notifica ai telefoni che l'hanno chiesta. Gira ogni 15 minuti di giorno.
import admin from 'firebase-admin';
const SITE = 'https://scuola-attiva-e-democratica.github.io/';
const LBL = {'1M':'1ª media','2M':'2ª media','3M':'3ª media','1L':'1ª liceo','2L':'2ª liceo','3L':'3ª liceo','4L':'4ª liceo','5L':'5ª liceo'};
if (!process.env.FIREBASE_SA) { console.log('Manca il segreto FIREBASE_SA: notifiche non ancora configurate.'); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
const db = admin.firestore();

const now = Date.now();
const polls = (await db.collection('polls').where('open', '==', true).get()).docs
  .filter(d => !d.get('notified') && d.get('closes') && d.get('closes').toMillis() > now);
if (!polls.length) { console.log('Nessuna votazione nuova.'); process.exit(0); }

const tokens = (await db.collection('tokens').get()).docs.map(d => ({ id: d.id, cls: d.get('cls') || null }));
console.log(`${polls.length} votazioni nuove, ${tokens.length} telefoni iscritti.`);
const dead = new Set();

for (const p of polls) {
  const classes = p.get('classes') || [];
  // Chi ha indicato la classe riceve solo le votazioni a cui può partecipare.
  const to = tokens.filter(t => !dead.has(t.id) && (!t.cls || classes.includes(t.cls))).map(t => t.id);
  const link = `${SITE}?p=${p.id}#votazioni`;
  const days = Math.max(1, Math.round((p.get('closes').toMillis() - now) / 864e5));
  const body = `${p.get('t')} · chiude tra ${days === 1 ? '1 giorno' : days + ' giorni'}`;
  let sent = 0;
  for (let i = 0; i < to.length; i += 500) {
    const chunk = to.slice(i, i + 500);
    const r = await admin.messaging().sendEachForMulticast({
      tokens: chunk,
      notification: { title: 'Si vota! 🗳️', body },
      data: { url: link },
      webpush: { fcmOptions: { link } },
    });
    sent += r.successCount;
    r.responses.forEach((x, j) => {
      const c = x.error && x.error.code;
      if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token' || c === 'messaging/invalid-argument') dead.add(chunk[j]);
    });
  }
  await p.ref.update({ notified: true });
  console.log(`«${p.get('t')}»: avvisati ${sent} telefoni.`);
}
// Telefoni che hanno disinstallato l'app o tolto il permesso: si tolgono dall'elenco.
await Promise.all([...dead].map(id => db.collection('tokens').doc(id).delete()));
if (dead.size) console.log(`Tolti ${dead.size} telefoni non più attivi.`);
process.exit(0);
