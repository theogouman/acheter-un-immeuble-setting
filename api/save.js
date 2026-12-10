import { sheets, sheetId, tab, cell, readCheckedRow, joinComment, sendError, onlyMethod } from '../lib/sheets.js';

const STATUT = 'Enrichi';

export default async function handler(req, res) {
  if (!onlyMethod(req, res, 'POST')) return;
  const body = req.body || {};
  const values = body.values;
  if (!Array.isArray(values) || values.length !== 6 || !values.every((v) => v === null || typeof v === 'string'))
    return res.status(400).json({ error: 'Réponses invalides.' });
  try {
    const cur = await readCheckedRow(body, res);
    if (!cur) return;
    const comment = joinComment(cell(cur, 16), String(body.comment ?? '').trim());
    // Les null de K à P sont ignorés par l'API Sheets : ces cellules ne sont pas touchées.
    // Un appel enregistré passe la ligne en « Enrichi » (colonne R).
    await sheets().spreadsheets.values.update({
      spreadsheetId: sheetId(),
      range: `${tab()}!K${body.row}:R${body.row}`,
      valueInputOption: 'RAW',
      requestBody: { values: [[...values, comment, STATUT]] },
    });
    res.status(200).json({ ok: true, comment, statut: STATUT });
  } catch (e) {
    sendError(res, e);
  }
}
