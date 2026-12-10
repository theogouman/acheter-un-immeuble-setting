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
// Valeurs exactes du menu « Statut » (colonne R, liste!F2:F6).
export const STATUTS = ['À appeler', "N'a pas décroché", 'Indisponible pour échanger', 'Numéro incorrect', 'Enrichi'];
// Nom d'onglet entre apostrophes (il contient des espaces).
export const tab = () => `'${String(process.env.SHEET_TAB || '').replace(/'/g, "''")}'`;
export const cell = (r, i) => String(r?.[i] ?? '').trim();

// Couleur de fond de la ligne (A à R) selon le statut, reprise des couleurs déjà utilisées dans le Sheet.
const hex = (h) => ({ red: parseInt(h.slice(0, 2), 16) / 255, green: parseInt(h.slice(2, 4), 16) / 255, blue: parseInt(h.slice(4, 6), 16) / 255 });
const COLORS = {
  'À appeler': 'ffffff',
  "N'a pas décroché": 'e06666',
  'Indisponible pour échanger': 'f9cb9c',
  'Numéro incorrect': 'e06666',
  Enrichi: 'b6d7a8',
};
let tabGid;
/** Colore la ligne ; une erreur ici est journalisée sans faire échouer l'enregistrement déjà écrit. */
export async function colorRow(row, statut) {
  if (!COLORS[statut]) return;
  try {
    const api = sheets().spreadsheets;
    if (tabGid == null) {
      const r = await api.get({ spreadsheetId: sheetId(), fields: 'sheets.properties(sheetId,title)' });
      const name = String(process.env.SHEET_TAB || '');
      tabGid = r.data.sheets.find((s) => s.properties.title === name)?.properties.sheetId;
      if (tabGid == null) throw new Error('Onglet introuvable : ' + name);
    }
    await api.batchUpdate({
      spreadsheetId: sheetId(),
      requestBody: { requests: [{ repeatCell: {
        range: { sheetId: tabGid, startRowIndex: row - 1, endRowIndex: row, startColumnIndex: 0, endColumnIndex: 18 },
        cell: { userEnteredFormat: { backgroundColor: hex(COLORS[statut]) } },
        fields: 'userEnteredFormat.backgroundColor',
      } }] },
    });
  } catch (e) {
    console.error('Couleur de ligne non appliquée', e);
  }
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

export const joinComment = (prev, add) => [prev, add].filter(Boolean).join('\n\n');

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
