import { WALLPAPERS } from "@/data/wallpapers";
import steamPromotion from "@/assets/promotions/steam.jpg";
import xboxPromotion from "@/assets/promotions/xbox-cloud.jpg";
import geforcePromotion from "@/assets/promotions/geforce-now.jpg";
import nebulaPromotion from "@/assets/promotions/nebula.jpg";
import { ServiceLogo } from "./ServiceLogo";
import type { ServiceDefinition } from "@/services/types";

const ART_INDEX: Record<string, number> = { steam: 16, "xbox-cloud": 12, "geforce-now": 4, nebula: 28, youtube: 24 };
const PROMOTIONS: Record<string, string> = { steam: steamPromotion, "xbox-cloud": xboxPromotion, "geforce-now": geforcePromotion, nebula: nebulaPromotion };
export function ServiceArtwork({ service }: { service: ServiceDefinition }) {
  const art = WALLPAPERS[ART_INDEX[service.id] ?? 0];
  return <div className="pn-service-art" data-service={service.id}>
    {art && <img className="pn-service-image" src={PROMOTIONS[service.id] ?? art.url} alt="" loading="lazy" />}
    <div className="pn-service-shade" />
    <ServiceLogo service={service} className="pn-service-mark" />
  </div>;
}