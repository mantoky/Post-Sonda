# Post-Sonda

Pacote estático do app Post Sonda, separado em versão Mobile/PWA e Desktop.

## Estrutura

- `mobile/`: versão PWA para iOS e Android.
- `desktop/`: versão separada para uso em telas grandes.
- `shared/`: dados de manutenção, exemplos de importação e Firebase.
- `firestore.rules`: regra Firestore com acesso somente autenticado.
- `netlify.toml`: publicação Netlify usando a raiz deste pack.

## Firebase

Projeto configurado: `post-sonda`.

Antes de usar sincronização remota:

1. No Firebase Console, habilite Authentication > Sign-in method > Anonymous.
2. Publique as regras:

```powershell
firebase deploy --only firestore:rules
```

O app segue funcionando local/offline se Firebase não estiver disponível.

## Netlify

Publicar a pasta `post-sonda-pack`:

```powershell
netlify deploy --dir .
netlify deploy --prod --dir .
```

Site criado:

```text
Site ID: 20c0b5fe-c7b2-4c6c-b902-83616bb03fd2
Produção: https://post-sonda.netlify.app
Admin: https://app.netlify.com/projects/post-sonda
Preview validado: https://6a33548c2f463b90b27d86a2--post-sonda.netlify.app
Deploy produção validado: 6a3354c4037ba0d0afca80c8
```

## GitHub

Repositório informado:

```text
https://github.com/mantoky/Post-Sonda.git
```

Comandos sugeridos dentro desta pasta:

```powershell
git init
git add .
git commit -m "Prepare Post Sonda mobile and desktop pack"
git branch -M main
git remote add origin https://github.com/mantoky/Post-Sonda.git
git push -u origin main
```

## Exclusão de dados

Exclusões de relatório, modelo e foto pedem senha administrativa. A senha não é exibida na interface; o app compara hash SHA-256 no cliente.

## Rollback

Antes de produção, salve o deploy id retornado pelo Netlify. Para restaurar:

```powershell
netlify api restoreSiteDeploy --data '{"site_id":"SITE_ID","deploy_id":"DEPLOY_ID"}'
```

Restore da versão publicada em 2026-06-18:

```powershell
netlify api restoreSiteDeploy --data '{"site_id":"20c0b5fe-c7b2-4c6c-b902-83616bb03fd2","deploy_id":"6a3354c4037ba0d0afca80c8"}'
```
