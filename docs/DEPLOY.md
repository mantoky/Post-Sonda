# Deploy e Restore

Data do pacote: 2026-06-18.

## Checklist antes de publicar

- Validar `mobile/` em Android e iOS por HTTPS.
- Validar `desktop/` em navegador desktop.
- Habilitar Firebase Authentication Anonymous.
- Publicar `firestore.rules`.
- Fazer primeiro um deploy draft no Netlify.

## Draft deploy

```powershell
cd "C:\Users\robso\OneDrive\Documentos\New project\post-sonda-pack"
netlify deploy --dir .
```

## Produção

```powershell
netlify deploy --prod --dir .
```

## GitHub

```powershell
git init
git add .
git commit -m "Prepare Post Sonda mobile and desktop pack"
git branch -M main
git remote add origin https://github.com/mantoky/Post-Sonda.git
git push -u origin main
```

## Restore

Guarde o `site_id` e `deploy_id` do Netlify após o primeiro deploy validado.

```powershell
netlify api restoreSiteDeploy --data '{"site_id":"SITE_ID","deploy_id":"DEPLOY_ID"}'
```
