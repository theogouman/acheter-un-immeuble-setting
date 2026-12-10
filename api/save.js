import { sheets, sheetId, tab, cell, readCheckedRow, joinComment, sendError, onlyMethod, colorRow } from '../lib/sheets.js';

/**
 * Enregistre les réponses d'un appel. Appelée en continu (enregistrement automatique)
 * puis une dernière fois avec statut « Enrichi » quand l'appel est terminé.
 *
 * Corps : { row, email, prenom, values: [K..P], comment, base, written, statut? }
 * - values : null = ne pas toucher la cellule, "" = la vider.
 * - comment : le commentaire de CET appel.
 * - base / written : null au premier enregistrement de l'appel. Ensuite, base = Q avant l'appel,
 *   written = Q tel que ce même appel l'a écrit la dernière fois. Le segment de l'appel est
 *   remplacé, jamais ajouté deux fois ; l'ancien commentaire n'est jamais effacé.
 */
export default async function handler(req, res) {
  if (!onlyMethod(req, res, 'POST')) return;
  const body = req.body || {};
  const values = body.values;
  if (!Array.isArray(values) || values.length !== 6 || !values.every((v) => v === null || typeof v === 'string'))
    return res.status(400).json({ error: 'Réponses invalides.' });
  if (body.statut != null && body.statut !== 'Enrichi') return res.status(400).json({ error: 'Statut invalide.' });
  try {
    const cur = await readCheckedRow(body, res);
    if (!cur) return;
    const q = cell(cur, 16);
    let base = q;
    if (body.written != null) {
      if (q !== String(body.written).trim())
        return res.status(409).json({ error: 'Le commentaire de cette ligne a été modifié dans le Sheet entre-temps. Recharge la file.' });
      base = String(body.base ?? '').trim();
    }
    const comment = joinComment(base, String(body.comment ?? '').trim());
    const row = [...values, comment];
    if (body.statut) row.push(body.statut);
    await sheets().spreadsheets.values.update({
      spreadsheetId: sheetId(),
      range: `${tab()}!K${body.row}:${body.statut ? 'R' : 'Q'}${body.row}`,
      valueInputOption: 'RAW',
      requestBody: { values: [row] },
    });
    if (body.statut) await colorRow(body.row, body.statut);
    res.status(200).json({ ok: true, comment, base, statut: body.statut || null });
  } catch (e) {
    sendError(res, e);
  }
}
