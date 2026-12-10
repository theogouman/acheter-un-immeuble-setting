# Baromètre : guide d'appel

Page statique (`public/index.html`) et trois routes serverless Vercel (`api/`) qui lisent et écrivent le Google Sheet avec un compte de service.

## Mise en route

1. **Google Cloud Console** : crée un projet, active **Google Sheets API**, puis crée un **compte de service** (IAM › Comptes de service) et génère une **clé JSON** (onglet Clés › Ajouter une clé › JSON).
2. **Google Sheet** : partage-le avec l'email du compte de service (`client_email` dans le JSON) en **Éditeur**. Repasse ensuite l'accès général du Sheet en « Restreint ».
3. **Vercel** : importe ce repo GitHub (Add New › Project, preset « Other », aucune commande de build), puis renseigne les 5 variables d'environnement de `.env.example` :
   `GOOGLE_SERVICE_ACCOUNT_EMAIL` (`client_email`), `GOOGLE_PRIVATE_KEY` (`private_key`, colle-la telle quelle avec ses `\n`), `SHEET_ID`, `SHEET_TAB`, `ACCESS_CODE` (un code long, que tu choisis). Redéploie après avoir ajouté les variables.
4. **Setteuse** : envoie-lui l'URL Vercel et le code d'accès, par deux canaux différents.

En local : `npm install`, copie `.env.example` en `.env.local`, puis `vercel dev`. Pour tester les écritures, utilise l'ID d'une **copie** du Sheet.
