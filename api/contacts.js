import { sheets, sheetId, tab, cell, sendError, onlyMethod, STATUTS } from '../lib/sheets.js';

export default async function handler(req, res) {
  if (!onlyMethod(req, res, 'GET')) return;
  try {
    const r = await sheets().spreadsheets.values.get({ spreadsheetId: sheetId(), range: `${tab()}!A1:R` });
    const rows = r.data.values || [];
    const contacts = rows.slice(1).map((v, i) => {
      const s = cell(v, 17);
      return {
        row: i + 2,
        date: cell(v, 0), tel: cell(v, 1), email: cell(v, 2), nom: cell(v, 3), prenom: cell(v, 4),
        produit: cell(v, 5), montant: cell(v, 6), ville: cell(v, 7), prio: cell(v, 8), setter: cell(v, 9),
        comment: cell(v, 16), statut: STATUTS.includes(s) ? s : 'À appeler',
      };
    }).filter((c) => c.nom || c.prenom);
    res.status(200).json({ contacts, readAt: new Date().toISOString() });
  } catch (e) {
    sendError(res, e);
  }
}
