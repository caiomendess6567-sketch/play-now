# Play Now — como rodar no seu computador

## Requisitos
- Node.js 20 ou mais novo (recomendo instalar com nvm)
- ou Bun, se preferir

## Passos
```sh
npm install
npm run dev
```
Abra a URL que aparece no terminal (normalmente http://localhost:5173).

Outros comandos úteis:
```sh
npm run build     # gera a versão de produção em dist/
npm run preview   # roda a versão de produção
npm run test      # roda os 66 testes
npm run lint      # checagem de código
```

## O que já vem incluído
- Todo o código-fonte (React + TanStack Start + TypeScript + Tailwind).
- Todas as imagens, capas, avatares, logotipos e o vídeo de abertura estão na
  pasta `src/assets` — não há mais dependência de arquivos hospedados fora do
  projeto, então o pacote funciona offline.

## Observações
- A parte de Xbox Cloud Gaming (`src/services/xbox` e `src/lib/xcloud`) vem do
  projeto XStreaming, sob licença AGPL-3.0 — veja `THIRD_PARTY_NOTICES.md`.
- Para usar o Xbox Cloud Gaming é preciso entrar com a sua conta Microsoft
  (código de dispositivo) e ter uma assinatura Game Pass Ultimate ativa.
- A transmissão de vídeo usa UDP; em algumas redes (corporativas, CGNAT,
  alguns roteadores) a conexão de vídeo não completa.
