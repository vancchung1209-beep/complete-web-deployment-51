import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { buildHtml, fetchOriginal, type SiteData } from "@/lib/site-content";

// The original HTML stays byte-for-byte in public/thinh-gia.html; saved admin edits are applied on top.
export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Thịnh Gia – 盛家" }] }),
  component: Index,
});

function Index() {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let url = "";
    (async () => {
      const [html, res, auth] = await Promise.all([
        fetchOriginal(),
        supabase.from("site_content").select("data").eq("id", "main").maybeSingle(),
        supabase.auth.getSession(),
      ]);
      const data = (res.data?.data ?? {}) as SiteData;
      url = URL.createObjectURL(new Blob([buildHtml(html, data, { entry: auth.data.session ? "admin" : "login" })], { type: "text/html" }));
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
