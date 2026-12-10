import { sheets, sheetId, tab, cell, checkCode, readCheckedRow, joinComment, sendError, onlyMethod } from '../lib/sheets.js';

const parisDate = () =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date());

export default async function handler(req, res) {
  if (!onlyMethod(req, res, 'POST') || !checkCode(req, res)) return;
  const body = req.body || {};
  try {
    const cur = await readCheckedRow(body, res);
    if (!cur) return;
    const comment = joinComment(cell(cur, 16), `Appel le ${parisDate()} sans réponse`);
    await sheets().spreadsheets.values.update({
      spreadsheetId: sheetId(),
      range: `${tab()}!Q${body.row}`,
      valueInputOption: 'RAW',
      requestBody: { values: [[comment]] },
    });
    res.status(200).json({ ok: true, comment });
  } catch (e) {
    sendError(res, e);
  }
}
