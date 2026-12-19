import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { AVATARS, PRESET_PREFIX } from "@/data/avatars";
import { MAX_NAME_LENGTH, MAX_PROFILES, ProfileError, validateName } from "@/lib/profiles";
import { AvatarSelection } from "./AvatarSelection";
import { ProfileAvatar } from "./ProfileAvatar";

export function CreateUser({
  profileNumber,
  onCreate,
  onCancel,
}: {
  profileNumber: number;
  onCreate: (input: { name: string; avatar: string }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [error, setError] = useState<string | null>(null);
  const nameError = validateName(name);
  const ready = !nameError && !!avatar;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const submit = () => {
    if (!avatar) return setError("Escolha uma foto de perfil.");
    if (nameError) return setError(nameError);
    try {
      onCreate({ name, avatar });
    } catch (e) {
      setError(e instanceof ProfileError ? e.message : "Não foi possível criar o perfil.");
    }
  };

  const previewName = name.trim() || "Novo usuário";
  const avatarLabel = avatar.startsWith(PRESET_PREFIX)
    ? AVATARS.find((a) => `${PRESET_PREFIX}${a.id}` === avatar)
    : null;

  return (
    <div className="relative flex min-h-screen animate-pn-fade flex-col px-[6vw] py-10">
      <header className="flex items-center gap-4">
        <Button variant="consoleGhost" size="roundSm" onClick={onCancel} aria-label="Voltar">
          <ArrowLeft />
        </Button>
        <div>
          <h1 className="text-2xl font-light">Criar perfil</h1>
          <p className="text-sm text-subtle">
            Usuário {profileNumber} de {MAX_PROFILES}
          </p>
        </div>
      </header>

      <form
        className="mt-10 grid flex-1 gap-12 lg:grid-cols-[minmax(16rem,22rem)_1fr]"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <section className="flex flex-col items-center gap-6 lg:items-start">
          <div className="rounded-full p-1 shadow-[var(--shadow-selected)]">
            {avatar ? (
              <ProfileAvatar avatar={avatar} name={previewName} className="size-44" />
            ) : (
              <span className="flex size-44 items-center justify-center rounded-full pn-glass text-5xl font-light text-subtle">
                {previewName.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div className="text-center lg:text-left">
            <p className="text-2xl font-medium">{previewName}</p>
            <p className="mt-1 text-sm text-subtle">
              {avatarLabel ? `${avatarLabel.name} · ${avatarLabel.game}` : avatar ? "Imagem personalizada" : "Escolha uma foto ao lado"}
            </p>
          </div>

          <label className="w-full max-w-sm">
            <span className="mb-2 block text-sm font-medium text-muted-foreground">Nome do usuário</span>
            <input
              autoFocus
              value={name}
              maxLength={MAX_NAME_LENGTH}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="Como devemos chamar você?"
              className="h-12 w-full rounded-full border border-input bg-muted px-5 text-base text-foreground outline-none transition placeholder:text-subtle focus:border-selected focus:bg-accent"
            />
            <span className="mt-2 block text-right text-xs text-subtle">
              {name.trim().length}/{MAX_NAME_LENGTH}
            </span>
          </label>
        </section>

        <section className="flex flex-col">
          <h2 className="mb-1 text-lg font-medium">Foto de perfil</h2>
          <p className="mb-6 text-sm text-subtle">Personagens de jogos ou uma imagem sua.</p>
          <AvatarSelection
            className="max-w-4xl"
            value={avatar}
            onChange={(a) => {
              setAvatar(a);
              setError(null);
            }}
          />

          <div className="mt-auto flex flex-wrap items-center justify-end gap-4 pt-10">
            {error && <p className="mr-auto text-sm text-destructive" role="alert">{error}</p>}
            <Button type="button" variant="consoleGhost" size="pill" onClick={onCancel}>
              Cancelar
            </Button>
            <Button type="submit" variant={ready ? "selected" : "console"} size="pill" disabled={!ready}>
              Criar perfil
            </Button>
          </div>
        </section>
      </form>
    </div>
  );
}
