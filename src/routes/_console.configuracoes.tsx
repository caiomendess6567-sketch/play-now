import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Accessibility,
  AppWindow,
  Check,
  ChevronRight,
  Cpu,
  Gamepad2,
  HardDrive,
  Monitor,
  Palette,
  Pencil,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  Vibrate,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { AvatarSelection } from "@/components/playnow/AvatarSelection";
import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { ButtonGlyph } from "@/components/playnow/controller/ButtonGlyph";
import { useController, type PadInfo } from "@/components/playnow/controller/ControllerProvider";
import { useActiveProfile, usePlayNow } from "@/components/playnow/PlayNowProvider";
import { ProfileAvatar } from "@/components/playnow/ProfileAvatar";
import { ServiceLogo } from "@/components/playnow/services/ServiceLogo";
import { StatusPill } from "@/components/playnow/services/StatusPill";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { WallpaperPicker } from "@/components/playnow/console/WallpaperPicker";
import { ACTION_LABELS, type ControllerFamily, type PadAction } from "@/lib/gamepad/detect";
import { canAddProfile, MAX_NAME_LENGTH, MAX_PROFILES, validateName, type AccentId, type Prefs, type Profile, type ThemeId } from "@/lib/profiles";
import { cn } from "@/lib/utils";
import { BREAK_PRESETS, clampBreakMinutes, isPreset } from "@/lib/break-reminder";
import { desktop, formatBytes, isLowDisk, type DiskReport } from "@/lib/desktop";
import { serviceSummary } from "@/services/capability-status";
import { loadXcloudLogin } from "@/services/xbox/account";
import { useXboxAchievements } from "@/services/xbox/use-xcloud";
import { useIntegrationStatus } from "@/services/hooks";
import { SERVICES } from "@/services/registry";

const SECTIONS = [
  { id: "sistema", label: "Sistema", desc: "Relógio, bem-estar, dados e atalhos", icon: Cpu },
  { id: "controles", label: "Controles", desc: "Detecção, botões e teste de vibração", icon: Gamepad2 },
  { id: "tela", label: "Tela e vídeo", desc: "Tela cheia e resolução", icon: Monitor },
  { id: "audio", label: "Áudio", desc: "Som da abertura e efeitos", icon: Volume2 },
  { id: "armazenamento", label: "Armazenamento", desc: "Espaço real do disco deste computador", icon: HardDrive },
  { id: "usuarios", label: "Usuários e contas", desc: "Perfil Play Now, Microsoft/Xbox, Steam e GeForce NOW", icon: Users },
  { id: "acessibilidade", label: "Acessibilidade", desc: "Tamanho do texto e movimento", icon: Accessibility },
  { id: "aparencia", label: "Aparência e personalização", desc: "Tema, cor de destaque e animações", icon: Palette },
  { id: "servicos", label: "Aplicativos e serviços", desc: "Contas conectadas e extensões", icon: AppWindow },
] as const satisfies readonly { id: string; label: string; desc: string; icon: LucideIcon }[];
type SectionId = (typeof SECTIONS)[number]["id"];

interface SettingsSearch {
  secao?: SectionId;
}

export const Route = createFileRoute("/_console/configuracoes")({
  validateSearch: (search: Record<string, unknown>): SettingsSearch => {
    const secao = SECTIONS.find((s) => s.id === search["secao"])?.id;
    return secao ? { secao } : {};
  },
  head: () => ({
    meta: [
      { title: "Configurações — Play Now" },
      { name: "description", content: "Controles, aparência, usuários, serviços conectados e demais configurações do Play Now." },
      { property: "og:title", content: "Configurações — Play Now" },
      { property: "og:description", content: "Personalize o Play Now: controles, tema, perfis e serviços." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Settings,
});

function Settings() {
  const { secao } = Route.useSearch();
  useConsoleBackground(null, "dim");
  // Single settings screen: the section list on the left, the chosen section on the right.
  return <SectionPage id={secao ?? "sistema"} />;
}

function SectionPage({ id }: { id: SectionId }) {
  const section = SECTIONS.find((s) => s.id === id);
  if (!section) return null;
  return (
    <div className="pn-settings mx-auto flex w-full max-w-6xl animate-pn-fade gap-10 px-[4vw] pb-16 pt-2">
      <nav className="sticky top-24 flex h-fit w-48 shrink-0 flex-col gap-1 md:w-64" aria-label="Seções">
        {SECTIONS.map((s) => (
          <Link
            key={s.id}
            to="/configuracoes"
            search={{ secao: s.id }}
            replace
            aria-current={s.id === id ? "page" : undefined}
            className={cn(
              "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm outline-none transition",
              s.id === id
                ? "bg-selected font-medium text-selected-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:bg-accent focus-visible:text-foreground",
            )}
          >
            <s.icon className="size-4" strokeWidth={1.8} /> {s.label}
          </Link>
        ))}
      </nav>
      <section className="min-w-0 flex-1">
        <header className="flex items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-soft">
            <section.icon className="size-7" strokeWidth={1.6} />
          </span>
          <div>
            <h1 className="text-3xl font-light">{section.label}</h1>
            <p className="text-sm text-subtle">{section.desc}</p>
          </div>
        </header>
        <div key={id} className="mt-8 flex animate-pn-rise flex-col gap-7">
          {id === "sistema" && <SystemPanel />}
          {id === "controles" && <ControllersPanel />}
          {id === "tela" && <DisplayPanel />}
          {id === "audio" && <AudioPanel />}
          {id === "armazenamento" && <StoragePanel />}
          {id === "usuarios" && <UsersPanel />}
          {id === "acessibilidade" && <AccessibilityPanel />}
          {id === "aparencia" && <AppearancePanel />}
          {id === "servicos" && <ServicesPanel />}
        </div>
      </section>
    </div>
  );
}

/* ---------- Building blocks ---------- */

function Group({ title, description, children }: { title?: string; description?: string; children: ReactNode }) {
  return (
    <section>
      {title && <h2 className="mb-1 px-1 text-xs font-semibold uppercase tracking-[0.14em] text-subtle">{title}</h2>}
      {description && <p className="mb-2 px-1 text-xs text-subtle">{description}</p>}
      <div className={cn("pn-group", title && !description && "mt-2")}>{children}</div>
    </section>
  );
}

function Row({ title, description, children, soon }: { title: string; description?: string; children?: ReactNode; soon?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-4 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-medium">
          {title}
          {soon && <span className="rounded-full bg-muted px-2 py-0.5 text-[0.65rem] font-normal text-subtle">Em breve</span>}
        </p>
        {description && <p className="mt-0.5 text-sm text-subtle">{description}</p>}
      </div>
      {children}
    </div>
  );
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-full bg-muted p-1" role="radiogroup">
      {options.map((o) => (
        <Button variant="consoleGhost"
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-full px-4 py-1.5 text-sm outline-none transition",
            value === o.id ? "bg-selected text-selected-foreground" : "text-muted-foreground hover:text-foreground focus-visible:bg-accent",
          )}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}

function usePrefs(): [Prefs, (patch: Partial<Prefs>) => void] {
  const profile = useActiveProfile();
  const { updatePrefs } = usePlayNow();
  return [profile.prefs, updatePrefs];
}

/* ---------- Panels ---------- */

const KEYBOARD_SHORTCUTS: [string, string][] = [
  ["← → ↑ ↓", "Mover entre jogos, menus e opções"],
  ["Enter", "Abrir o item selecionado"],
  ["Esc", "Voltar"],
  ["Ctrl + K  ou  /", "Buscar"],
  ["Botão direito", "Menu de opções de um jogo"],
];

function VersionRow() {
  const [info, setInfo] = useState<string | null>(null);
  useEffect(() => {
    void desktop()?.info().then((i) => i && setInfo(`Play Now ${i.version} para Windows · Chromium ${i.chrome}`));
  }, []);
  return <Row title="Versão" description={info ?? "Play Now 1.0 · versão do navegador (o aplicativo do Windows mostra a versão instalada)"} />;
}

function BreakReminderRows({ prefs, update }: { prefs: Prefs; update: (p: Partial<Prefs>) => void }) {
  const value = clampBreakMinutes(prefs.breakReminder);
  const [custom, setCustom] = useState(() => value > 0 && !isPreset(value));
  const choice = value === 0 ? "0" : custom || !isPreset(value) ? "custom" : String(value);
  const label = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h`);
  return (
    <>
      <Row title="Lembrete de pausa" description="Avisa quando você está há muito tempo no Play Now, inclusive durante um jogo, e pergunta se quer continuar.">
        <Segmented
          value={choice}
          options={[{ id: "0", label: "Desligado" }, ...BREAK_PRESETS.map((m) => ({ id: String(m), label: label(m) })), { id: "custom", label: "Personalizado" }]}
          onChange={(v) => {
            if (v === "custom") {
              setCustom(true);
              if (!value || isPreset(value)) update({ breakReminder: value || 75 });
            } else {
              setCustom(false);
              update({ breakReminder: Number(v) });
            }
          }}
        />
      </Row>
      {choice === "custom" && (
        <Row title="Tempo personalizado" description="Entre 5 e 600 minutos.">
          <input
            type="number"
            min={5}
            max={600}
            step={5}
            value={value}
            aria-label="Minutos até o lembrete"
            onChange={(e) => update({ breakReminder: clampBreakMinutes(Number(e.target.value)) || 5 })}
            className="h-10 w-28 rounded-full border border-input bg-muted px-4 text-center tabular-nums outline-none focus:border-selected"
          />
          <span className="text-sm text-subtle">minutos</span>
        </Row>
      )}
      {value > 0 && (
        <Row title="Encerrar automaticamente" description="Quando o lembrete aparecer, encerra o jogo e o Play Now após uma contagem de 60 segundos — que sempre pode ser cancelada.">
          <Switch checked={prefs.breakAutoClose} onCheckedChange={(on) => update({ breakAutoClose: on })} aria-label="Encerrar automaticamente" />
        </Row>
      )}
    </>
  );
}

function SystemPanel() {
  const [prefs, update] = usePrefs();
  return (
    <>
      <Group title="Geral">
        <Row title="Formato do relógio" description="Usado no relógio da barra superior.">
          <Segmented value={prefs.clock24 ? "24" : "12"} options={[{ id: "24", label: "24 horas" }, { id: "12", label: "12 horas" }]} onChange={(v) => update({ clock24: v === "24" })} />
        </Row>
        <Row title="Idioma" description="Português (Brasil)." />
        <VersionRow />
      </Group>
      <Group title="Bem-estar">
        <BreakReminderRows prefs={prefs} update={update} />
      </Group>
      <Group title="Atalhos de teclado">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 px-5 py-4 text-sm">
          {KEYBOARD_SHORTCUTS.map(([k, v]) => (
            <div key={k} className="contents">
              <dt>
                <kbd className="rounded-md bg-muted px-2 py-0.5 font-sans text-xs">{k}</kbd>
              </dt>
              <dd className="text-muted-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      </Group>
    </>
  );
}

const PAD_ACTIONS: PadAction[] = ["confirm", "back", "options", "search", "prevTab", "nextTab", "home", "menu"];
const FAMILY_LABEL: Record<ControllerFamily, string> = { xbox: "Controle Xbox", playstation: "Controle PlayStation", generic: "Controle genérico" };

function ControllersPanel() {
  const { pads, activeFamily } = useController();
  const families: ControllerFamily[] = activeFamily ? [activeFamily] : pads.length ? Array.from(new Set(pads.map((p) => p.family))) : [];
  return (
    <>
      <Group title="Controles conectados" description="O Play Now reconhece controles Xbox e PlayStation pelo navegador. Se nada aparecer, aperte um botão do controle.">
        {pads.length === 0 ? (
          <Row title="Nenhum controle detectado" description="Conecte por cabo USB ou Bluetooth e aperte qualquer botão." />
        ) : (
          pads.map((p) => <PadRow key={p.index} pad={p} />)
        )}
      </Group>
      <Group title="Comandos" description="Mouse e teclado continuam funcionando normalmente.">
        <div className="grid gap-x-8 gap-y-2.5 px-5 py-4 text-sm sm:grid-cols-2">
          {PAD_ACTIONS.map((a) => (
            <div key={a} className="flex items-center gap-3">
              {families.length > 0 ? (
                families.map((f) => <ButtonGlyph key={f} family={f} action={a} />)
              ) : (
                <span className="text-xs text-subtle">—</span>
              )}
              <span className="text-muted-foreground">{ACTION_LABELS[a]}</span>
            </div>
          ))}
          <div className="flex items-center gap-3">
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.65rem] font-bold">D-pad</span>
            <span className="text-muted-foreground">Mover entre opções (analógico esquerdo também)</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.65rem] font-bold">Analógico dir.</span>
            <span className="text-muted-foreground">Rolar a página</span>
          </div>
        </div>
        {families.length === 0 && <p className="px-5 pb-4 text-xs text-subtle">Os símbolos aparecem conforme o controle conectado.</p>}
      </Group>
    </>
  );
}

function PadRow({ pad }: { pad: PadInfo }) {
  const [pressed, setPressed] = useState<number[]>([]);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const gp = navigator.getGamepads?.()[pad.index];
      if (gp) {
        const now = gp.buttons.flatMap((b, i) => (b.pressed ? [i] : []));
        setPressed((prev) => (prev.join() === now.join() ? prev : now));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pad.index]);

  const vibrate = async () => {
    const gp = navigator.getGamepads?.()[pad.index];
    if (!gp?.vibrationActuator) {
      toast("Este controle não informou suporte a vibração ao navegador.");
      return;
    }
    try {
      await gp.vibrationActuator.playEffect("dual-rumble", { duration: 350, strongMagnitude: 0.8, weakMagnitude: 0.5 });
    } catch {
      toast("O navegador não permitiu a vibração.");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4 px-5 py-4">
      <span className="flex size-12 items-center justify-center rounded-xl bg-muted">
        <Gamepad2 className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {FAMILY_LABEL[pad.family]} <span className="text-subtle">· Jogador {pad.index + 1}</span>
        </p>
        <p className="truncate text-xs text-subtle" title={pad.id}>
          {pad.id}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Teste de botões">
          {(["confirm", "back", "options", "search"] as PadAction[]).map((a, i) => (
            <ButtonGlyph key={a} family={pad.family} action={a} className={cn("transition", pressed.includes(i) ? "scale-125 ring-2 ring-selected" : "opacity-70")} />
          ))}
          <span className="ml-2 text-xs text-subtle">{pressed.length ? `Botões: ${pressed.join(", ")}` : "Aperte os botões para testar"}</span>
        </div>
      </div>
      <Button variant="console" className="h-10 gap-2 px-5" onClick={() => void vibrate()} disabled={!pad.canVibrate}>
        <Vibrate /> Testar vibração
      </Button>
    </div>
  );
}

function DisplayPanel() {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const update = () => {
      setSize({ w: window.innerWidth, h: window.innerHeight });
      setFullscreen(!!document.fullscreenElement || (!!desktop() && window.innerHeight >= screen.height));
    };
    update();
    window.addEventListener("resize", update);
    document.addEventListener("fullscreenchange", update);
    return () => {
      window.removeEventListener("resize", update);
      document.removeEventListener("fullscreenchange", update);
    };
  }, []);
  const toggle = async () => {
    const d = desktop();
    if (d) {
      await d.fullscreen(window.innerHeight < screen.height);
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      toast.error("O navegador não permitiu a tela cheia. Tente a tecla F11.");
    }
  };
  return (
    <Group>
      <Row title="Tela cheia" description="Use o Play Now ocupando a tela inteira, como em um console.">
        <Button variant={fullscreen ? "selected" : "console"} className="h-10 px-5" onClick={() => void toggle()}>
          {fullscreen ? "Sair da tela cheia" : "Entrar em tela cheia"}
        </Button>
      </Row>
      <Row title="Área da janela" description={`${size.w} × ${size.h} pixels`} />
      <Row title="HDR e resolução da tela" description="Definidos nas configurações de vídeo do Windows; o Play Now não os altera." />
    </Group>
  );
}

function AudioPanel() {
  const { introSound, setIntroSound } = usePlayNow();
  const [prefs, update] = usePrefs();
  return (
    <Group>
      <Row title="Som na abertura" description="Reproduz o áudio do vídeo de abertura quando o navegador permitir.">
        <Switch checked={introSound} onCheckedChange={setIntroSound} aria-label="Som na abertura" />
      </Row>
      <Row title="Efeitos sonoros da interface" description="Navegação, seleção, confirmação, menus e voltar.">
        <Switch checked={prefs.interfaceSound} onCheckedChange={on => update({ interfaceSound: on })} aria-label="Efeitos sonoros" />
      </Row>
      <Row title="Volume dos efeitos"><input type="range" min="0" max="100" step="5" value={prefs.effectsVolume} aria-label="Volume dos efeitos" className="pn-range" onChange={e => update({ effectsVolume: Number(e.target.value) })} /><span className="text-sm tabular-nums w-10">{prefs.effectsVolume}%</span></Row>
      <Row title="Saída de áudio" description="Definida pelo Windows." />
    </Group>
  );
}

function StoragePanel() {
  const [report, setReport] = useState<DiskReport | null | "browser">(null);
  useEffect(() => {
    const d = desktop();
    if (!d) {
      setReport("browser");
      return;
    }
    let alive = true;
    const read = () => void d.disk().then((r) => alive && setReport(r));
    read();
    const id = window.setInterval(read, 30_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  if (report === "browser")
    return (
      <Group>
        <Row title="Espaço em disco" description="Disponível no aplicativo do Play Now para Windows, que lê os valores reais do disco. O navegador não tem acesso a essa informação." />
      </Group>
    );
  if (!report) return <Group><Row title="Lendo o disco…" /></Group>;
  return (
    <>
      {report.drives.map((d) => {
        const pct = d.total ? Math.round((d.used / d.total) * 100) : 0;
        const low = isLowDisk(d);
        return (
          <Group key={d.drive} title={`Unidade ${d.drive}`} description={d.roles.includes("app") ? "Onde o Play Now está instalado e guarda seus dados." : "Onde o Play Now guarda seus dados."}>
            <div className="flex flex-col gap-3 px-5 py-4">
              <div className="h-3 overflow-hidden rounded-full bg-muted" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Uso da unidade ${d.drive}`}>
                <div className={cn("h-full rounded-full", low ? "bg-warning" : "bg-selected")} style={{ width: `${pct}%` }} />
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div className="pn-stat"><dt className="text-subtle">Capacidade total</dt><dd className="text-lg font-semibold tabular-nums">{formatBytes(d.total)}</dd></div>
                <div className="pn-stat"><dt className="text-subtle">Utilizado</dt><dd className="text-lg font-semibold tabular-nums">{formatBytes(d.used)} <span className="text-xs text-subtle">({pct}%)</span></dd></div>
                <div className="pn-stat"><dt className="text-subtle">Livre</dt><dd className={cn("text-lg font-semibold tabular-nums", low && "text-warning")}>{formatBytes(d.free)}</dd></div>
                <div className="pn-stat"><dt className="text-subtle">Caminho</dt><dd className="truncate font-medium" title={d.path}>{d.path}</dd></div>
              </dl>
              {low && <p className="text-sm text-warning">Pouco espaço livre nesta unidade.</p>}
            </div>
          </Group>
        );
      })}
      <Group>
        <Row title="Play Now instalado" description={report.installDir}>
          <span className="text-sm tabular-nums text-muted-foreground">{report.appSize !== null ? formatBytes(report.appSize) : "—"}</span>
        </Row>
      </Group>
    </>
  );
}

function AccessibilityPanel() {
  const [prefs, update] = usePrefs();
  return (
    <Group>
      <Row title="Tamanho do texto" description="Aumenta textos e elementos da interface.">
        <Segmented value={prefs.textSize} options={[{ id: "normal", label: "Normal" }, { id: "grande", label: "Grande" }, { id: "extra", label: "Extra" }]} onChange={(v) => update({ textSize: v })} />
      </Row>
      <Row title="Reduzir movimento" description="Desliga animações, transições e o movimento do fundo.">
        <Switch checked={prefs.motion === "reduzida"} onCheckedChange={(on) => update({ motion: on ? "reduzida" : "completa" })} aria-label="Reduzir movimento" />
      </Row>
      <Row title="Leitor de tela e legendas" description="Os recursos do sistema operacional continuam disponíveis." />
      <Row title="Alto contraste"><Switch checked={prefs.highContrast} onCheckedChange={on => update({ highContrast: on })} aria-label="Alto contraste" /></Row>
      <Row title="Realçar opção selecionada"><Switch checked={prefs.strongFocus} onCheckedChange={on => update({ strongFocus: on })} aria-label="Realçar opção selecionada" /></Row>
    </Group>
  );
}

const THEMES: { id: ThemeId; label: string; preview: string }[] = [
  { id: "meia-noite", label: "Meia-noite", preview: "linear-gradient(135deg, oklch(0.28 0.06 258), oklch(0.12 0.02 262))" },
  { id: "oceano", label: "Oceano", preview: "linear-gradient(135deg, oklch(0.5 0.15 245), oklch(0.22 0.09 258))" },
  { id: "oled", label: "Preto OLED", preview: "linear-gradient(135deg, oklch(0.18 0.01 260), oklch(0.02 0 0))" },
];

THEMES.push({ id: "floresta", label: "Floresta", preview: "" }, { id: "rubi", label: "Rubi", preview: "" }, { id: "grafite", label: "Grafite", preview: "" });

const ACCENTS: { id: AccentId; label: string; color: string }[] = [
  { id: "azul", label: "Azul", color: "oklch(0.6 0.19 256)" },
  { id: "ciano", label: "Ciano", color: "oklch(0.76 0.13 210)" },
  { id: "vermelho", label: "Vermelho", color: "oklch(0.62 0.22 25)" },
  { id: "verde", label: "Verde", color: "oklch(0.72 0.18 150)" },
  { id: "dourado", label: "Dourado", color: "oklch(0.8 0.15 82)" },
  { id: "rosa", label: "Rosa", color: "oklch(0.7 0.2 350)" },
];

function AppearancePanel() {
  const [prefs, update] = usePrefs();
  return (
    <>
      <Group title="Tema" description="Cor de fundo do Play Now.">
        <div className="grid grid-cols-3 gap-3 p-4">
          {THEMES.map((t) => (
            <Button variant="artwork"
              key={t.id}
              type="button"
              onClick={() => update({ theme: t.id })}
              data-selected={prefs.theme === t.id}
              className="pn-tile flex aspect-[16/9] items-end p-3 text-left"
              data-theme-preview={t.id}
              aria-pressed={prefs.theme === t.id}
            >
              <span className="flex items-center gap-1.5 text-sm font-medium">
                {prefs.theme === t.id && <Check className="size-4" />} {t.label}
              </span>
            </Button>
          ))}
        </div>
      </Group>
      <Group title="Cor de destaque" description="Usada no brilho de seleção e nos detalhes.">
        <div className="flex flex-wrap gap-4 p-5">
          {ACCENTS.map((a) => (
            <Button variant="swatch"
              key={a.id}
              type="button"
              onClick={() => update({ accent: a.id })}
              className={cn(
                "flex size-12 items-center justify-center rounded-full outline-none transition hover:scale-110 focus-visible:scale-110",
                prefs.accent === a.id && "ring-[3px] ring-selected ring-offset-4 ring-offset-background",
              )}
              data-accent-preview={a.id}
              aria-label={a.label}
              aria-pressed={prefs.accent === a.id}
              title={a.label}
            >
              {prefs.accent === a.id && <Check className="size-5 text-primary-foreground" />}
            </Button>
          ))}
        </div>
      </Group>
      <Group>
        <Row title="Animações da interface" description="Transições, brilho e movimento do fundo.">
          <Segmented value={prefs.motion} options={[{ id: "completa", label: "Completas" }, { id: "reduzida", label: "Reduzidas" }]} onChange={(v) => update({ motion: v })} />
        </Row>
        <Row title="Efeitos de fundo"><Segmented value={prefs.effects} options={[{ id: "nenhum", label: "Nenhum" }, { id: "particulas", label: "Poeira estelar" }, { id: "aurora", label: "Aurora" }, { id: "brilho", label: "Luz suave" }]} onChange={effects => update({ effects })} /></Row>
        {prefs.effects !== "nenhum" && (
          <Row title="Intensidade dos efeitos">
            <Segmented value={prefs.effectsIntensity} options={[{ id: "suave", label: "Suave" }, { id: "media", label: "Média" }, { id: "intensa", label: "Intensa" }]} onChange={(v) => update({ effectsIntensity: v })} />
          </Row>
        )}
      </Group>
      <Group title="Menus e seleção">
        <Row title="Estilo dos menus" description="Menu rápido, avisos, teclado virtual e janelas.">
          <Segmented value={prefs.menuStyle} options={[{ id: "solido", label: "Sólido" }, { id: "translucido", label: "Translúcido" }]} onChange={(v) => update({ menuStyle: v })} />
        </Row>
        <Row title="Cantos">
          <Segmented value={prefs.corners} options={[{ id: "arredondado", label: "Arredondados" }, { id: "reto", label: "Retos" }]} onChange={(v) => update({ corners: v })} />
        </Row>
        <Row title="Efeito de seleção" description="Como o item escolhido aparece destacado.">
          <Segmented value={prefs.focusEffect} options={[{ id: "brilho", label: "Brilho" }, { id: "contorno", label: "Contorno" }]} onChange={(v) => update({ focusEffect: v })} />
        </Row>
      </Group>
      <Group title="Plano de fundo">
        <Row title="Escurecer o fundo" description="Deixa textos e cards mais legíveis sobre imagens claras.">
          <input type="range" min="0" max="70" step="5" value={prefs.backgroundDim} aria-label="Escurecer o fundo" className="pn-range" onChange={(e) => update({ backgroundDim: Number(e.target.value) })} />
          <span className="w-10 text-sm tabular-nums">{prefs.backgroundDim}%</span>
        </Row>
        <Row title="Desfocar o fundo"><Switch checked={prefs.backgroundBlur} onCheckedChange={(on) => update({ backgroundBlur: on })} aria-label="Desfocar o fundo" /></Row>
        <Row title="Movimento do fundo" description="Deslocamento lento da imagem de fundo."><Switch checked={prefs.backgroundMotion} onCheckedChange={(on) => update({ backgroundMotion: on })} aria-label="Movimento do fundo" /></Row>
      </Group>
      <WallpaperPicker />
    </>
  );
}

function ServicesPanel() {
  const profile = useActiveProfile();
  const status = useIntegrationStatus();
  return (
    <>
      <Group title="Contas e extensões" description="Conectar uma conta usa o login oficial do serviço. Ativar uma extensão só adiciona o serviço ao Play Now.">
        {SERVICES.map((s) => (
          <Link
            key={s.id}
            to="/servicos/$serviceId"
            params={{ serviceId: s.id }}
            className="flex items-center gap-4 px-5 py-3.5 outline-none transition hover:bg-accent focus-visible:bg-accent"
          >
            <ServiceLogo service={s} className="h-10 w-16 shrink-0 rounded-lg" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{s.name}</span>
              <span className="block truncate text-sm text-subtle">{s.tagline}</span>
            </span>
            <StatusPill {...serviceSummary(s, { connected: !!profile.connections[s.id], shortcut: profile.shortcuts.includes(s.id) })} />
            <ChevronRight className="size-5 text-subtle" />
          </Link>
        ))}
      </Group>
      <Group title="Chaves de integração" description="Guardadas com segurança no servidor do Play Now — nunca no navegador.">
        <Row title="Steam Web API" description="Biblioteca, jogos recentes, tempo de jogo e conquistas.">
          <StatusPill label={status.steamKey ? "Configurada" : "Não configurada"} tone={status.steamKey ? "ok" : "warn"} />
        </Row>
        <Row title="YouTube" description="Busca, canais e vídeos funcionam sem chave — pelo player oficial do YouTube.">
          <StatusPill label="Sem chave necessária" tone="ok" />
        </Row>
      </Group>
    </>
  );
}

function UsersPanel() {
  const { profiles, activeProfile, selectProfile, deleteProfile, signOut } = usePlayNow();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Profile | null>(null);
  const [removing, setRemoving] = useState<Profile | null>(null);

  return (
    <>
      <Group title="Perfil Play Now" description="Perfis locais deste computador: nome, foto e preferências.">
      {profiles.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
          <ProfileAvatar avatar={p.avatar} name={p.name} className="size-14" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 font-medium">
              {p.name}
              {p.id === activeProfile?.id && <span className="rounded-full bg-brand px-2 py-0.5 text-[0.65rem] text-primary-foreground">Você</span>}
            </p>
            <p className="text-sm text-subtle">
              {p.favorites.length} favoritos · criado em {new Date(p.createdAt).toLocaleDateString("pt-BR")}
            </p>
          </div>
          {p.id !== activeProfile?.id && (
            <Button
              variant="console"
              className="h-10 px-5"
              onClick={() => {
                selectProfile(p.id);
                toast(`Agora jogando como ${p.name}`);
              }}
            >
              Usar este perfil
            </Button>
          )}
          <Button variant="consoleGhost" size="roundSm" aria-label={`Editar ${p.name}`} onClick={() => setEditing(p)}>
            <Pencil />
          </Button>
          <Button variant="consoleGhost" size="roundSm" aria-label={`Remover ${p.name}`} onClick={() => setRemoving(p)}>
            <Trash2 />
          </Button>
        </div>
      ))}
      </Group>

      <Group>
      <Row title={`${profiles.length} de ${MAX_PROFILES} usuários`} description={canAddProfile(profiles) ? "Você pode adicionar mais usuários." : "Limite de usuários atingido."}>
        {canAddProfile(profiles) && (
          <Button variant="console" className="h-10 gap-2 px-5" onClick={() => void navigate({ to: "/", search: { novo: true } })}>
            <UserPlus /> Adicionar usuário
          </Button>
        )}
        <Button
          variant="consoleGhost"
          className="h-10 px-5"
          onClick={() => {
            signOut();
            void navigate({ to: "/" });
          }}
        >
          Trocar usuário
        </Button>
      </Row>
      </Group>

      <EditProfileDialog profile={editing} onClose={() => setEditing(null)} />
      <XboxAccountGroup />
      <LinkedServiceGroup serviceId="steam" title="Steam" />
      <LinkedServiceGroup serviceId="geforce-now" title="GeForce NOW" />

      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent className="pn-glass-strong rounded-2xl text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {removing?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              O perfil, os favoritos e as preferências dele serão apagados deste computador.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (!removing) return;
                deleteProfile(removing.id);
                toast(`Perfil de ${removing.name} removido`);
                setRemoving(null);
              }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Microsoft/Xbox account linked to this Play Now profile — real data from Xbox Live only, never tokens. */
function XboxAccountGroup() {
  const { loaded, signedIn, xbox, query } = useXboxAchievements();
  const profile = useActiveProfile();
  const data = query.data?.ok ? query.data.data : null;
  const login = signedIn ? loadXcloudLogin(profile.id) : null;
  const plan = login ? (login.offering === "xgpuweb" ? "Xbox Cloud Gaming liberado (Game Pass Ultimate)" : "Somente jogos gratuitos na nuvem") : null;
  const region = login ? (login.regions.find((r) => r.isDefault) ?? login.regions[0])?.name : null;
  return (
    <Group title="Microsoft / Xbox" description="Conta oficial conectada pelo login da Microsoft. Separada do perfil Play Now.">
      {!loaded ? null : !signedIn ? (
        <Row title="Não conectada" description="Entre com a Microsoft para jogar no Xbox Cloud Gaming e ver gamertag e conquistas.">
          <Button asChild variant="console" className="h-10 px-5"><Link to="/xbox">Entrar com Microsoft</Link></Button>
        </Row>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4 px-5 py-4">
            {data?.avatar ? <img src={data.avatar} alt="" className="size-14 rounded-full object-cover" /> : <span className="flex size-14 items-center justify-center rounded-full bg-muted"><Gamepad2 className="size-6" /></span>}
            <div className="min-w-0 flex-1">
              <p className="font-medium">{data?.gamertag ?? xbox.account?.gamertag ?? "Conta Microsoft"}</p>
              <p className="text-sm text-subtle">
                {query.isPending ? "Buscando dados no Xbox Live…" : data ? `Gamerscore ${data.gamerscore ?? "indisponível"} · ${data.unlockedTotal} conquistas` : "O Xbox Live não respondeu agora."}
              </p>
            </div>
            <StatusPill label="Conectada" tone="ok" />
          </div>
          <Row title="Assinatura na nuvem" description={plan ?? "A Microsoft informa ao iniciar a primeira sessão nesta aba."} />
          {region && <Row title="Região do Xbox Cloud Gaming" description={region} />}
          {data && data.titles.length > 0 && (
            <Row title="Jogos com mais progresso" description={data.titles.slice(0, 4).map((t) => `${t.name} (${t.earned}${t.total ? `/${t.total}` : ""})`).join(" · ")} />
          )}
          {data?.missing.length ? <Row title="Dados indisponíveis" description="Parte dos dados não foi enviada pela Microsoft e não é exibida." /> : null}
          <Row title="Sair da conta Microsoft" description="Remove a conta só deste perfil e deste computador.">
            <Button variant="consoleGhost" className="h-10 px-5" onClick={() => xbox.signOut()}>Desconectar</Button>
          </Row>
        </>
      )}
    </Group>
  );
}

function LinkedServiceGroup({ serviceId, title }: { serviceId: string; title: string }) {
  const profile = useActiveProfile();
  const service = SERVICES.find((s) => s.id === serviceId);
  if (!service) return null;
  const conn = profile.connections[serviceId];
  const available = service.account.kind !== "none";
  return (
    <Group title={title}>
      <Link to="/servicos/$serviceId" params={{ serviceId }} className="flex items-center gap-4 px-5 py-3.5 outline-none transition hover:bg-accent focus-visible:bg-accent">
        <ServiceLogo service={service} className="h-10 w-16 shrink-0 rounded-lg" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{conn ? conn.accountId : available ? "Não conectado" : "Sem login integrado"}</span>
          <span className="block text-sm text-subtle">
            {conn ? `Conectado em ${new Date(conn.connectedAt).toLocaleDateString("pt-BR")}` : available ? "Conecte pelo login oficial do serviço." : "O serviço não oferece login para aplicativos de terceiros; ele abre no site oficial."}
          </span>
        </span>
        <StatusPill label={conn ? "Conectado" : available ? "Desconectado" : "Indisponível"} tone={conn ? "ok" : "muted"} />
        <ChevronRight className="size-5 text-subtle" />
      </Link>
    </Group>
  );
}

function EditProfileDialog({ profile, onClose }: { profile: Profile | null; onClose: () => void }) {
  const { editProfile } = usePlayNow();
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setAvatar(profile.avatar);
    }
  }, [profile]);
  const error = validateName(name);

  return (
    <Dialog open={!!profile} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="pn-glass-strong max-h-[90vh] max-w-3xl overflow-y-auto rounded-2xl text-foreground">
        <DialogTitle className="text-2xl font-light">Editar perfil</DialogTitle>
        <DialogDescription className="sr-only">Altere o nome e a foto do perfil.</DialogDescription>
        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (!profile || error) return;
            editProfile(profile.id, { name, avatar });
            toast("Perfil atualizado");
            onClose();
          }}
        >
          <label>
            <span className="mb-2 block text-sm text-muted-foreground">Nome do usuário</span>
            <input
              value={name}
              maxLength={MAX_NAME_LENGTH}
              onChange={(e) => setName(e.target.value)}
              className="h-12 w-full rounded-full border border-input bg-muted px-5 text-base outline-none focus:border-selected"
            />
            {error && <span className="mt-2 block text-sm text-destructive">{error}</span>}
          </label>
          <AvatarSelection value={avatar} onChange={setAvatar} className="lg:grid-cols-8" />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="consoleGhost" size="pill" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" variant="selected" size="pill" disabled={!!error}>
              Salvar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
