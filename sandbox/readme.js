// README를 화면용으로 바꿔 보여 줍니다. 문서 속 스크립트와 위험한 요소는 제거합니다.
const q = new URL(location.href).searchParams, base = q.get("base"), path = q.get("path"), web = q.get("web"), doc = document.getElementById("doc"), memo = q.has("memo");
if (!memo) doc.textContent = q.get("wait");
const say = (m) => parent.postMessage(m, "*"), fit = () => say({ type: "height", h: doc.offsetHeight });
const outside = (u) => /^([a-z][a-z\d+.-]*:|\/\/)/i.test(u);
const local = (u) => { const x = new URL(u, "http://x/" + (u.startsWith("/") ? "" : path)); return x.pathname.slice(1); }; // 저장소 안의 상대 주소
const asset = (u) => (outside(u) ? u.replace(/^(https:\/\/github\.com\/[^/]+\/[^/]+)\/blob\//, "$1/raw/") : base + local(u));
function markdown(text) {
  const html = marked.parse(text.replace(/^---\n[\s\S]*?\n---\n/, ""), { gfm: true, breaks: memo });
  doc.replaceChildren(DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT: true, FORBID_TAGS: ["style", "form", "button", "iframe", "select", "textarea"], FORBID_ATTR: ["style", "srcset"] }));
  for (const e of doc.querySelectorAll("source")) if (e.closest("picture")) e.remove();
  for (const e of doc.querySelectorAll("[src]")) { const u = e.getAttribute("src"); if (memo && !outside(u)) e.remove(); else e.src = asset(u); }
  for (const v of doc.querySelectorAll("video")) { v.controls = true; if (v.hasAttribute("poster")) v.poster = asset(v.getAttribute("poster")); }
  let n = 0;
  for (const i of doc.querySelectorAll("input")) { if (i.type !== "checkbox") { i.remove(); continue; } i.disabled = !memo; i.dataset.n = n++; i.closest("li")?.classList.add("task"); }
  const used = {};
  for (const h of doc.querySelectorAll("h1,h2,h3,h4,h5,h6")) { let s = h.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-"); if (used[s] != null) s += "-" + ++used[s]; else used[s] = 0; h.dataset.slug = s; }
}
(async () => {
  if (memo) {
    document.documentElement.classList.add("memo");
    addEventListener("message", ({ data: d, source }) => { if (source === parent && d?.type === "text") { markdown(d.text); fit(); } });
    say({ type: "ready" });
  } else {
  const r = await fetch(base + path.split("/").map(encodeURIComponent).join("/") + "?text"); if (!r.ok) throw 0;
  const text = await r.text();
  if (/\.(rst|txt)$|\/?readme$/i.test(path)) { const p = document.createElement("pre"); p.textContent = text; doc.replaceChildren(p); }
  else markdown(text);
  }
  doc.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a && memo) { if (e.target.dataset.n) { e.preventDefault(); say({ type: "check", n: +e.target.dataset.n }); } else if (getSelection().isCollapsed) say({ type: "edit" }); return; }
    if (!a) return; e.preventDefault();
    const u = a.getAttribute("href");
    if (u.startsWith("#")) { const id = decodeURIComponent(u.slice(1)), t = [...doc.querySelectorAll("[id],[name],[data-slug]")].find((x) => x.dataset.slug === id.toLowerCase() || x.id === id || x.id === "user-content-" + id || x.getAttribute("name") === id); if (t) say({ type: "jump", y: t.getBoundingClientRect().top }); }
    else if (memo && !outside(u)) return;
    else say({ type: "link", url: outside(u) ? new URL(u, "https://github.com").href : web + local(u) });
  });
})().catch(() => { doc.textContent = q.get("fail"); }).finally(() => { fit(); new ResizeObserver(fit).observe(doc); });
