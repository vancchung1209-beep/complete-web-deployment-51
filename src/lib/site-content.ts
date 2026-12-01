// Builds the displayed page from the untouched original HTML plus the admin's saved edits.
export type Row = Record<string, string>;
export type SiteData = {
  D?: Record<string, unknown> | null;
  N?: Row[] | null;
  texts?: Record<string, string>;
  // Keyed by the image's position among the page's <img> tags; values are storage paths.
  images?: Record<string, ImageEdit>;
};
export type ImageEdit = { src?: string | undefined; hide?: boolean | undefined; extra?: string[] | undefined };
export const IMAGE_BUCKET = "site-images";

export const BASE_URL = "/thinh-gia.html";
const D_START = "<script>(function(){var D=";
const D_END = ",N=D.N,K=D.K,";
const N_START = "<script>(function(){var N=";
const N_END = ",$=function(i)";

function locate(html: string, start: string, end: string) {
  const a = html.indexOf(start);
  if (a < 0) return null;
  const s = a + start.length;
  const e = html.indexOf(end, s);
  if (e < 0) return null;
  return [s, e] as const;
}

function toScriptJson(v: unknown) {
  return JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

export function extractBase(html: string): { D: Record<string, unknown>; N: Row[] } {
  const d = locate(html, D_START, D_END);
  const n = locate(html, N_START, N_END);
  return {
    D: d ? JSON.parse(html.slice(d[0], d[1])) : {},
    N: n ? JSON.parse(html.slice(n[0], n[1])) : [],
  };
}

function replaceJson(html: string, start: string, end: string, value: unknown) {
  const p = locate(html, start, end);
  if (!p) return html;
  return html.slice(0, p[0]) + toScriptJson(value) + html.slice(p[1]);
}

const TEXT_SCRIPT = `(function(){var M=__MAP__,R={},O=new WeakMap();for(var k in M)R[M[k]]=k;
function fix(n){var t=n.data.trim();if(t&&Object.prototype.hasOwnProperty.call(M,t))n.data=n.data.replace(t,function(){return M[t]})}
function walk(root,f){if(root.nodeType===3){f(root);return}var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),n;while((n=w.nextNode()))f(n)}
function ok(n){var p=n.parentNode;return p&&!/^(SCRIPT|STYLE|NOSCRIPT)$/.test(p.nodeName)}
walk(document.body,function(n){if(ok(n))fix(n)});
var KS=Object.keys(M).filter(function(k){return k.length>=2}).sort(function(a,b){return b.length-a.length});
function attrs(root){if(!KS.length||root.nodeType!==1)return;var els=[root].concat([].slice.call(root.querySelectorAll('[data-n],[data-s],[data-d],[title]')));els.forEach(function(e){['data-n','data-s','data-d','title'].forEach(function(a){var v=e.getAttribute&&e.getAttribute(a);if(!v)return;var nv=v;KS.forEach(function(k){if(nv.indexOf(k)>=0)nv=nv.split(k).join(M[k])});if(nv!==v)e.setAttribute(a,nv)})})}
attrs(document.body);
var ED=false;
new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(x){if(x.nodeType===1||x.nodeType===3){walk(x,function(n){if(ok(n)){fix(n);if(ED&&!O.has(n))O.set(n,n.data)}});attrs(x)}})})}).observe(document.body,{childList:true,subtree:true});
document.addEventListener('click',function(e){if(!ED)return;var l=e.target.closest&&e.target.closest('a[href^="#"]');if(l&&l.getAttribute('href').length>1){e.preventDefault();location.hash=l.getAttribute('href');scrollTo(0,0)}},true);
document.addEventListener('dblclick',function(e){if(!ED)return;var el=e.target.closest&&e.target.closest('button,a,[role=tab],summary,label,option');if(!el)return;e.preventDefault();e.stopPropagation();var ns=[];walk(el,function(n){if(ok(n)&&n.data.trim())ns.push(n)});ns.forEach(function(n){var v=prompt('Sửa chữ của nút / tab:',n.data.trim());if(v!==null&&v.trim())n.data=n.data.replace(n.data.trim(),v.trim())})},true);
window.__tgEdit=function(on){ED=on;if(on){walk(document.body,function(n){if(ok(n)&&!O.has(n))O.set(n,n.data)})}document.body.contentEditable=on?'true':'false';document.body.spellcheck=false};
window.__tgCollect=function(){var out={};walk(document.body,function(n){var o=O.get(n);if(o===undefined||o===n.data)return;var ot=o.trim();if(!ot)return;var base=R[ot]||ot;out[base]=n.data.trim()});return out};
})();`;

// Built-in wording changes the owner asked for (original file stays untouched).
const DEFAULT_TEXTS: Record<string, string> = {
  "第一章 · GIA TỘC": "· GIA TỘC ·",
  "第三章 · THẾ ĐIỂN": "· THẾ ĐIỂN ·",
  "第四章 · THẾ ĐIỂN": "· THẾ ĐIỂN ·",
};

// Small sign-in / admin entry added at the page footer (outside the original file).
function loginScript(kind: "login" | "admin") {
  const href = kind === "admin" ? "/quan-tri" : "/dang-nhap";
  const label = kind === "admin" ? "Trang quản trị" : "Đăng nhập quản trị";
  return `<script>(function(){var f=document.querySelector('footer')||document.body;var d=document.createElement('div');d.style.cssText='margin-top:8px;text-align:center';var a=document.createElement('a');a.href=location.origin+'${href}';a.onclick=function(e){e.preventDefault();parent.postMessage({tgNav:'${href}'},location.origin)};a.textContent='${label}';a.setAttribute('data-tg-login','');a.style.cssText='display:inline-block;padding:3px 11px;border:1px solid #e58aa8;border-radius:999px;background:#ffffffb3;color:#9c3f63;font-size:10.5px;letter-spacing:.08em;text-decoration:none';d.appendChild(a);f.appendChild(d)})();</script>`;
}

// Text edits also flow into member data, so the page's search boxes find the new wording.
function applyTexts<T>(v: T, map: [string, string][]): T {
  if (typeof v === "string") {
    let s: string = v;
    for (const [k, n] of map) if (s.includes(k)) s = s.split(k).join(n);
    return s as T;
  }
  if (Array.isArray(v)) return v.map((x) => applyTexts(x, map)) as T;
  if (v && typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) o[k] = applyTexts(x, map);
    return o as T;
  }
  return v;
}

function imageScript(images: Record<string, ImageEdit>, urls: Record<string, string>) {
  const im: Record<string, ImageEdit> = {};
  for (const [k, v] of Object.entries(images)) {
    im[k] = { hide: v.hide, src: v.src ? urls[v.src] : undefined, extra: (v.extra ?? []).map((p) => urls[p]).filter((u): u is string => !!u) };
  }
  return `<script>(function(){var IM=${toScriptJson(im)};var imgs=[].slice.call(document.querySelectorAll('img'));
imgs.forEach(function(img,i){var o=IM[i];if(!o)return;if(o.src){img.src=o.src;img.removeAttribute('srcset')}var host=img.parentNode&&img.parentNode.tagName==='FIGURE'?img.parentNode:img;
(o.extra||[]).slice().reverse().forEach(function(u){var c=host.cloneNode(true);var ci=c.tagName==='IMG'?c:c.querySelector('img');ci.src=u;ci.removeAttribute('srcset');c.style.display='';c.onclick=function(){c.classList.toggle('zoom')};host.parentNode.insertBefore(c,host.nextSibling)});
if(o.hide)host.style.display='none'})})();</script>`;
}

export function buildHtml(original: string, data: SiteData, opts: { entry?: "login" | "admin"; urls?: Record<string, string> } = {}) {
  let html = original;
  const texts = { ...DEFAULT_TEXTS, ...(data.texts ?? {}) };
  const map = Object.entries(texts).filter(([k]) => k.length >= 2).sort((a, b) => b[0].length - a[0].length);
  if (data.D || map.length) {
    const base = data.D && data.N ? null : extractBase(original);
    html = replaceJson(html, D_START, D_END, applyTexts(data.D ?? base!.D, map));
    html = replaceJson(html, N_START, N_END, applyTexts(data.N ?? base!.N, map));
  } else if (data.N) html = replaceJson(html, N_START, N_END, data.N);
  const photos = collectPhotos(data, opts.urls ?? {}, map);
  const entry = PAGE_CSS + (Object.keys(photos).length ? photoScript(photos) : "") + (opts.entry ? loginScript(opts.entry) : "") + (data.images ? imageScript(data.images, opts.urls ?? {}) : "");
  const script = MOBILE_NAV_CSS + entry + "<script>" + TEXT_SCRIPT.replace("__MAP__", () => toScriptJson(texts)) + "</script>";
  const i = html.lastIndexOf("</body>");
  return i < 0 ? html + script : html.slice(0, i) + script + html.slice(i);
}

// Member photos: field "photo" on any member row holds a storage path; shown in the detail panel by name.
export const PHOTO_FIELD = "photo";
function rowName(r: Row) { return r["oc"] || r["name"] || r["who"] || ""; }
function allRows(data: SiteData): Row[] {
  const out: Row[] = [];
  const D = (data.D ?? {}) as Record<string, unknown>;
  for (const k of ["N", "K", "DW", "TX", "KT"]) if (Array.isArray(D[k])) out.push(...(D[k] as Row[]));
  if (data.N) out.push(...data.N);
  return out;
}
function collectPhotos(data: SiteData, urls: Record<string, string>, map: [string, string][]) {
  const out: Record<string, string> = {};
  for (const r of allRows(data)) {
    const p = r[PHOTO_FIELD]; const n = rowName(r);
    if (p && n && urls[p]) { out[n] = urls[p]; out[applyTexts(n, map)] = urls[p]; }
  }
  return out;
}
function photoScript(photos: Record<string, string>) {
  return `<script>(function(){var P=${toScriptJson(photos)};var dn=document.getElementById('dname'),dt=document.getElementById('dtext');if(!dn||!dt)return;
var im=document.createElement('img');im.id='tgPhoto';im.alt='';im.style.cssText='display:none;width:140px;height:170px;object-fit:cover;border-radius:10px;margin:6px auto 12px;box-shadow:0 4px 14px #0002';dt.parentNode.insertBefore(im,dt);
function up(){var n=(dn.textContent||'').trim(),u=P[n];if(u){im.src=u;im.style.display='block'}else{im.removeAttribute('src');im.style.display='none'}}
new MutationObserver(up).observe(dn,{childList:true,characterData:true,subtree:true});up()})();</script>`;
}

// Page polish: readable intro heading, lower footer wave, smaller footer text, credit line.
const PAGE_CSS = `<style>#gioi-thieu .section-head{max-width:820px;margin-left:auto;margin-right:auto;background:rgba(255,255,255,.72);padding:10px 22px;border-radius:14px;box-shadow:0 4px 18px rgba(255,255,255,.6)}#gioi-thieu .section-head h2,#gioi-thieu .section-head p{text-shadow:0 0 6px #fff,0 0 12px #fff}
:root{--tg-footer-surface:#ffdcec;--tg-footer-ink:#9c3f63;--tg-footer-muted:#a8557a}
footer{padding:16px 12px!important;font-size:13px!important;margin-top:44px!important;background:var(--tg-footer-surface)!important;color:var(--tg-footer-ink)!important;border:0!important;box-shadow:none!important}footer small{font-size:10px!important;color:var(--tg-footer-muted)!important}
footer::before{height:36px!important;bottom:calc(100% - 1px)!important;opacity:1!important;background:var(--tg-footer-surface)!important;mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 60'%3E%3Cpath d='M0 32Q20 12 40 32T80 32T120 32T160 32V60H0Z'/%3E%3C/svg%3E");mask-repeat:repeat-x;mask-position:bottom;mask-size:96px 36px}
.tg-credit{text-align:center;font-size:8px;letter-spacing:.12em;color:#9c3f63;opacity:.85;margin:8px 0 0}
#gioi-thieu .section-head::after{border-bottom:0!important;height:3px!important}</style>
<script>window.addEventListener('load',function(){setTimeout(function(){var s=document.querySelector('footer');if(!s)return;var p=document.createElement('p');p.className='tg-credit';p.textContent='WEBSITE ĐƯỢC THIẾT KẾ BỞI CHÍ QUY';s.appendChild(p)},0)});</script>`;

// Compact, balanced top menu on phones (overrides only; original file untouched).
const MOBILE_NAV_CSS = `<style>@media(max-width:640px){nav{flex-wrap:nowrap!important;width:calc(100vw - 20px)!important;max-width:420px!important;margin-top:-18px!important;padding:3px!important;gap:2px!important;border-width:1px!important;border-radius:999px!important;box-shadow:0 3px 10px #26365f22!important}nav a{flex:1 1 0;min-width:0;white-space:nowrap!important;text-align:center;font-size:11.5px!important;letter-spacing:.03em!important;padding:6px 4px!important;line-height:1.2;border-radius:999px!important}nav .nx{display:none!important}}@media(max-width:360px){nav a{font-size:10.5px!important;letter-spacing:0!important;padding:6px 2px!important}}</style>`;

// Fetched once per visit and shared by the home page and admin (the file is ~7.7MB).
let originalP: Promise<string> | null = null;
export function fetchOriginal() {
  if (!originalP) originalP = fetch(BASE_URL).then((r) => r.text()).catch((e) => { originalP = null; throw e; });
  return originalP;
}

export const FIELD_LABELS: Record<string, string> = {
  oc: "Họ tên", who: "Người đảm nhận", pos: "Vị trí trong gia", age: "Tuổi", sex: "Giới tính",
  gen: "Đời", chi: "Chi hệ", vien: "Viện", ph: "Phòng", st: "Báo danh", flag: "Vai vế",
  info: "Chức vụ / thông tin khác", home: "Nơi ngụ", story: "Kịch bản", dow: "Của hồi môn",
  tax: "Thuế", fund: "Quỹ", paid: "Đã chuyển tiền", name: "Tên", head: "Người đứng đầu",
  staff: "Nhân sự", kind: "Loại hình", area: "Khu vực", v: "Ô trống (ghi 1 nếu trống)",
};

export const DATASETS = [
  { id: "D.N", label: "Mùa 1 · Nhân vật" },
  { id: "D.K", label: "Mùa 1 · Báo danh" },
  { id: "D.DW", label: "Mùa 1 · Của hồi môn" },
  { id: "D.TX", label: "Mùa 1 · Thuế" },
  { id: "D.KT", label: "Mùa 1 · Kinh thương" },
  { id: "N", label: "Mùa 2 · Nhân vật" },
] as const;
export type DatasetId = (typeof DATASETS)[number]["id"];

// Downloads every stored image the edits use (the bucket is private) into local object URLs.
export async function resolveImageUrls(
  data: SiteData,
  download: (path: string) => Promise<Blob | null>,
): Promise<Record<string, string>> {
  const paths = new Set<string>();
  Object.values(data.images ?? {}).forEach((v) => {
    if (v.src) paths.add(v.src);
    (v.extra ?? []).forEach((p) => paths.add(p));
  });
  allRows(data).forEach((r) => { if (r[PHOTO_FIELD]) paths.add(r[PHOTO_FIELD]); });
  const out: Record<string, string> = {};
  await Promise.all([...paths].map(async (p) => {
    const b = await download(p);
    if (b) out[p] = URL.createObjectURL(b);
  }));
  return out;
}

export function listPageImages(original: string): { src: string; alt: string }[] {
  const doc = new DOMParser().parseFromString(original, "text/html");
  return [...doc.querySelectorAll("img")].map((i) => ({ src: i.getAttribute("src") ?? "", alt: i.getAttribute("alt") ?? "" }));
}
