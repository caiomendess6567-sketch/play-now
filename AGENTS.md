<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Preserve the imported TanStack route layout and physical controller provider; shared refinements extend existing flows without replacing input logic.
- Device console profiles remain device-scoped, not hosted auth identities; external Steam OpenID and public provider APIs retain their original owners.
- Keep customization tokens in the global stylesheet and service views registry-based; downloaded imagery uses asset pointers and backgrounds use official landscape art.
- A shared event-based synthesized sound layer handles mouse, keyboard and controller-generated events; never ship proprietary console recordings.
- Respect provider frame restrictions; open full third-party sites officially instead of proxying or injecting scripts across origins.

- Xbox Cloud Gaming lives in `src/services/xbox/*` (server: Microsoft device-code login, XSTS/xCloud tokens, whitelisted xCloud proxy) and `src/lib/xcloud/*` (browser WebRTC player, input packets, 2-pad slots) — ported from XStreaming (AGPL-3.0, see THIRD_PARTY_NOTICES.md); keep that notice when touching them.
- Embedded services (`/assistir/$appId`) must exit with an explicit navigate, never history.back() — iframe navigations push their own history entries.
- A media service is listed only after it was verified to render inside an iframe (no X-Frame-Options/CSP frame-ancestors block).
- The xCloud player builds its RTCPeerConnection in XStreaming's order (data channels input/chat/control/message, then audio sendrecv, then video recvonly): the Xbox only sends video for that SDP layout (guarded by player.test.ts).
- One xCloud session per tab lives in the module-level controller in `src/services/xbox/stream.ts` (pure timing/state rules in `stream-rules.ts`); routes only acquire/release it, so React re-renders or StrictMode never request a second console.
- Game lists come only from real provider data (xCloud catalog, Steam library); there is no demo collection — never reintroduce fictional games, sessions or achievements.
- Cards and tiles use the solid classes in the global stylesheet (`pn-solid`, `pn-shortcut-tile`, `pn-pad-tile`) instead of translucent glass; the Jogos home panel is the PS5-style widget grid (`HomeWidgets`, `pn-widget*`, fixed grid areas) fed only by real data.

- Shared React contexts live in their own module, separate from their provider component, so dev hot reloads never recreate them and drop the provider.
- Phone home-screen support is manifest-only with same-origin icons and root start URL; do not add an app-shell service worker or modify streaming, authentication, or desktop packaging for installation metadata.
