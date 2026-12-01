import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/dang-nhap")({
  head: () => ({ meta: [{ title: "Đăng nhập quản trị – Thịnh Gia" }, { name: "description", content: "Đăng nhập tài khoản quản trị website Thịnh Gia." }, { property: "og:title", content: "Đăng nhập quản trị – Thịnh Gia" }, { property: "og:description", content: "Đăng nhập tài khoản quản trị website Thịnh Gia." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: SignIn,
});

function SignIn() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) { setErr("Email hoặc mật khẩu không đúng."); return; }
    navigate({ to: "/quan-tri" });
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-lg border bg-card p-6 text-card-foreground">
        <h1 className="text-xl font-semibold text-primary">Thịnh Gia · Quản trị</h1>
        <div className="space-y-1"><Label htmlFor="email">Email</Label>
          <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="bg-background" /></div>
        <div className="space-y-1"><Label htmlFor="pw">Mật khẩu</Label>
          <Input id="pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="bg-background" /></div>
        {err && <p className="text-sm text-destructive">{err}</p>}
        <Button type="submit" disabled={busy} className="w-full">{busy ? "Đang đăng nhập…" : "Đăng nhập"}</Button>
      </form>
    </div>
  );
}
