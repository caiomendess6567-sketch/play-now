# Play Now — Relatório da correção da transmissão Xbox Cloud Gaming (16/11/2026)

## Causa real do erro "A conexão foi feita, mas o vídeo do jogo não chegou"
Comparando com o XStreaming (app Android `Geocld/XStreaming`, Desktop `Geocld/XStreamingDesktop` e o
player web `Geocld/XStreaming-player`, todos AGPL-3.0), a diferença decisiva estava na **ordem em que a
conexão WebRTC era montada**:

- Play Now (antes): transceptor de vídeo → áudio → canais de dados.
- XStreaming: canais de dados (input, chat, control, message) → áudio → vídeo.

Essa ordem define o layout da oferta SDP enviada ao Xbox. Com a ordem antiga o servidor conectava, mas
nunca entregava imagem. Confirmado com teste A/B na mesma conta e mesmo jogo: código antigo → erro;
código antigo + só a ordem corrigida → imagem aparece.

## Outras correções no módulo de transmissão (sem mexer no visual)
- Pedido de quadro-chave (`videoKeyframeRequested`) agora chega ao Xbox: antes era enviado antes do canal
  de controle abrir e se perdia. Agora vai na abertura do controle e a cada 5 s, como no XStreaming.
- Vídeo sempre mudo + áudio em elemento próprio (igual ao XStreaming): o navegador nunca segura a imagem
  por causa da política de reprodução automática; se o som for bloqueado, aparece "Ativar som".
- Candidatos de rede: prefixo `a=` removido, endereços Teredo convertidos para IPv4 (lógica do XStreaming
  Desktop), espera correta pela coleta dos endereços locais, erros do navegador registrados.
- Diagnóstico preciso quando não há imagem: rede/UDP, nenhum pacote de vídeo, vídeo não decodificado ou
  não exibido — cada caso com mensagem própria (antes era sempre a mesma).
- Status "Conectado" só aparece quando a conexão WebRTC realmente conecta; reconexão volta a "jogando".
- Navegador sem H.264 recebe aviso claro antes de pedir um console.

## Testes no computador (ambiente de testes, Chromium, conta do usuário, Mortal Kombat 1)
| Item | Resultado |
|---|---|
| Login Microsoft (código em microsoft.com/link) | OK |
| Assinatura / catálogo da conta | OK |
| Sessão iniciada (fila → autorização → console pronto) | OK |
| Primeiro quadro | OK, ~1 s após conectar |
| Imagem dentro do Play Now | OK, 2560×1440, ~30–60 fps contínuos por 60+ s |
| Áudio | OK — pacotes e energia de áudio medidos (não foi possível ouvir no ambiente de teste) |
| Comandos | OK — controle virtual: START e A avançaram a tela inicial e os menus do jogo |
| Sair da sessão | OK — "Voltar ao Play Now" encerra a sessão e volta para a página do jogo |
| Multiplayer local com 2 controles físicos | NÃO testado (sem controles físicos); lógica e testes automáticos inalterados |

Observação: o navegador do ambiente de testes não enxerga a placa de rede para WebRTC; foi usado um relé
local só para o teste. Isso não faz parte do app — no computador do usuário a conexão é direta.

## PS3 (Super Slim, HEN 4.93)
Nenhum teste no PS3 foi feito e nenhum PKG foi gerado. Motivos técnicos:
- O navegador do PS3 não tem WebRTC, e o Xbox Cloud Gaming só transmite por WebRTC (ICE + DTLS-SRTP +
  SCTP) com vídeo H.264 de 720p–1080p a 60 fps.
- Um app nativo (PSL1GHT) precisaria implementar toda essa pilha e decodificar H.264 em tempo real; o
  PSL1GHT não expõe o decodificador de vídeo por hardware do PS3, e decodificar por software no Cell não
  alcança essa resolução/taxa. Isso vale igualmente para PS3 Fat, Slim e Super Slim (mesmo processador).
- Alternativa viável: um aparelho "ponte" na mesma rede (PC, mini-PC ou TV box) roda o Play Now e
  retransmite para o PS3 em formato mais simples, com o controle do PS3 enviando comandos de volta.
  Exige um app PS3 próprio + o aparelho ponte, e terá mais atraso e menor qualidade.

## Independência da Lovable
O app não usa nenhum serviço da Lovable em funcionamento. Depende só da Microsoft/Xbox (login, sessão,
catálogo) e dos sites de mídia. Precisa de um pequeno servidor próprio (Node.js ou Cloudflare Workers no
plano gratuito) porque os servidores da Microsoft não aceitam chamadas diretas do navegador.
Nenhum serviço pago é necessário.

## Licença
Os módulos Xbox continuam sob AGPL-3.0 (ver THIRD_PARTY_NOTICES.md): se o Play Now for oferecido a
outras pessoas, o código-fonte desses módulos precisa ficar disponível para elas.
