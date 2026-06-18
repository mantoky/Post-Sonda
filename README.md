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
