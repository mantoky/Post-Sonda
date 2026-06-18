# Deploy e Restore

Data do pacote: 2026-06-18.

## Deploy publicado

- Site ID: `20c0b5fe-c7b2-4c6c-b902-83616bb03fd2`
- Produção: `https://post-sonda.netlify.app`
- Admin Netlify: `https://app.netlify.com/projects/post-sonda`
- Preview validado: `https://6a33548c2f463b90b27d86a2--post-sonda.netlify.app`
- Deploy produção validado: `6a3354c4037ba0d0afca80c8`
- Firebase project: `post-sonda`
- Firestore rules: publicadas em 2026-06-18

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

Restore direto da versão publicada:

```powershell
netlify api restoreSiteDeploy --data '{"site_id":"20c0b5fe-c7b2-4c6c-b902-83616bb03fd2","deploy_id":"6a3354c4037ba0d0afca80c8"}'
```
