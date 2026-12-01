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

- The site is the user's uploaded HTML kept byte-for-byte in public/thinh-gia.html and shown full-screen on /; never edit or trim it (user requires the code unchanged).
- Admin edits are stored in Cloud table site_content (row id "main": D, N, texts) and applied in the browser by src/lib/site-content.ts (JSON swap + text map), so the original file never changes.
- Admin = role "admin" in user_roles; public sign-up is disabled and emails auto-confirm (owner asked for no email verification). Sign-in at /dang-nhap, admin at /quan-tri.
- The footer sign-in/admin button is injected by buildHtml (entry option) and asks the parent window via postMessage to navigate; a top-level or relative link fails inside the blob page and the editor preview.
- Text edits are also applied (substring) to member JSON and data-n/data-s/data-d/title attributes, so the page search finds edited wording.
- Image edits live in site_content.data.images keyed by <img> position; files sit in the private site-images bucket (workspace blocks public buckets) with anon read policy, downloaded into object URLs before building the page.
- Member photos: optional "photo" field (storage path in site-images) on any member row, shown above #dtext in the detail panel by matching #dname; page polish CSS + credit line injected via PAGE_CSS in buildHtml.
- Admin loads session, role, page file and saved edits in parallel; fetchOriginal() caches the 7.7MB file per visit so switching home↔admin does not refetch.
