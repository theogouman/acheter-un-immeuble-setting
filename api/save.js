import { sheets, sheetId, tab, cell, checkCode, readCheckedRow, joinComment, sendError, onlyMethod } from '../lib/sheets.js';

export default async function handler(req, res) {
  if (!onlyMethod(req, res, 'POST') || !checkCode(req, res)) return;
  const body = req.body || {};
  const values = body.values;
  if (!Array.isArray(values) || values.length !== 6 || !values.every((v) => v === null || typeof v === 'string'))
    return res.status(400).json({ error: 'Réponses invalides.' });
  try {
    const cur = await readCheckedRow(body, res);
    if (!cur) return;
    const comment = joinComment(cell(cur, 16), String(body.comment ?? '').trim());
    // Les null de K à P sont ignorés par l'API Sheets : ces cellules ne sont pas touchées.
    await sheets().spreadsheets.values.update({
      spreadsheetId: sheetId(),
      range: `${tab()}!K${body.row}:Q${body.row}`,
      valueInputOption: 'RAW',
      requestBody: { values: [[...values, comment]] },
    });
    res.status(200).json({ ok: true, comment });
  } catch (e) {
    sendError(res, e);
  }
}
