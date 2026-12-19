// Entertainment services for the "Mídia" tab. Only services verified to open INSIDE Play Now are
// listed (embedded in the in-app full-screen stage). Services that refuse embedding (Netflix,
// Prime Video, Max, Apple TV, Crunchyroll, Google Play, Dailymotion, Globoplay…) are left out.
import fastLogo from "@/assets/logos/fast.png";
import archiveLogo from "@/assets/logos/internet-archive.svg";
import disneyLogo from "@/assets/logos/disney-plus.svg";
import kickLogo from "@/assets/logos/kick.svg";
import lookeLogo from "@/assets/logos/looke.svg";
import plutoLogo from "@/assets/logos/pluto-tv.svg";
import youtubeLogo from "@/assets/logos/youtube.svg";
import fastArt from "@/assets/promotions/fast.jpg";
import archiveArt from "@/assets/promotions/internet-archive-films.jpg";
import disneyArt from "@/assets/promotions/disney-plus.jpg";
import kickArt from "@/assets/promotions/kick.png";
import lookeArt from "@/assets/promotions/looke.jpg";
import plutoArt from "@/assets/promotions/pluto-tv.jpg";
import youtubeArt from "@/assets/promotions/youtube.png";

export type MediaAppId =
  | "youtube"
  | "disney-plus"
  | "pluto-tv"
  | "kick"
  | "looke"
  | "internet-archive-filmes"
  | "fast";

/** The five services verified in Etapa 2. Etapa 3 may add at most three more, each tested in the stage. */
export const VERIFIED_MEDIA_IDS: MediaAppId[] = ["youtube", "disney-plus", "pluto-tv", "kick", "looke"];
export const MAX_NEW_MEDIA = 3;

export interface MediaApp {
  id: MediaAppId;
  name: string;
  category: string;
  description: string;
  /** Brand tint (oklch) used for the tile and the background glow. */
  tint: string;
  logo: string;
  art: string;
  /** "youtube" = Play Now's own YouTube client; "embed" = the official site inside the stage. */
  kind: "youtube" | "embed";
  url?: string;
  /** What the service itself requires (account, subscription, region). */
  note: string;
  /** Dark-coloured logo: shown in white on dark tiles. */
  lightLogo?: boolean;
}

export const MEDIA_APPS: MediaApp[] = [
  {
    id: "youtube",
    name: "YouTube",
    category: "Vídeos",
    description: "Pesquise, entre em canais e assista com o player oficial do YouTube, em tela cheia.",
    tint: "oklch(0.45 0.17 27)",
    logo: youtubeLogo,
    art: youtubeArt,
    kind: "youtube",
    note: "Gratuito. O YouTube não permite login de conta dentro de outros aplicativos.",
  },
  {
    id: "disney-plus",
    name: "Disney+",
    category: "Filmes e séries",
    description: "Disney, Pixar, Marvel, Star Wars e National Geographic no site oficial.",
    tint: "oklch(0.3 0.12 262)",
    logo: disneyLogo,
    art: disneyArt,
    kind: "embed",
    url: "https://www.disneyplus.com/pt-br",
    lightLogo: true,
    note: "Requer assinatura Disney+. Login e reprodução são feitos pela própria Disney.",
  },
  {
    id: "pluto-tv",
    name: "Pluto TV",
    category: "TV ao vivo grátis",
    description: "Centenas de canais ao vivo e filmes sob demanda, de graça.",
    tint: "oklch(0.3 0.08 300)",
    logo: plutoLogo,
    art: plutoArt,
    kind: "embed",
    url: "https://pluto.tv/br/live-tv",
    note: "Gratuito, sem conta.",
  },
  {
    id: "kick",
    name: "Kick",
    category: "Transmissões ao vivo",
    description: "Lives de jogos, e-sports e criadores no site oficial do Kick.",
    tint: "oklch(0.28 0.08 145)",
    logo: kickLogo,
    art: kickArt,
    kind: "embed",
    url: "https://kick.com/",
    note: "Assistir é gratuito; login opcional pelo próprio Kick.",
  },
  {
    id: "looke",
    name: "Looke",
    category: "Filmes e séries",
    description: "Plataforma brasileira de filmes, séries e aluguel de lançamentos.",
    tint: "oklch(0.3 0.09 25)",
    logo: lookeLogo,
    art: lookeArt,
    kind: "embed",
    url: "https://www.looke.com.br/",
    lightLogo: true,
    note: "Catálogo grátis e pago; login e pagamentos pela própria Looke.",
  },
  {
    // Tested inside the stage: the collection page opens and a public-domain film plays in the embed.
    id: "internet-archive-filmes",
    name: "Internet Archive Filmes",
    category: "Filmes clássicos grátis",
    description: "Milhares de filmes clássicos, curtas e cinema mudo em domínio público, da biblioteca sem fins lucrativos Internet Archive.",
    tint: "oklch(0.3 0.02 70)",
    logo: archiveLogo,
    art: archiveArt,
    kind: "embed",
    url: "https://archive.org/details/feature_films",
    lightLogo: true,
    note: "Gratuito, sem conta. Acervo em domínio público mantido pelo Internet Archive.",
  },
  {
    // Tested inside the stage: the official Netflix FAST test runs and shows the real speed.
    id: "fast",
    name: "FAST — Teste de conexão",
    category: "Teste de internet",
    description: "Meça a velocidade da sua internet antes de jogar na nuvem ou assistir em alta qualidade.",
    tint: "oklch(0.32 0.13 25)",
    logo: fastLogo,
    art: fastArt,
    kind: "embed",
    url: "https://fast.com/pt/",
    lightLogo: true,
    note: "Gratuito, sem conta. Serviço oficial da Netflix; o Xbox Cloud Gaming recomenda 20 Mbps ou mais.",
  },
];

export function getMediaApp(id: string): MediaApp | undefined {
  return MEDIA_APPS.find((a) => a.id === id);
}
