import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  buildHtml, extractBase, fetchOriginal, DATASETS, FIELD_LABELS,
  type DatasetId, type Row, type SiteData,
} from "@/lib/site-content";

export const Route = createFileRoute("/_authenticated/quan-tri")({
  head: () => ({ meta: [{ title: "Quản trị – Thịnh Gia" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

type Work = { D: Record<string, unknown>; N: Row[]; texts: Record<string, string> };

function getRows(w: Work, id: DatasetId): Row[] {
  if (id === "N") return w.N;
  return ((w.D[id.slice(2)] as Row[]) ?? []);
}
function setRows(w: Work, id: DatasetId, rows: Row[]): Work {
  if (id === "N") return { ...w, N: rows };
  return { ...w, D: { ...w.D, [id.slice(2)]: rows } };
}

function Admin() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [original, setOriginal] = useState("");
  const [base, setBase] = useState<Work | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [saving, setSaving] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      setEmail(u.user?.email ?? "");
      const { data: roles } = await supabase.from("user_roles").select("role").eq("role", "admin");
      setIsAdmin(!!roles?.length);
      const [html, res] = await Promise.all([
        fetchOriginal(),
        supabase.from("site_content").select("data").eq("id", "main").maybeSingle(),
      ]);
      const b = extractBase(html);
      const saved = (res.data?.data ?? {}) as SiteData;
      setOriginal(html);
      setBase({ ...b, texts: {} });
      setWork({ D: saved.D ?? b.D, N: saved.N ?? b.N, texts: saved.texts ?? {} });
    })();
  }, []);

  async function save(next: Work) {
    setSaving(true);
    const { error } = await supabase.from("site_content")
      .update({ data: next as never, updated_at: new Date().toISOString() }).eq("id", "main");
    setSaving(false);
    if (error) { toast.error("Không lưu được, vui lòng thử lại."); return false; }
    setWork(next);
    toast.success("Đã lưu. Trang chính đã cập nhật.");
    return true;
  }

  async function signOut() {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/dang-nhap", replace: true });
  }

  if (isAdmin === false) return (
    <div className="p-10 text-center">Tài khoản này không có quyền quản trị. <Button variant="link" onClick={signOut}>Đăng xuất</Button></div>
  );
  if (!work || !base || isAdmin === null) return <div className="p-10 text-center text-stone-500">Đang tải…</div>;

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <header className="sticky top-0 z-20 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b bg-stone-900 px-4 py-3 text-stone-100 sm:flex sm:justify-between">
        <div className="min-w-0"><h1 className="truncate font-semibold text-amber-300">Thịnh Gia · Quản trị</h1>
          <p className="truncate text-xs text-stone-400">{email}</p></div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button asChild size="sm" variant="secondary"><Link to="/">Xem trang</Link></Button>
          <Button size="sm" variant="secondary" onClick={() => setPwOpen(true)}>Đổi mật khẩu</Button>
          <Button size="sm" variant="secondary" onClick={signOut}>Đăng xuất</Button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4">
        <Tabs defaultValue="members">
          <TabsList className="flex-wrap">
            <TabsTrigger value="members">Tộc nhân</TabsTrigger>
            <TabsTrigger value="text">Sửa chữ trên trang</TabsTrigger>
            <TabsTrigger value="other">Khác</TabsTrigger>
          </TabsList>
          <TabsContent value="members"><Members work={work} save={save} saving={saving} /></TabsContent>
          <TabsContent value="text"><TextEditor original={original} work={work} save={save} saving={saving} /></TabsContent>
          <TabsContent value="other"><Other work={work} base={base} save={save} saving={saving} /></TabsContent>
        </Tabs>
      </main>
      <PasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
    </div>
  );
}

type SaveProps = { work: Work; save: (w: Work) => Promise<boolean>; saving: boolean };

function Members({ work, save, saving }: SaveProps) {
  const [ds, setDs] = useState<DatasetId>("D.N");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<{ index: number; row: Row } | null>(null);
  const [delIdx, setDelIdx] = useState<number | null>(null);
  const rows = getRows(work, ds);
  const fields = useMemo(() => {
    const s = new Set<string>();
    rows.forEach((r) => Object.keys(r).forEach((k) => s.add(k)));
    return [...s];
  }, [rows]);
  const cols = fields.filter((f) => f !== "story").slice(0, 6);
  const lw = (s: string) => s.toLocaleLowerCase("vi");
  const shown = rows.map((r, i) => ({ r, i })).filter(({ r }) => !q || lw(Object.values(r).join(" ")).includes(lw(q)));

  async function commitRow(index: number, row: Row) {
    const clean: Row = {};
    Object.entries(row).forEach(([k, v]) => { if (k.trim()) clean[k.trim()] = v; });
    const next = [...rows];
    if (index < 0) next.push(clean); else next[index] = clean;
    if (await save(setRows(work, ds, next))) setEdit(null);
  }
  async function remove(index: number) {
    const next = rows.filter((_, i) => i !== index);
    if (await save(setRows(work, ds, next))) setDelIdx(null);
  }

  return (
    <div className="space-y-3 pt-3">
      <div className="flex flex-wrap gap-2">
        {DATASETS.map((d) => (
          <Button key={d.id} size="sm" variant={ds === d.id ? "default" : "outline"} onClick={() => setDs(d.id)}>
            {d.label} ({getRows(work, d.id).length})
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Input placeholder="Tìm…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs bg-white" />
        <Button onClick={() => setEdit({ index: -1, row: Object.fromEntries(fields.map((f) => [f, ""])) })}>+ Thêm tộc nhân</Button>
      </div>
      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left"><tr>
            <th className="p-2">#</th>
            {cols.map((c) => <th key={c} className="p-2 whitespace-nowrap">{FIELD_LABELS[c] ?? c}</th>)}
            <th className="p-2" />
          </tr></thead>
          <tbody>
            {shown.map(({ r, i }) => (
              <tr key={i} className="border-t">
                <td className="p-2 text-stone-400">{i + 1}</td>
                {cols.map((c) => <td key={c} className="p-2">{r[c]}</td>)}
                <td className="p-2 whitespace-nowrap text-right">
                  <Button size="sm" variant="outline" onClick={() => setEdit({ index: i, row: { ...r } })}>Sửa</Button>{" "}
                  <Button size="sm" variant="destructive" onClick={() => setDelIdx(i)}>Xóa</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>{edit && edit.index < 0 ? "Thêm tộc nhân" : "Sửa tộc nhân"}</DialogTitle></DialogHeader>
          {edit && <RowForm row={edit.row} onChange={(row) => setEdit({ ...edit, row })} />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>Hủy</Button>
            <Button disabled={saving} onClick={() => edit && commitRow(edit.index, edit.row)}>{saving ? "Đang lưu…" : "Lưu"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={delIdx !== null} onOpenChange={(o) => !o && setDelIdx(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Xóa tộc nhân này?</DialogTitle></DialogHeader>
          <p className="text-sm">{delIdx !== null && (rows[delIdx]?.["oc"] || rows[delIdx]?.["name"] || rows[delIdx]?.["who"])}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDelIdx(null)}>Hủy</Button>
            <Button variant="destructive" disabled={saving} onClick={() => delIdx !== null && remove(delIdx)}>Xóa</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RowForm({ row, onChange }: { row: Row; onChange: (r: Row) => void }) {
  const [newField, setNewField] = useState("");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {Object.keys(row).map((k) => (
        <div key={k} className={k === "story" || k === "info" || k === "home" ? "space-y-1 sm:col-span-2" : "space-y-1"}>
          <Label htmlFor={"f-" + k}>{FIELD_LABELS[k] ?? k}</Label>
          {k === "story"
            ? <Textarea id={"f-" + k} rows={6} value={row[k] ?? ""} onChange={(e) => onChange({ ...row, [k]: e.target.value })} />
            : <Input id={"f-" + k} value={row[k] ?? ""} onChange={(e) => onChange({ ...row, [k]: e.target.value })} />}
        </div>
      ))}
      <div className="flex gap-2 sm:col-span-2">
        <Input placeholder="Tên mục mới (tùy chọn)" value={newField} onChange={(e) => setNewField(e.target.value)} />
        <Button variant="outline" onClick={() => { if (newField.trim() && !(newField.trim() in row)) { onChange({ ...row, [newField.trim()]: "" }); setNewField(""); } }}>Thêm mục</Button>
      </div>
    </div>
  );
}

function TextEditor({ original, work, save, saving }: SaveProps & { original: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [src, setSrc] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const url = URL.createObjectURL(new Blob([buildHtml(original, work)], { type: "text/html" }));
    setSrc(url + "#sua-chu"); setReady(false);
    return () => URL.revokeObjectURL(url);
    // Rebuild only when entering the tab; edits stay live in the frame until saved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [original]);
  type EditWin = Window & { __tgEdit?: (on: boolean) => void; __tgCollect?: () => Record<string, string> };
  function onLoad() {
    const w = ref.current?.contentWindow as EditWin | null;
    w?.__tgEdit?.(true); setReady(true);
  }
  async function saveTexts() {
    const w = ref.current?.contentWindow as EditWin | null;
    const changes = w?.__tgCollect?.() ?? {};
    const texts = { ...work.texts };
    Object.entries(changes).forEach(([k, v]) => { if (v === k) delete texts[k]; else texts[k] = v; });
    await save({ ...work, texts });
  }
  return (
    <div className="space-y-2 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-stone-600">Nhấp vào chữ bất kỳ trong khung dưới để sửa trực tiếp, rồi bấm Lưu. Thông tin tộc nhân nên sửa ở tab "Tộc nhân".</p>
        <Button disabled={!ready || saving} onClick={saveTexts}>{saving ? "Đang lưu…" : "Lưu chữ đã sửa"}</Button>
      </div>
      {src && <iframe ref={ref} src={src} onLoad={onLoad} title="Sửa chữ" className="h-[75vh] w-full rounded-lg border bg-black" />}
    </div>
  );
}

function Other({ work, base, save, saving }: SaveProps & { base: Work }) {
  const [dn, setDn] = useState(String(work.D["dn"] ?? ""));
  const [tn, setTn] = useState(String(work.D["tn"] ?? ""));
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="max-w-xl space-y-6 pt-3">
      <div className="space-y-3 rounded-lg border bg-white p-4">
        <div className="space-y-1"><Label>Tổng của hồi môn</Label><Input value={dn} onChange={(e) => setDn(e.target.value)} /></div>
        <div className="space-y-1"><Label>Tổng thuế</Label><Input value={tn} onChange={(e) => setTn(e.target.value)} /></div>
        <Button disabled={saving} onClick={() => save({ ...work, D: { ...work.D, dn, tn } })}>Lưu</Button>
      </div>
      <div className="space-y-2 rounded-lg border border-red-200 bg-white p-4">
        <p className="text-sm">Đưa toàn bộ trang về đúng bản gốc ban đầu (xóa mọi chỉnh sửa).</p>
        <Button variant="destructive" onClick={() => setConfirm(true)}>Khôi phục bản gốc</Button>
      </div>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader><DialogTitle>Xóa mọi chỉnh sửa?</DialogTitle></DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>Hủy</Button>
            <Button variant="destructive" onClick={async () => { if (await save({ ...base, texts: {} })) { setConfirm(false); location.reload(); } }}>Khôi phục</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [cur, setCur] = useState(""); const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function submit() {
    setErr("");
    if (pw.length < 6) return setErr("Mật khẩu mới cần ít nhất 6 ký tự.");
    if (pw !== pw2) return setErr("Hai lần nhập mật khẩu mới không khớp.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw, current_password: cur } as never);
    setBusy(false);
    if (error) return setErr("Không đổi được mật khẩu. Kiểm tra lại mật khẩu hiện tại.");
    toast.success("Đã đổi mật khẩu.");
    setCur(""); setPw(""); setPw2(""); onOpenChange(false);
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Đổi mật khẩu</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1"><Label htmlFor="cur">Mật khẩu hiện tại</Label><Input id="cur" type="password" value={cur} onChange={(e) => setCur(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="pw1">Mật khẩu mới</Label><Input id="pw1" type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="pw2">Nhập lại mật khẩu mới</Label><Input id="pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
          {err && <p className="text-sm text-red-600">{err}</p>}
        </div>
        <DialogFooter><Button disabled={busy} onClick={submit}>{busy ? "Đang đổi…" : "Đổi mật khẩu"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
