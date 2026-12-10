import crypto from 'node:crypto';
import { google } from 'googleapis';

let client;
export function sheets() {
  if (!client) {
    const auth = new google.auth.JWT({
      email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      key: (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    client = google.sheets({ version: 'v4', auth });
  }
  return client;
}

export const sheetId = () => process.env.SHEET_ID;
// Nom d'onglet entre apostrophes (il contient des espaces).
export const tab = () => `'${String(process.env.SHEET_TAB || '').replace(/'/g, "''")}'`;
export const cell = (r, i) => String(r?.[i] ?? '').trim();

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
/** Vérifie l'en-tête x-access-code. Renvoie false (et répond 401) si le code est faux. */
export function checkCode(req, res) {
  const expected = process.env.ACCESS_CODE || '';
  const got = String(req.headers['x-access-code'] || '');
  const ok = expected.length > 0 && crypto.timingSafeEqual(sha(got), sha(expected));
  if (!ok) res.status(401).json({ error: "Code d'accès incorrect." });
  return ok;
}

/** Valide { row, email, prenom } et vérifie que la ligne du Sheet correspond toujours. */
export async function readCheckedRow(body, res) {
  const row = body?.row;
  if (!Number.isInteger(row) || row < 2) {
    res.status(400).json({ error: 'Numéro de ligne invalide.' });
    return null;
  }
  const r = await sheets().spreadsheets.values.get({
    spreadsheetId: sheetId(),
    range: `${tab()}!A${row}:Q${row}`,
  });
  const cur = r.data.values?.[0] || [];
  if (cell(cur, 2) !== String(body.email ?? '').trim() || cell(cur, 4) !== String(body.prenom ?? '').trim()) {
    res.status(409).json({ error: "Cette ligne a changé dans le Sheet. Recharge la file avant d'enregistrer." });
    return null;
  }
  return cur;
}

export const joinComment = (prev, add) => [prev, add].filter(Boolean).join(' | ');

/** Traduit une erreur Google en réponse JSON lisible. */
export function sendError(res, e) {
  console.error(e);
  const status = Number(e?.status || e?.code || e?.response?.status) || 0;
  const detail = String(e?.response?.data?.error?.message || e?.message || '').slice(0, 200);
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || !process.env.GOOGLE_PRIVATE_KEY || !process.env.SHEET_ID || !process.env.SHEET_TAB)
    return res.status(500).json({ error: 'Configuration incomplète : une variable d\'environnement manque sur Vercel.' });
  if (status === 403)
    return res.status(403).json({ error: 'Le compte de service n\'a pas accès au Sheet. Partage-le avec lui en Éditeur.' });
  if (status === 404)
    return res.status(404).json({ error: 'Sheet introuvable. Vérifie SHEET_ID.' });
  if (status === 400)
    return res.status(400).json({ error: 'Google Sheets a refusé l\'opération : ' + detail });
  return res.status(502).json({ error: 'Google Sheets ne répond pas correctement. Réessaie dans un moment.' });
}

export function onlyMethod(req, res, method) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === method) return true;
  res.setHeader('Allow', method);
  res.status(405).json({ error: 'Méthode non autorisée.' });
  return false;
}
