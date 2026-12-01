import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/dang-nhap")({
  head: () => ({ meta: [{ title: "Đăng nhập quản trị – Thịnh Gia" }, { name: "robots", content: "noindex" }] }),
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
    <div className="flex min-h-screen items-center justify-center bg-stone-950 px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl border border-amber-900/40 bg-stone-900 p-6 text-stone-100">
        <h1 className="text-xl font-semibold text-amber-300">Thịnh Gia · Quản trị</h1>
        <div className="space-y-1"><Label htmlFor="email">Email</Label>
          <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="bg-stone-950" /></div>
        <div className="space-y-1"><Label htmlFor="pw">Mật khẩu</Label>
          <Input id="pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="bg-stone-950" /></div>
        {err && <p className="text-sm text-red-400">{err}</p>}
        <Button type="submit" disabled={busy} className="w-full bg-amber-600 text-stone-950 hover:bg-amber-500">{busy ? "Đang đăng nhập…" : "Đăng nhập"}</Button>
      </form>
    </div>
  );
}
