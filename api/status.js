import { sheets, sheetId, tab, cell, readCheckedRow, joinComment, sendError, onlyMethod, colorRow } from '../lib/sheets.js';

// Issues rapides d'un appel : statut écrit en R, ligne ajoutée au commentaire en Q.
const LINES = {
  "N'a pas décroché": (d) => `Appel du ${d} :\n• Le prospect n'a pas décroché.`,
  'Indisponible pour échanger': (d) => `Appel du ${d} :\n• Le prospect n'était pas disponible pour échanger.`,
  'Numéro incorrect': (d) => `Appel du ${d} :\n• Le numéro est incorrect.`,
};
const parisDate = () =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date());

export default async function handler(req, res) {
  if (!onlyMethod(req, res, 'POST')) return;
  const body = req.body || {};
  const line = LINES[body.statut];
  if (!line) return res.status(400).json({ error: 'Statut invalide.' });
  try {
    const cur = await readCheckedRow(body, res);
    if (!cur) return;
    const comment = joinComment(cell(cur, 16), line(parisDate()));
    await sheets().spreadsheets.values.update({
      spreadsheetId: sheetId(),
      range: `${tab()}!Q${body.row}:R${body.row}`,
      valueInputOption: 'RAW',
      requestBody: { values: [[comment, body.statut]] },
    });
    await colorRow(body.row, body.statut);
    res.status(200).json({ ok: true, comment, statut: body.statut });
  } catch (e) {
    sendError(res, e);
  }
}
