import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { buildHtml, fetchOriginal, resolveImageUrls, IMAGE_BUCKET, type SiteData } from "@/lib/site-content";

// The original HTML stays byte-for-byte in public/thinh-gia.html; saved admin edits are applied on top.
export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Thịnh Gia – 盛家" }, { name: "description", content: "Gia phong, gia phả và tộc nhân Thịnh Gia qua các thế hệ." }, { property: "og:title", content: "Thịnh Gia – 盛家" }, { property: "og:description", content: "Gia phong, gia phả và tộc nhân Thịnh Gia qua các thế hệ." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Index,
});

function Index() {
  const [src, setSrc] = useState<string | null>(null);
  const navigate = useNavigate();
  // The footer button inside the page asks this window to open sign-in / admin.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin) return;
      const to = (e.data as { tgNav?: string } | null)?.tgNav;
      if (to === "/dang-nhap" || to === "/quan-tri") navigate({ to });
    };
    addEventListener("message", onMsg);
    return () => removeEventListener("message", onMsg);
  }, [navigate]);
  useEffect(() => {
    let url = "";
    (async () => {
      const [html, res, auth] = await Promise.all([
        fetchOriginal(),
        supabase.from("site_content").select("data").eq("id", "main").maybeSingle(),
        supabase.auth.getSession(),
      ]);
      const data = (res.data?.data ?? {}) as SiteData;
      const urls = await resolveImageUrls(data, async (p) => (await supabase.storage.from(IMAGE_BUCKET).download(p)).data);
      url = URL.createObjectURL(new Blob([buildHtml(html, data, { entry: auth.data.session ? "admin" : "login", urls })], { type: "text/html" }));
      setSrc(url);
    })();
    return () => { if (url) URL.revokeObjectURL(url); };
  }, []);
  if (!src) return <div style={{ position: "fixed", inset: 0, background: "#0b0907" }} />;
  return (
    <iframe src={src} title="Thịnh Gia – 盛家"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0 }} />
  );
}
