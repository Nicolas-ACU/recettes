/* Chiffrement du livre : AES-256-GCM, clés tirées des codes personnels par PBKDF2. Le code ne quitte jamais l'appareil. */
(function (racine) {
'use strict';
const S = globalThis.crypto.subtle, TE = new TextEncoder(), TD = new TextDecoder(), ITER = 600000, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
const oct = t => Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0));
const hasard = n => globalThis.crypto.getRandomValues(new Uint8Array(n));
const cle = k => S.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function ferme(k, u) { const iv = hasard(12), c = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, await cle(k), u)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; }
const ouvre = async (k, u) => new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, await cle(k), u.subarray(12)));
const fermeJ = async (k, o) => b64(await ferme(k, TE.encode(JSON.stringify(o))));
const ouvreJ = async (k, t) => JSON.parse(TD.decode(await ouvre(k, oct(t))));
function nouveauCode() { let s = ''; while (s.length < 12) for (const x of hasard(24)) if (x < 248 && s.length < 12) s += ABC[x % 31]; return s.match(/.{4}/g).join('-'); }
const netCode = c => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
async function derive(code, sel, iter) { const m = await S.importKey('raw', TE.encode(netCode(code)), 'PBKDF2', false, ['deriveBits']); return new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: oct(sel), iterations: iter }, m, 256)); }
/* Une « porte » par personne : la clé du livre, enfermée avec son code. */
async function entre(env, kek) {
  for (const p of env.portes) { let moi; try { moi = await ouvreJ(kek, p); } catch (e) { continue; } moi.k = oct(moi.k); if (moi.ka) moi.ka = oct(moi.ka); return { moi, data: await ouvreJ(moi.k, env.d) }; }
  return null;
}
async function scelle(env, k, ka, personnes, data) {
  env.portes = []; for (const p of personnes) env.portes.push(await fermeJ(oct(p.kek), { id: p.id, nom: p.nom, admin: !!p.admin, k: b64(k), ...(p.admin ? { ka: b64(ka) } : {}) }));
  env.coffre = await fermeJ(ka, { personnes }); env.d = await fermeJ(k, data); return env;
}
const API = { ITER, b64, oct, hasard, ferme, ouvre, fermeJ, ouvreJ, nouveauCode, netCode, derive, entre, scelle };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else racine.Coffre = API;
})(typeof self !== 'undefined' ? self : this);
