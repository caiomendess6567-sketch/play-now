// Preset profile pictures: square crops of official game key art (Steam store covers).
// Files live on the asset CDN; pointers are in src/assets/avatars/. Swap an entry to replace an avatar.

import a_kratos from "@/assets/avatars/kratos.jpg";
import a_atreus from "@/assets/avatars/atreus.jpg";
import a_ellie from "@/assets/avatars/ellie.jpg";
import a_ellie_part2 from "@/assets/avatars/ellie-part2.jpg";
import a_jin_sakai from "@/assets/avatars/jin-sakai.jpg";
import a_spider_man from "@/assets/avatars/spider-man.jpg";
import a_ratchet from "@/assets/avatars/ratchet.jpg";
import a_sackboy from "@/assets/avatars/sackboy.jpg";
import a_selene from "@/assets/avatars/selene.jpg";
import a_sam_bridges from "@/assets/avatars/sam-bridges.jpg";
import a_arthur_morgan from "@/assets/avatars/arthur-morgan.jpg";
import a_geralt from "@/assets/avatars/geralt.jpg";
import a_v_cyberpunk from "@/assets/avatars/v-cyberpunk.jpg";
import a_wukong from "@/assets/avatars/wukong.jpg";
import a_knight from "@/assets/avatars/knight.jpg";

export interface AvatarOption {
  id: string;
  name: string;
  game: string;
  src: string;
}

export const AVATARS: AvatarOption[] = [
  { id: "kratos", name: "Kratos", game: "God of War Ragnarök", src: a_kratos },
  { id: "atreus", name: "Atreus", game: "God of War Ragnarök", src: a_atreus },
  { id: "ellie", name: "Ellie", game: "The Last of Us Part I", src: a_ellie },
  { id: "ellie-part2", name: "Ellie", game: "The Last of Us Part II", src: a_ellie_part2 },
  { id: "jin-sakai", name: "Jin Sakai", game: "Ghost of Tsushima", src: a_jin_sakai },
  { id: "spider-man", name: "Homem-Aranha", game: "Marvel's Spider-Man", src: a_spider_man },
  { id: "ratchet", name: "Ratchet", game: "Ratchet & Clank", src: a_ratchet },
  { id: "sackboy", name: "Sackboy", game: "Sackboy: Uma Grande Aventura", src: a_sackboy },
  { id: "selene", name: "Selene", game: "Returnal", src: a_selene },
  { id: "sam-bridges", name: "Sam Porter Bridges", game: "Death Stranding", src: a_sam_bridges },
  { id: "arthur-morgan", name: "Arthur Morgan", game: "Red Dead Redemption 2", src: a_arthur_morgan },
  { id: "geralt", name: "Geralt de Rívia", game: "The Witcher 3", src: a_geralt },
  { id: "v-cyberpunk", name: "V", game: "Cyberpunk 2077", src: a_v_cyberpunk },
  { id: "wukong", name: "O Destinado", game: "Black Myth: Wukong", src: a_wukong },
  { id: "knight", name: "O Cavaleiro", game: "Hollow Knight", src: a_knight },
];

export const PRESET_PREFIX = "preset:";

/** Profile avatars are stored as `preset:<id>` or as a data URL from a custom upload. */
export function resolveAvatar(avatar: string): string {
  if (avatar.startsWith(PRESET_PREFIX)) {
    const id = avatar.slice(PRESET_PREFIX.length);
    return AVATARS.find((a) => a.id === id)?.src ?? AVATARS[0]!.src;
  }
  return avatar;
}
