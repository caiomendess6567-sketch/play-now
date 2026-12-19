// Home "Conquistas Xbox": the signed-in account's REAL gamerscore, per-game progress and recent
// unlocks from Xbox Live. Missing parts are shown as unavailable — never invented.
import { Link } from "@tanstack/react-router";
import { LoaderCircle, Trophy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { XboxSignInDialog } from "./XboxSignIn";
import { useXboxAchievements } from "@/services/xbox/use-xcloud";

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) : "");

export function AchievementsCard() {
  const { loaded, signedIn, xbox, query } = useXboxAchievements();
  const data = query.data?.ok ? query.data.data : null;

  return (
    <section className="pn-solid flex flex-col p-5" aria-labelledby="pn-trophies">
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 id="pn-trophies" className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em]">
          <Trophy className="size-4 text-trophy-gold" /> Conquistas Xbox
        </h2>
        {data?.gamertag && <span className="truncate text-xs text-subtle">{data.gamertag}</span>}
      </header>

      {!loaded ? null : !signedIn ? (
        <div className="flex flex-1 flex-col items-start justify-center gap-3">
          <p className="text-sm text-muted-foreground">Entre com sua conta Microsoft para ver suas conquistas reais e seu Gamerscore.</p>
          <Button variant="selected" size="sm" className="h-9 px-4" onClick={() => void xbox.startLogin()}>
            Entrar com Microsoft
          </Button>
          <XboxSignInDialog state={xbox.login} onCancel={xbox.cancelLogin} onRetry={() => void xbox.startLogin()} />
        </div>
      ) : query.isPending ? (
        <p className="flex flex-1 items-center gap-2 text-sm text-subtle">
          <LoaderCircle className="size-4 animate-pn-spin" /> Buscando suas conquistas no Xbox Live…
        </p>
      ) : !data ? (
        <p className="flex-1 text-sm text-warning">{query.data && !query.data.ok ? query.data.message : "Não foi possível carregar as conquistas do Xbox agora."}</p>
      ) : (
        <div className="flex flex-1 flex-col gap-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="pn-stat">
              <span className="pn-stat-value">{data.gamerscore !== null ? data.gamerscore.toLocaleString("pt-BR") : "—"}</span>
              <span className="pn-stat-label">Gamerscore</span>
            </div>
            <div className="pn-stat">
              <span className="pn-stat-value">{data.missing.includes("titles") ? "—" : data.unlockedTotal.toLocaleString("pt-BR")}</span>
              <span className="pn-stat-label">Conquistas desbloqueadas</span>
            </div>
          </div>

          {data.recent.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-subtle">Recentes</p>
              <ul className="space-y-2">
                {data.recent.slice(0, 3).map((a) => (
                  <li key={a.id} className="flex items-center gap-3">
                    {a.icon ? <img src={`${a.icon}&w=64`} alt="" loading="lazy" className="size-9 shrink-0 rounded-sm object-cover" /> : <Trophy className="size-9 shrink-0 p-2 text-trophy-gold" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{a.name}</span>
                      <span className="block truncate text-xs text-subtle">
                        {[a.game, date(a.unlockedAt)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {a.gamerscore !== null && <span className="text-xs tabular-nums text-trophy-gold">+{a.gamerscore}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.titles.length > 0 ? (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-subtle">Progresso por jogo</p>
              <ul className="space-y-2.5">
                {data.titles.slice(0, 3).map((t) => (
                  <li key={t.titleId} className="flex items-center gap-3">
                    {t.image ? <img src={`${t.image}${t.image.includes("?") ? "&" : "?"}w=64`} alt="" loading="lazy" className="size-9 shrink-0 rounded-sm object-cover" /> : <span className="size-9 shrink-0 rounded-sm bg-muted" />}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm">{t.name}</span>
                        <span className="shrink-0 text-xs tabular-nums text-subtle">
                          {t.total ? `${t.earned}/${t.total}` : t.earned} · {t.gamerscore}
                          {t.maxGamerscore ? `/${t.maxGamerscore}` : ""} G
                        </span>
                      </span>
                      {t.progress !== null && (
                        <span className="pn-progress mt-1.5" role="progressbar" aria-valuenow={t.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso em ${t.name}`}>
                          <span style={{ width: `${Math.min(100, Math.max(0, t.progress))}%` }} />
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{data.missing.includes("titles") ? "O Xbox Live não enviou o progresso por jogo agora." : "Nenhuma conquista nesta conta ainda."}</p>
          )}
          <Link to="/xbox" className="mt-auto text-xs text-subtle underline-offset-4 hover:text-foreground hover:underline">
            Dados reais da sua conta Xbox Live
          </Link>
        </div>
      )}
    </section>
  );
}
