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
  buildHtml, extractBase, fetchOriginal, DATASETS, FIELD_LABELS, PHOTO_FIELD,
  listPageImages, IMAGE_BUCKET,
  type DatasetId, type Row, type SiteData, type ImageEdit,
} from "@/lib/site-content";

export const Route = createFileRoute("/_authenticated/quan-tri")({
  head: () => ({ meta: [{ title: "Quản trị – Thịnh Gia" }, { name: "description", content: "Quản lý tộc nhân, hình ảnh và nội dung website Thịnh Gia." }, { property: "og:title", content: "Quản trị – Thịnh Gia" }, { property: "og:description", content: "Quản lý tộc nhân, hình ảnh và nội dung website Thịnh Gia." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

type Work = { D: Record<string, unknown>; N: Row[]; texts: Record<string, string>; images: Record<string, ImageEdit> };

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
      const [{ data: sess }, { data: roles }, html, res] = await Promise.all([
        supabase.auth.getSession(),
        supabase.from("user_roles").select("role").eq("role", "admin"),
        fetchOriginal(),
        supabase.from("site_content").select("data").eq("id", "main").maybeSingle(),
      ]);
      setEmail(sess.session?.user.email ?? "");
      setIsAdmin(!!roles?.length);
      const b = extractBase(html);
      const saved = (res.data?.data ?? {}) as SiteData;
      setOriginal(html);
      setBase({ ...b, texts: {}, images: {} });
      setWork({ D: saved.D ?? b.D, N: saved.N ?? b.N, texts: saved.texts ?? {}, images: saved.images ?? {} });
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
  if (!work || !base || isAdmin === null) return <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background text-muted-foreground"><div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-rose/30 border-t-brand-rose" />Đang tải trang quản trị…</div>;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 flex flex-col gap-2 border-b-4 border-b-brand-rose bg-primary px-3 py-2.5 text-primary-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0"><h1 className="truncate font-semibold text-brand-rose-soft">Thịnh Gia · Quản trị</h1>
          <p className="truncate text-xs text-primary-foreground/70">{email}</p></div>
        <div className="grid shrink-0 grid-cols-3 gap-1.5 sm:flex sm:gap-2">
          <Button asChild size="sm" variant="secondary"><Link to="/">Xem trang</Link></Button>
          <Button size="sm" variant="secondary" onClick={() => setPwOpen(true)}>Đổi mật khẩu</Button>
          <Button size="sm" variant="secondary" onClick={signOut}>Đăng xuất</Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6">
        <Tabs defaultValue="members">
          <TabsList className="flex h-auto w-full justify-start gap-1 overflow-x-auto sm:w-auto">
            <TabsTrigger value="members" className={TAB_CLS}>Tộc nhân</TabsTrigger>
            <TabsTrigger value="images" className={TAB_CLS}>Hình ảnh</TabsTrigger>
            <TabsTrigger value="text" className={TAB_CLS}>Sửa chữ trên trang</TabsTrigger>
            <TabsTrigger value="other" className={TAB_CLS}>Khác</TabsTrigger>
          </TabsList>
          <TabsContent value="members"><Members work={work} save={save} saving={saving} /></TabsContent>
          <TabsContent value="images"><Images original={original} work={work} save={save} saving={saving} /></TabsContent>
          <TabsContent value="text"><TextEditor original={original} work={work} save={save} saving={saving} /></TabsContent>
          <TabsContent value="other"><Other work={work} base={base} save={save} saving={saving} /></TabsContent>
        </Tabs>
      </main>
      <PasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
    </div>
  );
}

type SaveProps = { work: Work; save: (w: Work) => Promise<boolean>; saving: boolean };

// Active tab mirrors the site's own tabs: rose fill, white text.
const TAB_CLS = "data-[state=active]:bg-brand-rose data-[state=active]:text-white data-[state=active]:shadow-none";

function Members({ work, save, saving }: SaveProps) {
  const [ds, setDs] = useState<DatasetId>("D.N");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<{ index: number; row: Row } | null>(null);
  const [delIdx, setDelIdx] = useState<number | null>(null);
  const rows = getRows(work, ds);
  const fields = useMemo(() => {
    const s = new Set<string>();
    rows.forEach((r) => Object.keys(r).forEach((k) => { if (k !== PHOTO_FIELD) s.add(k); }));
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
      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {DATASETS.map((d) => (
          <Button key={d.id} size="sm" className="shrink-0" variant={ds === d.id ? "default" : "outline"} onClick={() => setDs(d.id)}>
            {d.label} ({getRows(work, d.id).length})
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex">
        <Input placeholder="Tìm…" value={q} onChange={(e) => setQ(e.target.value)} className="bg-card sm:max-w-xs" />
        <Button onClick={() => setEdit({ index: -1, row: Object.fromEntries(fields.map((f) => [f, ""])) })}>+ Thêm tộc nhân</Button>
      </div>
      <div className="space-y-2 sm:hidden">
        {shown.map(({ r, i }) => (
          <div key={i} className="rounded-lg border bg-card p-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium">{r["oc"] || r["name"] || r["who"] || `#${i + 1}`}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{cols.filter((c) => !["oc", "name", "who", "story"].includes(c) && r[c]).slice(0, 4).map((c) => r[c]).join(" · ")}</p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setEdit({ index: i, row: { ...r } })}>Sửa</Button>
                <Button size="sm" variant="destructive" onClick={() => setDelIdx(i)}>Xóa</Button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="hidden overflow-x-auto rounded-lg border bg-card sm:block">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left"><tr>
            <th className="p-2">#</th>
            {cols.map((c) => <th key={c} className="p-2 whitespace-nowrap">{FIELD_LABELS[c] ?? c}</th>)}
            <th className="p-2" />
          </tr></thead>
          <tbody>
            {shown.map(({ r, i }) => (
              <tr key={i} className="border-t">
                <td className="p-2 text-muted-foreground">{i + 1}</td>
                {cols.map((c) => <td key={c} className="max-w-[220px] truncate p-2" title={r[c]}>{r[c]}</td>)}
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
        <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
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
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex items-center gap-3 sm:col-span-2">
        {row[PHOTO_FIELD] ? <StoredImg path={row[PHOTO_FIELD]} className="h-24 w-20 rounded object-cover" /> : <div className="flex h-24 w-20 items-center justify-center rounded border border-dashed text-xs text-muted-foreground">Chưa có ảnh</div>}
        <div className="flex flex-wrap gap-2">
          <PickFile label={row[PHOTO_FIELD] ? "Đổi ảnh riêng" : "Gắn ảnh riêng"} disabled={busy}
            onFile={async (f) => { setBusy(true); const p = await uploadImage(f); setBusy(false); if (p) onChange({ ...row, [PHOTO_FIELD]: p }); }} />
          {row[PHOTO_FIELD] && <Button size="sm" variant="outline" onClick={() => { const r = { ...row }; delete r[PHOTO_FIELD]; onChange(r); }}>Bỏ ảnh</Button>}
        </div>
      </div>
      {Object.keys(row).filter((k) => k !== PHOTO_FIELD).map((k) => (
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
        <p className="text-sm text-muted-foreground">Nhấp vào chữ bất kỳ trong khung dưới để sửa trực tiếp. Nút và tab: bấm một lần để chuyển tab, bấm đúp để sửa chữ. Sửa xong bấm Lưu để cập nhật trang web. Thông tin tộc nhân nên sửa ở tab "Tộc nhân".</p>
        <Button disabled={!ready || saving} onClick={saveTexts}>{saving ? "Đang lưu…" : "Lưu chữ đã sửa"}</Button>
      </div>
      {src && <iframe ref={ref} src={src} onLoad={onLoad} title="Sửa chữ" className="h-[70vh] w-full rounded-lg border bg-muted" />}
    </div>
  );
}

function Other({ work, base, save, saving }: SaveProps & { base: Work }) {
  const [dn, setDn] = useState(String(work.D["dn"] ?? ""));
  const [tn, setTn] = useState(String(work.D["tn"] ?? ""));
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="max-w-xl space-y-6 pt-3">
      <div className="space-y-3 rounded-lg border bg-card p-4">
        <div className="space-y-1"><Label>Tổng của hồi môn</Label><Input value={dn} onChange={(e) => setDn(e.target.value)} /></div>
        <div className="space-y-1"><Label>Tổng thuế</Label><Input value={tn} onChange={(e) => setTn(e.target.value)} /></div>
        <Button disabled={saving} onClick={() => save({ ...work, D: { ...work.D, dn, tn } })}>Lưu</Button>
      </div>
      <div className="space-y-2 rounded-lg border border-destructive/30 bg-card p-4">
        <p className="text-sm">Đưa toàn bộ trang về đúng bản gốc ban đầu (xóa mọi chỉnh sửa).</p>
        <Button variant="destructive" onClick={() => setConfirm(true)}>Khôi phục bản gốc</Button>
      </div>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader><DialogTitle>Xóa mọi chỉnh sửa?</DialogTitle></DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>Hủy</Button>
            <Button variant="destructive" onClick={async () => { if (await save({ ...base, texts: {}, images: {} })) { setConfirm(false); location.reload(); } }}>Khôi phục</Button>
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
          {err && <p className="text-sm text-destructive">{err}</p>}
        </div>
        <DialogFooter><Button disabled={busy} onClick={submit}>{busy ? "Đang đổi…" : "Đổi mật khẩu"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function useStoredUrl(path?: string) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!path) { setUrl(""); return; }
    let u = "";
    supabase.storage.from(IMAGE_BUCKET).download(path).then(({ data }) => {
      if (data) { u = URL.createObjectURL(data); setUrl(u); }
    });
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [path]);
  return url;
}

function StoredImg({ path, className }: { path: string; className?: string }) {
  const url = useStoredUrl(path);
  return url ? <img src={url} alt="" className={className} /> : <div className={className + " bg-muted"} />;
}

async function uploadImage(file: File) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { contentType: file.type });
  if (error) { toast.error("Không tải ảnh lên được (tối đa 10MB, chỉ nhận file ảnh)."); return null; }
  return path;
}

function PickFile({ label, onFile, disabled }: { label: string; onFile: (f: File) => void; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={ref} type="file" accept="image/*" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
      <Button size="sm" variant="outline" disabled={disabled} onClick={() => ref.current?.click()}>{label}</Button>
    </>
  );
}

function Images({ original, work, save, saving }: SaveProps & { original: string }) {
  const list = useMemo(() => listPageImages(original), [original]);
  const [busy, setBusy] = useState(false);
  async function update(i: number, fn: (e: ImageEdit) => ImageEdit) {
    const cur = work.images[i] ?? {};
    const next = fn(cur);
    const images = { ...work.images };
    if (!next.src && !next.hide && !(next.extra ?? []).length) delete images[i]; else images[i] = next;
    await save({ ...work, images });
  }
  async function withUpload(f: File, then: (path: string) => Promise<void>) {
    setBusy(true);
    const path = await uploadImage(f);
    if (path) await then(path);
    setBusy(false);
  }
  const dis = busy || saving;
  return (
    <div className="space-y-3 pt-3">
      <p className="text-sm text-muted-foreground">Mỗi ô là một hình trên trang. Bạn có thể đổi sang ảnh khác, ẩn (xóa) ảnh, hoặc thêm ảnh mới đặt ngay sau ảnh đó.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((img, i) => {
          const e = work.images[i] ?? {};
          return (
            <div key={i} className="space-y-2 rounded-lg border bg-card p-3">
              <div className="relative">
                {e.src ? <StoredImg path={e.src} className="h-48 w-full rounded object-contain" />
                  : <img src={img.src} alt={img.alt} loading="lazy" decoding="async" className="h-48 w-full rounded object-contain" />}
                {e.hide && <span className="absolute inset-0 flex items-center justify-center rounded bg-black/60 text-sm font-medium text-white">Đã ẩn khỏi trang</span>}
              </div>
              <p className="min-w-0 truncate text-xs text-muted-foreground">{img.alt || `Hình ${i + 1}`}</p>
              <div className="flex flex-wrap gap-2">
                <PickFile label="Đổi ảnh" disabled={dis} onFile={(f) => withUpload(f, (p) => update(i, (c) => ({ ...c, src: p })))} />
                <Button size="sm" variant={e.hide ? "default" : "destructive"} disabled={dis}
                  onClick={() => update(i, (c) => ({ ...c, hide: !c.hide }))}>{e.hide ? "Hiện lại" : "Xóa ảnh"}</Button>
                <PickFile label="+ Thêm ảnh" disabled={dis} onFile={(f) => withUpload(f, (p) => update(i, (c) => ({ ...c, extra: [...(c.extra ?? []), p] })))} />
                {e.src && <Button size="sm" variant="ghost" disabled={dis} onClick={() => update(i, (c) => ({ ...c, src: undefined }))}>Dùng ảnh gốc</Button>}
              </div>
              {(e.extra ?? []).length > 0 && (
                <div className="space-y-1 border-t pt-2">
                  <p className="text-xs font-medium">Ảnh đã thêm sau ảnh này:</p>
                  <div className="flex flex-wrap gap-2">
                    {(e.extra ?? []).map((p) => (
                      <div key={p} className="space-y-1">
                        <StoredImg path={p} className="h-20 w-20 rounded object-cover" />
                        <Button size="sm" variant="ghost" className="h-6 px-2 text-xs text-destructive" disabled={dis}
                          onClick={() => update(i, (c) => ({ ...c, extra: (c.extra ?? []).filter((x) => x !== p) }))}>Xóa</Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
