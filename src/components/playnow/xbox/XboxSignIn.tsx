// Microsoft device-code sign-in: the user opens microsoft.com/link (any device) and types the code.
// This is Microsoft's official flow for apps that can't host its login page.
import { Check, Copy, ExternalLink, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { LoginState } from "@/services/xbox/use-xbox";

export function XboxSignInDialog({ state, onCancel, onRetry }: { state: LoginState; onCancel: () => void; onRetry: () => void }) {
  const open = state.step !== "idle";
  const [copied, setCopied] = useState(false);
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (state.step !== "code") return;
    const tick = () => setLeft(Math.max(0, Math.round((state.expiresAt - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="pn-glass-strong w-[min(92vw,34rem)] max-w-none rounded-2xl border-0 text-foreground">
        <DialogTitle className="text-2xl font-light">Entrar com a conta Microsoft</DialogTitle>
        <DialogDescription className="text-muted-foreground">Login oficial da Microsoft. O Play Now nunca vê a sua senha.</DialogDescription>
        {state.step === "code" ? (
          <div className="mt-2 flex flex-col gap-5">
            <ol className="space-y-2 text-sm text-muted-foreground">
              <li>
                1. No celular ou em outra aba, abra <span className="font-semibold text-foreground">{state.code.verificationUri.replace(/^https?:\/\//, "")}</span>
              </li>
              <li>2. Digite o código abaixo e entre com a conta do seu Game Pass.</li>
              <li>3. Volte aqui — o Play Now conecta sozinho.</li>
            </ol>
            <div className="flex items-center justify-center gap-3">
              <span className="rounded-2xl bg-muted px-6 py-4 font-mono text-4xl tracking-[0.3em]" aria-label="Código de login">
                {state.code.userCode}
              </span>
              <Button
                variant="console"
                size="round"
                aria-label="Copiar código"
                onClick={() => {
                  void navigator.clipboard?.writeText(state.code.userCode).then(() => setCopied(true));
                }}
              >
                {copied ? <Check /> : <Copy />}
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm text-subtle">
                <LoaderCircle className="size-4 animate-pn-spin" /> Aguardando você entrar… {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
              </p>
              <Button asChild variant="selected" className="h-10 gap-2 px-5">
                <a href={state.code.verificationUri} target="_blank" rel="noreferrer">
                  Abrir página de login <ExternalLink />
                </a>
              </Button>
            </div>
          </div>
        ) : state.step === "error" ? (
          <div className="mt-2 flex flex-col gap-4">
            <p className="text-warning">{state.message}</p>
            <div className="flex justify-end gap-2">
              <Button variant="consoleGhost" onClick={onCancel}>
                Fechar
              </Button>
              <Button variant="selected" onClick={onRetry}>
                Tentar de novo
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-4 flex items-center gap-2 text-muted-foreground">
            <LoaderCircle className="size-5 animate-pn-spin" /> {state.step === "finishing" ? "Conectando ao Xbox…" : "Gerando código…"}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
