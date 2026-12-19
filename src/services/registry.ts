// Catalogue of services and extensions. Statuses here come from each service's official
// documentation (see `sources`); runtime state (account linked, key configured) is computed
// in the UI from the profile and getIntegrationStatus().
import geforceNowLogo from "@/assets/logos/geforce-now.svg";
import nebulaLogo from "@/assets/logos/nebula.png";
import steamLogo from "@/assets/logos/steam.svg";
import xboxCloudLogo from "@/assets/logos/xbox-cloud-gaming.png";
import youtubeLogo from "@/assets/logos/youtube.svg";
import type { ServiceCategory, ServiceDefinition, ServiceId } from "./types";

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  nuvem: "Jogos na nuvem",
  lojas: "Lojas e bibliotecas",
  video: "Vídeo",
  ferramentas: "Ferramentas",
};

export const SERVICES: ServiceDefinition[] = [
  {
    id: "steam",
    name: "Steam",
    category: "lojas",
    tagline: "Sua biblioteca de PC, tempo de jogo e conquistas.",
    description:
      "Conecte sua conta pelo login oficial da Steam. O Play Now lê sua biblioteca, os jogos recentes, o tempo de jogo e as conquistas pela Steam Web API, e abre os jogos pelo aplicativo Steam instalado no computador.",
    logo: steamLogo,
    logoKind: "mark",
    tint: "oklch(0.3 0.06 255)",
    website: "https://store.steampowered.com",
    openUrl: "steam://open/games",
    openLabel: "Abrir o aplicativo Steam",
    account: {
      kind: "steam-openid",
      note: "Login oficial da Steam (OpenID). O Play Now recebe apenas o seu ID público da Steam — nunca a sua senha.",
    },
    capabilities: [
      { id: "perfil", label: "Informações de perfil", availability: "api-chave", detail: "Nome, foto e status, pela Steam Web API (GetPlayerSummaries)." },
      { id: "biblioteca", label: "Biblioteca de jogos", availability: "api-chave", detail: "Exige que “Detalhes do jogo” esteja público nas configurações de privacidade da Steam." },
      { id: "recentes", label: "Jogos recentes", availability: "api-chave", detail: "Jogos das últimas duas semanas (GetRecentlyPlayedGames)." },
      { id: "tempo", label: "Tempo de jogo", availability: "api-chave", detail: "Total e últimas duas semanas, por jogo." },
      { id: "conquistas", label: "Conquistas", availability: "api-chave", detail: "Conquistas desbloqueadas por jogo, quando o jogo tem conquistas Steam." },
      { id: "iniciar", label: "Iniciar jogos neste PC", availability: "abertura", detail: "Pelo protocolo oficial steam://, com o aplicativo Steam instalado." },
      { id: "loja", label: "Dados da loja e multijogador local", availability: "publico", detail: "Descrição, imagens e categorias (como tela dividida) vêm da loja pública." },
      { id: "instalar", label: "Instalação de jogos", availability: "em-breve", detail: "Em breve." },
    ],
    compatibility: [
      "Funciona em qualquer navegador para ler os dados da conta.",
      "Para iniciar jogos, o aplicativo Steam precisa estar instalado neste computador.",
      "Perfis privados não liberam biblioteca nem conquistas — isso é uma regra da Steam.",
    ],
    sources: [
      { label: "Steam Web API — documentação", url: "https://developer.valvesoftware.com/wiki/Steam_Web_API" },
      { label: "Login pela Steam (OpenID)", url: "https://steamcommunity.com/dev" },
      { label: "Steam Browser Protocol", url: "https://developer.valvesoftware.com/wiki/Steam_browser_protocol" },
    ],
  },
  {
    id: "xbox-cloud",
    name: "Xbox Cloud Gaming",
    category: "nuvem",
    tagline: "Jogue o Game Pass na nuvem dentro do Play Now.",
    description:
      "Entre com sua conta Microsoft pelo login oficial e jogue os jogos do Game Pass na nuvem sem sair do Play Now: o vídeo chega direto ao nosso player, com seus controles e multijogador local com dois controles nos jogos compatíveis. A conexão segue o protocolo usado pelo projeto de código aberto XStreaming (AGPL-3.0).",
    logo: xboxCloudLogo,
    logoKind: "wordmark",
    tint: "oklch(0.24 0.05 145)",
    website: "https://www.xbox.com/pt-BR/cloud-gaming",
    account: {
      kind: "microsoft",
      note: "Login oficial da Microsoft por código (microsoft.com/link). O Play Now nunca vê sua senha; o acesso fica salvo só neste navegador e você pode sair quando quiser.",
    },
    capabilities: [
      { id: "jogar", label: "Jogar na nuvem dentro do Play Now", availability: "api", detail: "Fila, sessão e vídeo pelo serviço oficial de streaming do Xbox, em tela cheia." },
      { id: "catalogo", label: "Catálogo de jogos na nuvem", availability: "publico", detail: "Lista pública oficial do Game Pass na nuvem (Brasil), com capas e artes oficiais." },
      { id: "coop", label: "Multijogador local (2 controles)", availability: "api", detail: "Segundo controle como Jogador 2, nos jogos com co-op local confirmado." },
      { id: "controles", label: "Controles e vibração", availability: "api", detail: "Controles Xbox e PlayStation; vibração quando o navegador permite." },
      { id: "conquistas", label: "Conquistas e tempo de jogo", availability: "sem-api", detail: "A Microsoft só libera esses dados a parceiros Xbox registrados." },
    ],
    compatibility: [
      "Exige assinatura Game Pass com jogos na nuvem e um país atendido pelo Xbox Cloud Gaming.",
      "Chrome ou Edge recomendados; conexão de 20 Mbps ou mais.",
      "Jogos que pedem um segundo perfil Xbox não aceitam o Jogador 2 pela nuvem.",
    ],
    sources: [
      { label: "Xbox Cloud Gaming", url: "https://www.xbox.com/pt-BR/cloud-gaming" },
      { label: "XStreaming (código aberto, AGPL-3.0)", url: "https://github.com/Geocld/XStreaming" },
    ],
  },
  {
    id: "geforce-now",
    name: "NVIDIA GeForce NOW",
    category: "nuvem",
    tagline: "Jogue a sua biblioteca de PC em servidores na nuvem.",
    description:
      "Abra o GeForce NOW oficial e consulte quais jogos são compatíveis. A NVIDIA não oferece API pública de conta; a compatibilidade vem da lista pública de jogos suportados que a própria NVIDIA publica.",
    logo: geforceNowLogo,
    logoKind: "wordmark",
    tint: "oklch(0.2 0.02 130)",
    website: "https://www.nvidia.com/pt-br/geforce-now/",
    openUrl: "https://play.geforcenow.com",
    openLabel: "Abrir GeForce NOW",
    account: {
      kind: "none",
      note: "A NVIDIA não disponibiliza login nem API de conta para aplicativos de terceiros. A sincronização de bibliotecas (Steam, Epic, Ubisoft) é feita dentro do próprio GeForce NOW.",
    },
    extension: { kind: "atalho", label: "Ativar atalho no Play Now", note: "Adiciona o GeForce NOW à sua tela inicial. Abre o site oficial — não conecta a sua conta." },
    capabilities: [
      { id: "abrir", label: "Jogar na nuvem", availability: "abertura", detail: "Abre play.geforcenow.com." },
      { id: "compat", label: "Compatibilidade de jogos", availability: "publico", detail: "Consulta a lista pública de jogos suportados publicada pela NVIDIA." },
      { id: "biblioteca", label: "Biblioteca sincronizada", availability: "sem-api", detail: "Sem API pública; feita dentro do GeForce NOW." },
      { id: "historico", label: "Histórico de sessões", availability: "sem-api", detail: "Sem API pública." },
    ],
    compatibility: ["Chrome ou Edge no Windows.", "Você precisa possuir o jogo na loja de origem (por exemplo, Steam)."],
    sources: [
      { label: "GeForce NOW — jogos suportados", url: "https://www.nvidia.com/pt-br/geforce-now/games/" },
      { label: "GeForce NOW no navegador", url: "https://play.geforcenow.com" },
    ],
  },
  {
    id: "nebula",
    name: "Nebula",
    category: "nuvem",
    tagline: "Jogos de PC por streaming em qualquer dispositivo.",
    description:
      "Nebula é um serviço de jogos na nuvem com aplicativos para Windows, macOS e Android. Não há API pública nem login para terceiros; o Play Now oferece o acesso ao site oficial.",
    logo: nebulaLogo,
    logoKind: "mark",
    tint: "oklch(0.32 0.12 285)",
    website: "https://www.nebula.my",
    openUrl: "https://www.nebula.my",
    openLabel: "Abrir site da Nebula",
    account: { kind: "none", note: "A Nebula não publica API nem login para aplicativos de terceiros." },
    extension: { kind: "atalho", label: "Ativar atalho no Play Now", note: "Adiciona a Nebula à sua tela inicial. Abre o site oficial — não conecta a sua conta." },
    capabilities: [
      { id: "abrir", label: "Acessar o serviço", availability: "abertura", detail: "Site oficial e aplicativos da Nebula." },
      { id: "catalogo", label: "Catálogo de jogos", availability: "sem-api", detail: "Sem API pública." },
      { id: "conta", label: "Status da conta e jogos recentes", availability: "sem-api", detail: "Sem API pública." },
    ],
    compatibility: ["Aplicativos oficiais para Windows, macOS e Android.", "Disponibilidade e planos variam por região."],
    sources: [{ label: "Nebula — site oficial", url: "https://www.nebula.my" }],
  },
  {
    id: "youtube",
    name: "YouTube",
    category: "video",
    tagline: "Pesquise, entre em canais e assista em tela cheia.",
    description:
      "O YouTube dentro do Play Now: página inicial por categorias, busca, canais e vídeos relacionados, com o player oficial do YouTube em tela cheia. Não precisa de chave nem de conta para assistir.",
    logo: youtubeLogo,
    logoKind: "mark",
    tint: "oklch(0.24 0.02 25)",
    website: "https://www.youtube.com",
    account: {
      kind: "none",
      note: "O YouTube não permite entrar na conta Google dentro de outros aplicativos, então inscrições e histórico não aparecem aqui.",
    },
    capabilities: [
      { id: "player", label: "Assistir vídeos", availability: "publico", detail: "Player oficial do YouTube, em tela cheia." },
      { id: "busca", label: "Pesquisar vídeos e canais", availability: "publico", detail: "Resultados do próprio YouTube, com carregamento contínuo." },
      { id: "canais", label: "Canais", availability: "publico", detail: "Vídeos do canal, foto e capa." },
      { id: "conta", label: "Login, inscrições e histórico", availability: "sem-api", detail: "O Google bloqueia o login dentro de outros sites." },
    ],
    compatibility: ["Qualquer navegador moderno.", "Alguns vídeos não permitem reprodução fora do YouTube — o player avisa quando isso acontece."],
    sources: [{ label: "YouTube IFrame Player API", url: "https://developers.google.com/youtube/iframe_api_reference" }],
  },
];

export function getService(id: string): ServiceDefinition | undefined {
  return SERVICES.find((s) => s.id === id);
}

export function isServiceId(id: string): id is ServiceId {
  return SERVICES.some((s) => s.id === id);
}
