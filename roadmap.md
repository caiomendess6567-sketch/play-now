# Play Now — Etapa 4 (import + refinamento)

## Instalação pelo navegador — Android e iPhone
- [x] Solicitar orientação horizontal no app instalado, com teste automatizado; iPhone depende da rotação manual quando o Safari não aplica a orientação
- [x] Manifesto e metadados para abrir em janela própria, sem alterar as telas ou a versão Windows
- [x] Gerar ícones oficiais e verificar manifesto, abertura por toque, criação e persistência de perfil em telas Android/iPhone simuladas; 23 testes automatizados passaram
- [ ] Instalação e sessão real em Android/iPhone — depende de publicação HTTPS e testes em aparelhos físicos com conta Microsoft e controle

- [x] Import Play Now source into this project; re-host all images/videos here
- [x] New opening video from Drive
- [x] User screen greeting: "Bem-vindo ao Play Now" first time, "Bem-vindo de volta, Nome, ao Play Now" after
- [ ] Refinement doc (SELECT+START menu, PS3 navigation, duplicate back buttons, compact controllers card, broken images, UniTV APK) — waiting on user confirmation to start

- [x] Varredura DeepPlay (relatório em Files: varredura-deepplay.md)
- [x] PS5-style animation on the user selection screen (entrance, focus ring/glow, zoom on choose, particles + light ribbons)
- [x] Etapa 5: re-imported source into this project, re-hosted all 88 images/videos, user screen remade like the PS5 "Welcome back" (spotlights, golden bokeh, Add user first, controller badge, Options menu, power menu, clock, Select hint)
- [ ] PS3 HEN final doc (quick menu, PS5 notifications, compact controllers, settings cleanup, back navigation, APK test, PKG) — not started; scope to confirm with user

## Waiting on the user
- [x] Etapa final: xCloud picture fixed (WebRTC offer layout like XStreaming) and tested on the user's account — video, sound, input, exit OK (RELATORIO-TESTES.md)
- [ ] Local co-op with two physical pads during a stream — needs the user's own controllers
- [ ] PS3 HEN build — native xCloud client not feasible (no WebRTC / H.264 hardware decode in PSL1GHT); waiting on the user's choice of the bridge alternative
- [ ] AGPL-3.0: if published for others, make the Xbox modules' source available (see THIRD_PARTY_NOTICES.md)

# Etapa Windows (19/11/2026)
- [x] Importar o projeto do Google Drive
- [ ] App Windows: Electron + servidor local embutido, ícone, instalador NSIS (Setup.exe), desinstalador
- [ ] Menu SELECT+START: sem "Tela cheia", + "Desligar Play Now", itens menores, "Jogados recentemente" (início e sessão)
- [ ] Sessão: troca de jogo pelo menu usa o encerramento existente; "Configurações de transmissão" reais
- [ ] Armazenamento real do disco (Windows); remover "Instalação de jogos"
- [ ] Perfil Microsoft/Xbox em Usuários e contas + página interna
- [ ] GeForce NOW dentro do app (navegador interno oficial) — estado real
- [ ] Aparência: novas opções reais + 20 planos de fundo novos
- [ ] Lembrete de pausa real (30/45/60/90/120/personalizado, encerramento automático com aviso)
- [ ] Teclado virtual para controle
- [ ] Notificações estilo PS5 + central de notificações
- [ ] Microsoft Store (preços reais + compra oficial no app)
- [ ] Desempenho da interface
- [ ] Testes + entrega do instalador em Files
## Aguardando o usuário
- [ ] Imagem do ícone oficial (uso provisório do ícone atual até chegar)
