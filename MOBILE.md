# Play Now no Android e iPhone

Esta versão usa o mesmo Play Now pelo navegador, com ícone na tela inicial e abertura em janela própria quando o navegador oferece suporte. Não é um APK nem um aplicativo da App Store. A versão Windows permanece separada e inalterada.

## Instalar

Primeiro publique o projeto e abra o endereço público HTTPS no celular, fora da pré-visualização do editor.

- **Android (Chrome):** menu ⋮ → Adicionar à tela inicial → Instalar, se essa opção estiver disponível. O nome da opção varia conforme o navegador; em alguns casos ele oferece apenas um atalho.
- **iPhone (Safari):** Compartilhar → Adicionar à Tela de Início → mantenha “Abrir como App” ativado, se aparecer → Adicionar.

Depois abra pelo ícone Play Now. Não há necessidade de usar a pré-visualização da Lovable. O endereço publicado e os serviços oficiais precisam continuar disponíveis.

## Orientação horizontal

O aplicativo instalado solicita abertura na horizontal (paisagem). Navegadores compatíveis no Android podem aplicar essa orientação; uma aba comum ou um simples atalho pode ignorá-la. O Safari/iPhone não garante o bloqueio de orientação pelo manifesto: desative o bloqueio de rotação do iPhone e gire o aparelho para a horizontal. Não há rotação artificial da interface nem alteração do player para contornar essa limitação. A aplicação efetiva precisa ser verificada em aparelhos reais após publicar a atualização.

## Limites e preservação dos recursos

- Não há modo offline: login, catálogos e jogos na nuvem precisam de internet.
- Login Microsoft, transmissão, áudio, controles e multiplayer local não foram alterados por esta etapa.
- As funções exclusivas do Windows (armazenamento do computador, encerrar o executável, janelas de serviços) não se tornam recursos nativos do celular por instalar pelo navegador.
- Não foi acrescentado controle de jogo na tela. Os jogos continuam com os métodos de entrada já implementados; compatibilidade de controles depende do celular e navegador.
- O sistema pode suspender jogos ao bloquear a tela ou colocar o app em segundo plano.
- Perfis e preferências são locais ao aparelho e ao armazenamento do navegador. Não há sincronização automática com o Windows; apagar os dados do site pode removê-los.

## Validação antes de considerar concluído

Verificado nesta etapa: manifesto servido com sucesso, ícones PNG nos tamanhos 180/192/512, abertura e criação de perfil por toque, chegada à tela Jogos e perfil preservado após recarregar. Telas simuladas de 393×851 e 390×844, sem erros JavaScript observados nem transbordamento horizontal nessas telas. Passaram 23 testes automatizados, incluindo regras de sessão única, entrada multiplayer e ordem do player; isso não substitui uma partida real.

A instalação pelo ícone, persistência após fechar/reabrir, login Microsoft, transmissão real com imagem e som, controles e Local Co-op precisam ser testados em aparelhos Android e iPhone. Emulação de tela não comprova esses recursos. Não há garantia de funcionamento integral até esses testes.

Implementação orientada pela skill PWA, no escopo mínimo de instalação sem modo offline.