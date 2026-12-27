import { t, tr, lang, setLang, LANGUAGES } from "./lang.js";
const $ = (s) => document.querySelector(s);
const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c.filter((x) => x != null)); return e; };
const api = async (path, body) => {
  let r;
  try { r = await fetch("/api/" + path, { method: body ? "POST" : "GET", headers: { "x-my-fork": "1" }, body: body && JSON.stringify(body) }); }
  catch { throw new Error(t("프로그램에 문제가 생겼습니다. 앱을 종료한 뒤 다시 열어 주세요.")); }
  const d = await r.json();
  if (!r.ok) { if (r.status === 401 && state.session) { showLogin(); } throw new Error(d.error); }
  return d;
};
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const state = { session: null, repos: [], repo: null, cat: null, q: "", shown: 60, fav: false, tab: null, wide: false, favs: new Set(), memos: {} };
const LIVE = () => JSON.stringify([t("스타일 파일을 불러오지 못했습니다."), t("다른 파일과 함께 써야 하는 셰이더라 단독으로 재생할 수 없습니다."), t("이 컴퓨터에서 3D 그래픽을 사용할 수 없습니다."), t("전용 입력값이 필요한 셰이더라 단독으로 재생할 수 없습니다."), t("Lottie 애니메이션 파일이 아닙니다."), t("미리보기를 불러오지 못했습니다.")]);
const label = (l) => (l.startsWith("미리보기") ? t("미리보기") + l.slice(4) : t(l)); // 영상 이름 (미리보기1 같은 번호는 유지)
let autoplay = store.get("autoplay") ? store.get("autoplay") === "1" : !matchMedia("(prefers-reduced-motion: reduce)").matches;

// ── 로그인 ──
let attemptNo = 0, run = 0;
const loginError = (m) => { $("#login-error").textContent = m ?? ""; $("#login-error").hidden = !m; };
// 로그인 화면의 네 가지 모습: 첫 로그인, 계정 변경(기존 계정 유지), 로그아웃한 뒤, 오류
let loginWords = null;
function loginText(words, live, back) {
  loginWords = words; const [title, lede] = words();
  $("#l-title").textContent = title; $("#l-lede").textContent = lede; $("#l-cancel").hidden = !back;
  $("#login").classList.toggle("quiet", !live); $("#l-open").hidden = live; $("#l-wait").hidden = true;
  $("#app").hidden = true; $("#login").hidden = false; loginError();
}
const HELLO = "GitHub 아이디와 비밀번호로 로그인하면 포크한 저장소의 효과와 모션 그래픽을 찾아 보여 드립니다.";
function leave() { memo.leave(); state.session = null; state.memos = {}; run++; stopAll(); state.repos = []; $("#view").replaceChildren(); }
function showLogin() { leave(); loginText(() => ["My Fork", t(HELLO)], true, false); return githubLogin(); }
function showSignedOut() { leave(); attemptNo++; loginText(() => [t("로그아웃했습니다"), t("다시 보려면 로그인해 주세요. 즐겨찾기와 메모는 그대로 남아 있습니다.")], false, false); }
function switchAccount() {
  if (!state.session) return showLogin();
  loginText(() => [t("계정 변경"), t("새 계정으로 로그인해 주세요. 로그인이 끝날 때까지 지금 계정(@{0})을 유지합니다.", state.session.login)], true, true);
  return githubLogin();
}
function backToApp() { attemptNo++; api("login/window/close", {}).catch(() => {}); $("#login").hidden = true; $("#app").hidden = false; plan(0); }
$("#l-cancel").onclick = backToApp;
// 오른쪽에 GitHub 로그인 화면이 열리고, 로그인이 끝나면 자동으로 넘어갑니다.
async function githubLogin() {
  const me = ++attemptNo;
  $("#login").classList.remove("quiet"); $("#l-open").hidden = true; $("#l-wait").hidden = true;
  const watchHost = setInterval(async () => { try { const s = await api("login/window"); if (me !== attemptNo) return; $("#l-host").textContent = s.host; $("#l-wait").hidden = !s.done; } catch {} }, 700);
  try { const r = await api("login/window", {}); if (me === attemptNo && r.session) { await enter(r.session); } }
  catch (e) { if (me === attemptNo) { $("#login").classList.add("quiet"); loginError(e.message); $("#l-open").hidden = false; $("#l-wait").hidden = true; } }
  finally { clearInterval(watchHost); }
}
const attempt = (fn) => async (ev) => {
  ev?.preventDefault(); loginError();
  const b = ev?.submitter ?? ev?.currentTarget; if (b) b.disabled = true;
  try { await fn(); } catch (e) { loginError(e.message); } finally { if (b) b.disabled = false; }
};
const enter = (s) => { memo.leave(); attemptNo++; api("login/window/close", {}).catch(() => {}); state.session = s; loginError(); $("#t-in").value = ""; return openApp(true); };
$("#l-open").onclick = () => (state.session ? switchAccount() : showLogin());
$("#token").onsubmit = attempt(async () => enter(await api("login/token", { token: $("#t-in").value })));
$("#guest").onsubmit = attempt(async () => enter(await api("login/guest", { login: $("#g-in").value })));
const logout = async () => { await memo.save(); await api("logout", {}); showSignedOut(); };

// ── 포크 목록 ──
const header = (s) => { state.session = s; $("#avatar").src = s.avatar; $("#who-name").textContent = s.name; $("#who").href = `https://github.com/${s.login}`; $("#who-sub").textContent = s.guest ? t("로그인 없이 보는 중") : `@${s.login}`; };
let checked = 0; // 마지막으로 포크 목록을 확인한 시각
async function openApp(refresh) {
  const me = ++run;
  $("#login").hidden = true; $("#app").hidden = false; header(state.session);
  state.repo = null; state.fav = false; state.tab = null; state.repos = []; $("#r-note").textContent = "";
  $("#repos").replaceChildren(); $("#view").replaceChildren(el("p", { className: "empty", textContent: t("포크한 저장소를 불러오고 있습니다.") }));
  try { const d = await api("forks" + (refresh ? "?refresh=1" : "")); if (me !== run) return; header(d.session); state.favs = new Set(d.favs); state.memos = { ...d.memos, ...memo.pending() }; sortBy = d.sort; state.repos = sorted(d.forks.map((r) => ({ ...r, items: null }))); checked = Date.now(); }
  catch (e) { if (state.session && me === run) $("#view").replaceChildren(el("p", { className: "empty error", textContent: e.message })); return; }
  const last = store.get("last"); // 마지막으로 보던 곳
  if (last === "fav") state.fav = true; else state.repo = state.repos.find((r) => String(r.id) === last) ?? null;
  render(); await scanAll(me);
}
async function scanAll(me) {
  const todo = state.repos.filter((r) => !r.items);
  await Promise.all([0, 1, 2].map(async () => {
    while (todo.length && me === run) {
      const r = todo.shift();
      try { const d = await api("scan?key=" + r.key); if (me !== run) return; r.items = d.items.map((x) => ({ ...x, repo: r, hay: hay(x, r), fav: favKey(x, r) })); r.truncated = d.truncated; r.readme = d.readme; r.error = null; }
      catch (e) { if (me !== run) return; r.items = []; r.error = e.message; }
      scanned(r);
    }
  }));
}
const favKey = (x, r) => [r.id, x.kind, x.name, x.path ?? x.src ?? "", x.key ?? x.line ?? ""].join("|");

// 포크 정렬: 포크한 날짜(최신 먼저) 또는 이름
let sortBy = "date";
const sorted = (a) => [...a].sort((x, y) => (sortBy === "date" && (y.created ?? "").localeCompare(x.created ?? "")) || x.name.localeCompare(y.name, lang, { numeric: true, sensitivity: "base" }));
function setSort(k) { sortBy = k; if (!state.repos.length) return; state.repos = sorted(state.repos); state.repo ? drawNav() : render(); }

// 보던 화면은 그대로 두고 목록만 갱신합니다.
let refreshing = false;
async function refresh(auto) {
  if (refreshing || !state.session || $("#app").hidden) return;
  if (!state.repos.length && !auto) return openApp(true);
  refreshing = true; const b = $("#refresh"), say = (t) => ($("#r-note").textContent = t); b.disabled = true; if (!auto) say(t("확인하고 있습니다"));
  try {
    const d = await api("forks?refresh=1"), old = new Map(state.repos.map((r) => [r.id, r])), added = d.forks.filter((r) => !old.has(r.id)).length;
    checked = Date.now(); header(d.session); state.favs = new Set(d.favs); state.memos = { ...d.memos, ...memo.pending() };
    const next = sorted(d.forks).map((r) => { const o = old.get(r.id); return o && o.key === r.key && !o.error ? Object.assign(o, r) : { ...r, items: null }; });
    const changed = next.length !== state.repos.length || next.some((r, i) => r !== state.repos[i]);
    if (changed) {
      const me = ++run, y = scrollY; state.repos = next;
      if (state.repo) state.repo = next.find((r) => r.id === state.repo.id) ?? null;
      if (!$("#detail").open) { render(); scrollTo(0, y); } else drawNav();
      scanAll(me);
    }
    if (added) say(t("새 포크 {0}개", added)); else if (!auto) say(changed ? t("목록을 갱신했습니다") : t("새 포크가 없습니다"));
    if (!auto || added) setTimeout(() => say(""), 6000);
  } catch (e) { if (!auto) { say(""); alertLine(e.message); } }
  finally { refreshing = false; b.disabled = false; }
}
function alertLine(m) { document.querySelector(".alert-line")?.remove(); const p = el("p", { className: "alert-line error", textContent: m }); p.setAttribute("role", "alert"); $("#view").before(p); setTimeout(() => p.remove(), 9000); }
$("#refresh").onclick = () => refresh();
addEventListener("focus", () => { if (checked && Date.now() - checked > 600000) refresh(true); }); // 앱으로 돌아왔을 때 10분에 한 번까지 자동 확인

// "new" 표시: 글자를 도형으로 그려 어느 컴퓨터에서나 정확히 가운데에 옵니다. 처음 나타날 때 빛이 세 번 지나갑니다.
const SVG = "http://www.w3.org/2000/svg", glowAt = new Map(), GLOW = 7800;
const svg = (t, a, ...c) => { const e = document.createElementNS(SVG, t); for (const k in a) e.setAttribute(k, a[k]); e.append(...c); return e; };
function badge(id) {
  if (!glowAt.has(id)) glowAt.set(id, performance.now());
  const past = performance.now() - glowAt.get(id), inner = svg("g", { "clip-path": "url(#new-clip)" }, svg("rect", { width: 38.5, height: 18, fill: "#ffce4a" }));
  if (past < GLOW) { const g = svg("rect", { class: "glow", width: 44, height: 18, fill: "url(#new-glow)" }); g.style.animationDelay = `${-past}ms`; inner.append(g); }
  return svg("svg", { class: "new", width: 42, height: 18, viewBox: "-1.75 0 42 18", role: "img", "aria-label": t("새로 추가됨") }, svg("g", { transform: "translate(19.25 9) skewX(-10) translate(-19.25 -9)" }, inner, svg("use", { href: "#new-text" })));
}
function drawNav() {
  const total = state.repos.reduce((n, r) => n + (r.items?.length ?? 0), 0), btn = (name, count, on, go) => { const b = el("button", { onclick: go }, el("span", { textContent: name }), el("em", { textContent: count })); b.setAttribute("aria-current", on); return b; };
  const has = state.repos.filter((r) => !r.items || r.items.length), none = state.repos.filter((r) => r.items && !r.items.length);
  const row = (r) => { const b = btn(r.name, r.error ? t("오류") : r.items ? r.items.length || "" : t("분석 중"), state.repo === r, () => go(r)); b.title = r.full; if (r.fresh) b.firstChild.append("\u00a0", badge(r.id)); if (r.items && !r.items.length) b.classList.add("none"); return b; };
  $("#repos").replaceChildren(btn(t("전체"), total, !state.repo && !state.fav, () => go(null)), btn(t("즐겨찾기"), allFavs().length || "", state.fav, () => go(null, true)), ...has.map(row), ...(none.length ? [el("h3", { textContent: t("미리볼 효과가 없는 포크") }), ...none.map(row)] : []));
}
const allFavs = () => { const by = new Map(state.repos.flatMap((r) => r.items ?? []).map((x) => [x.fav, x])); return [...state.favs].map((k) => by.get(k)).filter(Boolean); };
function toggleFav(x) {
  const on = !state.favs.has(x.fav), next = [...state.favs].filter((k) => k !== x.fav);
  state.favs = new Set(on ? [x.fav, ...next] : next); drawNav();
  for (const b of document.querySelectorAll(".star")) if (b.item === x) paintStar(b);
  if (cur === x) paintFav();
  api("fav", { key: x.fav, on }).catch((e) => alertLine(e.message));
}
const paintStar = (b) => { const on = state.favs.has(b.item.fav); b.setAttribute("aria-pressed", on); b.title = on ? t("즐겨찾기 해제") : t("즐겨찾기에 추가"); b.setAttribute("aria-label", `${b.item.name} ${b.title}`); };
const go = (r, fav = false) => { if (r?.fresh) { r.fresh = false; api("seen", { id: r.id }).catch(() => {}); } memo.leave(); state.fav = fav; state.tab = null; store.set("last", fav ? "fav" : r ? r.id : ""); state.repo = r; state.cat = null; state.wide = false; state.q = $("#search").value = ""; state.shown = 60; render(); scrollTo(0, 0); };

// ── 검색: 한글로도 영문 효과를 찾을 수 있게 ──
const KO = { 불: "fire flame burn", 불꽃: "fire flame spark firework", 폭발: "explosion explode blast boom", 물: "water splash", 얼음: "ice frost freeze frozen", 번개: "lightning thunder electr", 연기: "smoke", 비: "rain", 눈: "snow blizzard", 바람: "wind tornado", 검: "sword slash", 마법: "magic arcane", 빛: "light glow flash", 별: "star", 회전: "rotate rotating spin orbit turn", 궤도: "orbit", 이동: "move translate", 확대: "zoom scale grow", 축소: "shrink", 전환: "transition wipe dissolve", 페이드: "fade", 글자: "text type word letter", 텍스트: "text", 숫자: "number count decimal", 카메라: "camera", 줌: "zoom", 드론: "drone", 파티클: "particle", 파도: "wave", 물결: "ripple wave", 홀로그램: "hologram", 글리치: "glitch", 네온: "neon", 종이: "paper", 스케치: "sketch pencil", 그래프: "graph plot chart", 차트: "chart", 원: "circle", 사각형: "square rectangle", 화살: "arrow", 화살표: "arrow", 하트: "heart", 동전: "coin", 자동차: "car", 로고: "logo", 커서: "cursor", 카드: "card", 버튼: "button", 지도: "map", 게임: "game", 스프링: "spring", 충돌: "collision", 관절: "joint", 흔들: "shake wiggle handheld", 튕: "bounce", 슬라이드: "slide" };
const hay = (x, r) => [x.name, x.desc, x.cat, tr("en", x.cat ?? ""), x.code, x.key, r.name].join(" ").toLowerCase();
const match = (text) => state.q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => text.includes(w) || (KO[w] ?? "").split(" ").some((k) => k && new RegExp(`\\b${k}`).test(text)));
const find = (items) => { if (!state.q) return items; const top = [], rest = []; for (const x of items) if (match(`${x.name} ${x.cat} ${tr("en", x.cat ?? "")} ${x.code ?? ""}`.toLowerCase())) top.push(x); else if (match(x.hay)) rest.push(x); return top.concat(rest); }; // 이름이 맞는 것부터

// ── 화면 ──
let list = [];
const grid = (items) => el("div", { className: "grid" }, ...items.map(card));
function card(x) {
  const st = el("span", { className: "stage" }), c = el("button", { className: "card", onclick: () => openDetail(x) }, st, el("b", { textContent: x.name }), el("small", { textContent: [x.code, x.cat && t(x.cat), x.tag && t(x.tag)].filter(Boolean).join(" · ") }));
  c.title = x.desc || x.name; st.item = x; watch.observe(st);
  const star = el("button", { className: "star", textContent: "★", onclick: () => toggleFav(x) }); star.item = x; paintStar(star);
  c.onpointerenter = c.onfocus = () => { st.hover = true; if (!idle()) start(st); }; c.onpointerleave = c.onblur = () => { st.hover = false; plan(); };
  return el("div", { className: "cell" }, c, star);
}
const emptyText = (r) => r.error ? r.error : t("이 저장소에서 미리볼 수 있는 효과나 그래픽을 찾지 못했습니다. 프로그램 코드나 문서 위주의 저장소일 수 있습니다.");
function section(r) {
  const s = el("section", { className: "repo-sec" }); s.dataset.key = r.key; fillSection(s, r); return s;
}
function fillSection(s, r) {
  s.hidden = !!(r.items && !r.items.length && !r.error);
  s.replaceChildren(el("div", { className: "sec-top" }, el("h2", { textContent: r.name }), el("span", { textContent: r.items ? t("{0}개", r.items.length) : t("분석 중") }), r.items?.length > 6 ? el("button", { className: "link", textContent: t("모두 보기"), onclick: () => go(r) }) : null),
    r.error ? el("p", { className: "error", textContent: r.error }) : grid(sample(r.items ?? [])));
}
const sample = (a) => { const seen = new Set(), out = []; for (const x of a) if (!seen.has(x.cat) && out.length < 6) { seen.add(x.cat); out.push(x); } for (const x of a) if (out.length < 6 && !out.includes(x)) out.push(x); return out; };
function scanned(r) {
  drawNav();
  if ($("#detail").open) return;
  if (state.q || state.fav || state.repo === r) return render();
  if (!state.repo) { const s = document.querySelector(`[data-key="${r.key}"]`); if (s) { stopAll(s); fillSection(s, r); } list = state.repos.flatMap((r) => sample(r.items ?? [])); }
}
// 저장소 화면의 탭: 미리보기(효과가 있을 때만), README, 메모
const tabOf = (r) => state.tab ?? (r.items && !r.items.length ? "readme" : "fx");
function setTab(t) { if (state.tab === "memo" && t !== "memo") memo.leave(); state.tab = t; render(); scrollTo(0, 0); document.querySelector(`[data-tab="${t}"]`)?.focus({ preventScroll: true }); }
function tabs(r, now) {
  const text = memo.firstLine(state.memos[r.id] ?? ""), all = [...(r.items?.length ? [["fx", t("미리보기")]] : []), ["readme", "README"], ["memo", t("메모")]];
  const bar = el("div", { className: "tabs" }, ...all.map(([k, label]) => { const b = el("button", { textContent: label, onclick: () => setTab(k) }); b.dataset.tab = k; b.dataset.w = label; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", k === now); b.tabIndex = k === now ? 0 : -1; return b; }));
  bar.setAttribute("role", "tablist");
  bar.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], i = all.findIndex(([k]) => k === now); if (d && all[i + d]) { e.preventDefault(); setTab(all[i + d][0]); } };
  return el("div", { className: "head-row" }, bar, el("button", { className: "memo-line", id: "memo-line", textContent: text, title: t("메모 열기"), hidden: now === "memo" || !text, onclick: () => setTab("memo") }));
}
// 분류가 많으면 두 줄만 보여 주고 나머지는 펼쳐 보게 함. 고른 분류가 가려지면 앞으로 당겨 보여 줌
function foldChips() {
  const box = $("#view .chips"); if (!box) return;
  const all = [...box.children].filter((b) => !b.dataset.fold), top = () => new Set(all.filter((b) => !b.hidden).map((b) => b.offsetTop));
  box.querySelector("[data-fold]")?.remove();
  all.sort((a, b) => a.dataset.i - b.dataset.i); for (const b of all) b.hidden = false; box.append(...all);
  if (top().size <= 2) return;
  const more = el("button", { className: "fold", onclick: () => { state.wide = !state.wide; foldChips(); $("#view .fold")?.focus({ preventScroll: true }); } }); more.dataset.fold = "1"; more.setAttribute("aria-expanded", state.wide);
  box.append(more);
  if (state.wide) return void (more.textContent = t("접기"));
  const fit = () => { let n = all.length; more.textContent = t("분류 더 보기 ({0})", n); const row2 = [...top()].sort((a, b) => a - b)[1]; for (const b of all) if (b.offsetTop > row2) b.hidden = true; while (more.offsetTop > row2 && n > 1) { n = all.findLastIndex((b) => !b.hidden); all[n].hidden = true; } more.textContent = t("분류 더 보기 ({0})", all.filter((b) => b.hidden).length); };
  fit();
  const on = all.find((b) => b.getAttribute("aria-pressed") === "true");
  if (on?.hidden) { for (const b of all) b.hidden = false; all.splice(all.indexOf(on), 1); all.splice(1, 0, on); box.append(...all, more); fit(); }
}
let foldWidth = 0; new ResizeObserver(([e]) => { if (e.contentRect.width !== foldWidth) { foldWidth = e.contentRect.width; foldChips(); } }).observe($("#view"));
function render() {
  drawNav(); stopAll();
  const v = $("#view"), r = state.repo;
  if (!state.repos.length) return v.replaceChildren(el("p", { className: "empty", textContent: t("포크한 저장소가 없습니다. GitHub에서 저장소를 포크한 뒤 새로고침을 눌러 주세요.") }));
  if (!r && !state.q && !state.fav) { list = state.repos.flatMap((r) => sample(r.items ?? [])); return v.replaceChildren(...state.repos.map(section)); }
  const pool = find(state.fav ? allFavs() : (r ? [r] : state.repos).flatMap((r) => r.items ?? [])), cats = new Map();
  for (const x of pool) cats.set(x.cat, (cats.get(x.cat) ?? 0) + 1);
  if (state.cat && !cats.has(state.cat)) state.cat = null;
  list = state.cat ? pool.filter((x) => x.cat === state.cat) : pool;
  const noted = !r && !state.fav ? state.repos.filter((r) => state.memos[r.id] && match(state.memos[r.id].toLowerCase())) : [];
  const out = [], tab = r && tabOf(r), show = () => {
    const focus = document.activeElement?.closest?.(".memo") ? document.activeElement : null;
    v.replaceChildren(...out); foldChips(); if (focus?.isConnected) focus.focus({ preventScroll: true });
  };
  if (r) {
    out.push(el("div", { className: "repo-head" }, el("h2", { textContent: r.name }), r.desc ? el("p", { textContent: r.desc }) : null, el("a", { href: r.url, target: "_blank", rel: "noopener", textContent: t("GitHub에서 저장소 열기") }),
      r.items || tab === "memo" ? tabs(r, tab) : null));
    if (tab === "memo") { out.push(memo.panel(r)); return show(); }
    if (tab === "readme" && r.items) {
      out.push(r.error ? el("p", { className: "empty error", textContent: r.error }) : r.readme?.[lang] ? readmeFrame(r) : el("p", { className: "empty", textContent: t("이 저장소에는 README가 없습니다.") }));
      return show();
    }
  }
  else if (state.fav) out.push(el("div", { className: "repo-head" }, el("h2", { textContent: t("즐겨찾기") })));
  else out.push(el("div", { className: "repo-head" }, el("h2", { textContent: t("‘{0}’ 검색 결과 {1}개", state.q, pool.length + noted.length) })));
  if (noted.length) out.push(el("div", { className: "noted" }, el("h3", { textContent: t("메모에서 찾은 포크") }), ...noted.map((r) => el("button", { onclick: () => { go(r); setTab("memo"); } }, el("b", { textContent: r.name }), el("span", { textContent: memo.firstLine(state.memos[r.id], state.q) })))));
  if (r && !r.items) out.push(el("p", { className: "empty", textContent: t("효과를 찾고 있습니다.") }));
  else if (state.fav && !state.q && !list.length) out.push(el("p", { className: "empty", textContent: state.repos.some((r) => !r.items) ? t("즐겨찾기를 불러오고 있습니다.") : t("아직 즐겨찾기가 없습니다. 효과 그림 위의 별을 누르면 여기에 모입니다.") }));
  else if (!list.length && noted.length); // 메모에서만 찾은 경우
  else if (!list.length) out.push(el("p", { className: "empty", textContent: state.q ? t("일치하는 효과가 없습니다. 다른 이름이나 영문 이름으로 검색해 보세요.") : emptyText(r) }));
  else {
    if (cats.size > 1) out.push(el("div", { className: "chips" }, ...[[null, pool.length], ...cats].map(([c, n], i) => { const b = el("button", { textContent: `${c ? t(c) : t("전체")} ${n}`, onclick: () => { state.cat = c; state.shown = 60; render(); } }); b.dataset.i = i; b.setAttribute("aria-pressed", state.cat === c); return b; })));
    out.push(grid(list.slice(0, state.shown)));
    if (list.length > state.shown) out.push(el("button", { className: "btn more", textContent: t("더 보기 ({0}개 남음)", list.length - state.shown), onclick: (e) => { const g = v.querySelector(".grid"); g.append(...list.slice(state.shown, state.shown + 60).map(card)); state.shown += 60; if (list.length > state.shown) e.target.textContent = t("더 보기 ({0}개 남음)", list.length - state.shown); else e.target.remove(); } }));
  }
  if (r?.truncated) out.push(el("p", { className: "hint", textContent: t("저장소가 매우 커서 일부 파일만 확인했습니다.") }));
  show();
}
// ── 메모: 포크 하나에 하나, 마크다운, 자동 저장 ──
const memo = {
  el: null, id: null, timer: 0, dirty: null, saving: Promise.resolve(),
  firstLine(t, q) {
    const lines = t.split("\n").map((l) => l.replace(/^[\s>#]*([-*+]|\d+[.)])?\s*(\[[ xX]\])?\s*/, "").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`~]{1,3}/g, "").trim()).filter((l) => l && !/^[-=]{3,}$/.test(l));
    return (q && lines.find((l) => l.toLowerCase().includes(q.toLowerCase()))) || lines[0] || "";
  },
  leave() { this.save(); this.el = null; },
  pending() { return this.dirty ? { [this.dirty.id]: this.dirty.text } : {}; },
  panel(r) {
    if (this.el && this.id === r.id) return this.el;
    this.id = r.id;
    const area = el("textarea", { value: state.memos[r.id] ?? "", spellcheck: false, placeholder: t("왜 포크했는지, 어디에 쓸지 적어 두세요.\n\n# 제목\n- 목록\n- [ ] 할 일"), maxLength: 100000 }), status = el("span", { className: "hint" }), edit = el("button", { className: "btn", onclick: () => (area.hidden ? write() : show()) });
    area.setAttribute("aria-label", t("{0} 메모", r.name)); status.setAttribute("role", "status");
    const frame = el("iframe", { className: "memo-view", title: t("{0} 메모", r.name), src: `/sandbox/readme.html?memo=1` }); frame.setAttribute("sandbox", "allow-scripts");
    const send = () => frame.contentWindow?.postMessage({ type: "text", text: area.value }, "*");
    const grow = () => { const y = scrollY; area.style.height = "auto"; area.style.height = `${Math.max(area.scrollHeight + 2, innerHeight - 290)}px`; scrollTo(0, y); };
    const write = () => { frame.hidden = true; area.hidden = false; edit.textContent = t("완료"); edit.hidden = !area.value.trim(); status.textContent = t("마크다운을 쓸 수 있습니다. 자동으로 저장됩니다."); requestAnimationFrame(grow); area.focus(); };
    const show = () => { this.save(); area.hidden = true; frame.hidden = false; edit.hidden = false; edit.textContent = t("편집"); status.textContent = ""; send(); };
    const changed = () => { state.memos[r.id] = area.value; this.dirty = { id: r.id, text: area.value }; clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), 500); };
    area.oninput = () => { grow(); edit.hidden = !area.value.trim(); status.textContent = t("쓰는 중"); changed(); };
    area.onblur = () => this.save();
    area.onkeydown = (e) => { if (e.key === "Escape" && area.value.trim() && !e.isComposing) { e.preventDefault(); show(); edit.focus(); } };
    this.say = (t) => { if (!area.hidden) status.textContent = t; };
    this.el = el("section", { className: "memo" }, el("div", { className: "memo-bar" }, edit, status), area, frame);
    this.el.setAttribute("aria-label", t("메모"));
    this.el.onframe = (d) => {
      if (d.type === "ready") send(); else if (d.type === "edit") write();
      else if (d.type === "check") { // 보는 화면에서 할 일 칸을 누르면 원문도 바꿈
        let n = -1, fence = false;
        area.value = area.value.split("\n").map((l) => { if (/^\s*(```|~~~)/.test(l)) { fence = !fence; return l; } if (fence) return l; return l.replace(/^([\s>]*(?:[-*+]|\d+[.)])\s+)\[([ xX])\](?=\s)/, (m, a, c) => (++n === d.n ? `${a}[${c === " " ? "x" : " "}]` : m)); }).join("\n");
        changed(); send();
      }
    };
    area.value.trim() ? (area.hidden = true, edit.textContent = t("편집")) : (frame.hidden = true, edit.textContent = t("완료"), edit.hidden = true, status.textContent = t("마크다운을 쓸 수 있습니다. 자동으로 저장됩니다."));
    requestAnimationFrame(() => { if (!area.hidden) { grow(); area.focus({ preventScroll: true }); } });
    return this.el;
  },
  save() {
    clearTimeout(this.timer); const d = this.dirty; if (!d) return this.saving;
    this.dirty = null; const say = this.say;
    return (this.saving = this.saving.then(() => api("memo", d)).then(() => { if (!this.dirty) say?.(t("저장했습니다")); }, (e) => { this.dirty ??= d; say?.(t("저장하지 못했습니다")); alertLine(t("메모를 저장하지 못했습니다. {0}", e.message)); }));
  },
};
window.fpFlush = () => memo.save();

// README: 남이 쓴 문서이므로 격리된 틀 안에서 보여 주고, 링크는 기본 브라우저로 엽니다.
function readmeFrame(r) {
  const f = el("iframe", { className: "readme", title: `${r.name} README`, src: `/sandbox/readme.html?${new URLSearchParams({ base: `/raw/${r.key}/`, path: r.readme[lang], wait: t("README를 불러오고 있습니다."), fail: t("README를 불러오지 못했습니다."), web: `${r.url}/blob/${r.branch}/` })}` });
  f.setAttribute("sandbox", "allow-scripts"); return f;
}
addEventListener("message", ({ data: d, source }) => {
  const f = [...document.querySelectorAll(".readme,.memo-view")].find((f) => f.contentWindow === source); if (!f || !d) return;
  if (f.className === "memo-view" && ["ready", "edit", "check"].includes(d.type)) return f.closest(".memo").onframe(d);
  if (d.type === "height") f.style.height = `${Math.min(Math.max(f.className === "readme" ? 200 : 40, +d.h || 0), 200000)}px`;
  else if (d.type === "jump") scrollTo(0, f.getBoundingClientRect().top + scrollY + (+d.y || 0) - 80);
  else if (d.type === "link" && /^https?:\/\//.test(d.url)) window.open(d.url.replace(/^http:/, "https:"), "_blank", "noopener");
});
let timer;
$("#search").oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { state.q = e.target.value.trim(); state.cat = null; state.wide = false; if (state.repo?.items?.length && state.tab) { memo.leave(); state.tab = null; } state.shown = 60; render(); }, 160); };
$("#autoplay").checked = autoplay;
$("#autoplay").onchange = (e) => { autoplay = e.target.checked; store.set("autoplay", autoplay ? "1" : "0"); render(); };

// ── 재생 ──
const raw = (r, p, q = "") => `/raw/${r.key}/${p.split("/").map(encodeURIComponent).join("/")}${q}`;
const mediaUrl = (r, m) => (m?.pack ? `/packs/${m.pack}` : m?.url ?? (m?.path ? raw(r, m.path) : ""));
const playsAlone = (x) => autoplay && !x.hover;
const visible = new Set();
// 동시에 재생하는 수를 제한합니다. 나머지는 멈춘 그림으로 두고 마우스를 올리면 재생합니다.
const LIMIT = { video: 6, pixel: 8, css: 10, glsl: 4, lottie: 6, html: 4 };
const idle = () => document.hidden || !!document.querySelector("dialog[open]");
const watch = new IntersectionObserver((es) => { for (const e of es) { const s = e.target; if (e.isIntersecting) { visible.add(s); still(s); } else { visible.delete(s); stop(s); } } plan(); }, { rootMargin: "40px" });
let planner;
const plan = (wait = 160) => { clearTimeout(planner); planner = setTimeout(schedule, wait); }; // 스크롤하는 동안에는 새로 재생하지 않음
function schedule() {
  const left = { ...LIMIT }, h = innerHeight, on = [], off = [];
  const near = [...visible].map((s) => { const r = s.getBoundingClientRect(); return { s, out: r.top < 0 || r.bottom > h, y: r.top, x: r.left }; }).sort((a, b) => a.out - b.out || a.y - b.y || a.x - b.x);
  for (const { s } of near) (!idle() && (s.hover || (playsAlone(s.item) && left[s.item.kind]-- > 0)) ? on : off).push(s);
  off.forEach(stop); on.forEach(start);
}
document.addEventListener("visibilitychange", () => plan(0));
const note = (t) => el("span", { className: "note", textContent: t });

// 멈춰 있을 때의 그림
function still(s) {
  if (s.ready) return; s.ready = true;
  const x = s.item;
  if (x.poster) s.append(el("img", { src: mediaUrl(x.repo, x.poster), alt: "", decoding: "async", onerror() { this.remove(); } }));
  else if (x.kind === "video" && x.videos[0]) s.append(el("video", { src: mediaUrl(x.repo, x.videos[0]) + "#t=1", muted: true, preload: "metadata", playsInline: true }));
  else if (x.kind === "image") { s.append(el("img", { src: mediaUrl(x.repo, x.image), alt: "", decoding: "async", onerror() { this.replaceWith(note(t("이미지를 불러오지 못했습니다."))); } })); }
  else if (x.kind === "pixel") pixel.show(s, x, true);
  else { s.classList.add("light"); s.append(liveFrame(x)); }
}
function start(s) {
  const x = s.item, r = x.repo;
  if (s.on) return Promise.resolve(); s.on = true;
  if (x.kind === "video") {
    const v = s.querySelector("video") ?? s.appendChild(el("video", { src: mediaUrl(r, x.videos[0]), muted: true, playsInline: true, preload: "auto" }));
    v.loop = true; v.onerror = () => (x.poster ? v.remove() : v.replaceWith(note(t("영상을 불러오지 못했습니다.")))); v.play().catch(() => {});
  } else if (x.kind === "pixel") pixel.show(s, x);
  else if (["css", "glsl", "lottie", "html"].includes(x.kind)) { s.classList.add("light"); if (!s.querySelector("iframe")) s.append(liveFrame(x)); }
  return Promise.resolve();
}
function stop(s) {
  if (!s.on) { if (!visible.has(s) && s.pid) pixel.hide(s); if (!visible.has(s)) dropFrame(s); return; }
  s.on = false;
  const x = s.item;
  if (x.kind === "pixel") pixel.hide(s);
  else if (x.kind === "video") { const v = s.querySelector("video"); if (x.poster) { v?.removeAttribute("src"); v?.load(); v?.remove(); } else v?.pause(); }
  else if (!visible.has(s)) dropFrame(s);
}
const dropFrame = (s) => { const f = s.querySelector("iframe"); if (f) { f.remove(); s.ready = false; } };
function stopAll(root = document) { for (const s of [...visible]) if (root.contains(s)) { visible.delete(s); watch.unobserve(s); stop(s); } if (root === document) watch.disconnect(); }
const liveFrame = (x) => {
  const u = x.live ? `/packs/${x.live}` : x.kind === "html" ? raw(x.repo, x.path) : `/sandbox/live.html?${new URLSearchParams({ kind: x.kind, u: raw(x.repo, x.path), k: x.key ?? "", words: LIVE() })}`;
  const f = el("iframe", { src: u, title: x.name, tabIndex: -1 }); f.setAttribute("sandbox", "allow-scripts allow-pointer-lock"); return f;
};

// 픽셀 효과: 저장소마다 격리된 실행기 하나를 두고 보이는 효과만 그립니다.
const pixel = {
  hosts: new Map(), slots: new Map(), n: 0,
  host(r) {
    let h = this.hosts.get(r.key);
    if (!h) {
      const f = el("iframe", { src: `/sandbox/pixel.html?base=${encodeURIComponent(location.origin + `/raw/${r.key}/`)}` }); f.setAttribute("sandbox", "allow-scripts");
      h = { frame: f, ready: false, busy: false, queue: [], last: 0, count: 0 }; this.hosts.set(r.key, h); $("#host").append(f);
    }
    return h;
  },
  send(h, m) { h.ready ? h.frame.contentWindow.postMessage(m, "*") : h.queue.push(m); },
  show(s, x, once) {
    if (s.pid) this.hide(s);
    const id = ++this.n, h = this.host(x.repo), c = s.querySelector("canvas") ?? s.appendChild(el("canvas"));
    this.slots.set(id, { s, ctx: c.getContext("bitmaprenderer"), c }); s.pid = id; h.count++; this.send(h, { type: "show", id, path: x.path, once }); this.loop();
  },
  hide(s) { if (!s.pid) return; const h = this.host(s.item.repo); if (this.slots.delete(s.pid)) h.count--; this.send(h, { type: "hide", id: s.pid }); s.pid = 0; },
  loop() {
    if (this.raf) return;
    const f = (t) => {
      if (!this.slots.size) return (this.raf = 0);
      for (const h of this.hosts.values()) if (h.ready && h.count && !h.busy && t - h.last > (stageEl.on ? 30 : 40)) { const dt = h.last ? Math.min((t - h.last) / 1000, 0.1) : 0; h.last = t; h.busy = true; h.frame.contentWindow.postMessage({ type: "tick", dt }, "*"); }
      this.raf = requestAnimationFrame(f);
    };
    this.raf = requestAnimationFrame(f);
  },
};
addEventListener("message", ({ data: d, source }) => {
  const h = [...pixel.hosts.values()].find((h) => h.frame.contentWindow === source); if (!h || !d) return;
  if (d.type === "ready") { h.ready = true; for (const m of h.queue.splice(0)) pixel.send(h, m); }
  else if (d.type === "frames") { h.busy = false; for (const [id, b] of d.out) { const p = pixel.slots.get(id); if (!p) { b.close(); continue; } if (p.c.width !== b.width) { p.c.width = b.width; p.c.height = b.height; } p.ctx.transferFromImageBitmap(b); if (d.still?.includes(id)) { pixel.slots.delete(id); h.count--; p.s.pid = 0; } } }
  else if (d.type === "fail") { const p = pixel.slots.get(d.id); if (p) { pixel.slots.delete(d.id); h.count--; p.c.replaceWith(note(t("이 효과를 실행하지 못했습니다."))); } }
});

// ── 크게 보기 ──
const dlg = $("#detail"); let cur = null, stageEl = $("#dt-stage"), group = [];
function openDetail(x) { group = list.includes(x) ? list : [x]; dlg.showModal(); schedule(); showItem(x); }
function clearStage() { if (stageEl.on) stop(stageEl); stageEl.replaceChildren(); stageEl.on = false; stageEl.className = "dt-stage"; }
function mount(x, i = 0) {
  clearStage(); stageEl.item = x; $("#dt-replay").hidden = x.kind !== "pixel";
  if (x.live && i === "live") return stageEl.append(liveFrame(x));
  if (x.kind === "video") {
    const v = el("video", { src: mediaUrl(x.repo, x.videos[i]), controls: true, loop: true, autoplay: true, playsInline: true, muted: !x.sound, onerror() { this.replaceWith(note(t("영상을 불러오지 못했습니다. 원본 사이트에서 삭제되었을 수 있습니다."))); } });
    return stageEl.append(v);
  }
  if (x.kind === "image") return stageEl.append(el("img", { src: mediaUrl(x.repo, x.image), alt: x.name }));
  stageEl.on = true;
  if (x.kind === "pixel") pixel.show(stageEl, x); else { stageEl.classList.add("light"); stageEl.append(liveFrame(x)); }
}
function showItem(x) {
  cur = x; const n = group.indexOf(x);
  $("#dt-name").textContent = x.name; $("#dt-meta").textContent = [x.repo.name, x.code, x.cat && t(x.cat), x.src].filter(Boolean).join(" · "); $("#dt-desc").textContent = x.desc || ""; $("#dt-desc").hidden = !x.desc;
  $("#dt-pos").textContent = `${n + 1} / ${group.length}`; $("#dt-prev").disabled = n <= 0; $("#dt-next").disabled = n >= group.length - 1;
  $("#dt-gh").href = `${x.repo.url}/blob/${x.repo.branch}/${(x.src ?? "").split("/").map(encodeURIComponent).join("/")}${x.line ? "#L" + x.line : ""}`;
  paintFav(); $("#dt-src").hidden = true; $("#dt-code").textContent = t("코드 보기"); $("#dt-code").hidden = !x.code_text && !/\.(js|ts|tsx|jsx|css|glsl|frag|fs|html?|md|py|json)$/i.test(x.src ?? "");
  const opts = x.kind === "video" ? [...(x.live ? [["live", t("직접 조작하기")]] : []), ...x.videos.map((v, i) => [i, label(v.label)])] : [], first = opts[0]?.[0] ?? 0;
  const tabs = opts.length > 1 ? opts.map(([i, t]) => { const b = el("button", { className: "btn", textContent: t, onclick: () => { for (const y of $("#dt-tabs").children) y.setAttribute("aria-pressed", y === b); mount(x, i); } }); b.setAttribute("aria-pressed", i === first); return b; }) : [];
  $("#dt-tabs").replaceChildren(...tabs); mount(x, first); dlg.scrollTop = 0;
}
const paintFav = () => { const on = state.favs.has(cur.fav); $("#dt-fav").textContent = on ? t("★ 즐겨찾기 해제") : t("☆ 즐겨찾기"); };
$("#dt-fav").onclick = () => toggleFav(cur);
const step = (d) => { const x = group[group.indexOf(cur) + d]; if (x) showItem(x); };
$("#dt-prev").onclick = () => step(-1); $("#dt-next").onclick = () => step(1); $("#dt-close").onclick = () => dlg.close();
dlg.onclose = () => { clearStage(); cur = null; const y = scrollY; if (state.fav || state.repos.some((r) => r.items === null)) { render(); scrollTo(0, y); } plan(0); }; dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
dlg.onkeydown = (e) => { if (e.target.closest("video,pre")) return; if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); };
$("#dt-replay").onclick = () => pixel.send(pixel.host(cur.repo), { type: "restart", id: stageEl.pid });
$("#dt-code").onclick = async () => {
  const box = $("#dt-src"), pre = box.querySelector("pre"), x = cur;
  if (!box.hidden) { box.hidden = true; $("#dt-code").textContent = t("코드 보기"); return; }
  $("#dt-code").textContent = t("코드 접기"); box.hidden = false; $("#dt-copy").textContent = t("코드 복사");
  if (x.code_text) return (pre.textContent = x.code_text);
  pre.textContent = t("불러오는 중입니다.");
  try { const r = await fetch(raw(x.repo, x.src, "?text")); if (!r.ok) throw 0; const t = await r.text(); if (cur === x) pre.textContent = t; } catch { pre.textContent = t("코드를 불러오지 못했습니다."); }
};
$("#dt-copy").onclick = async (e) => { await navigator.clipboard.writeText($("#dt-src pre").textContent); e.target.textContent = t("복사했습니다"); };

// ── 설정, 정보 ──
const pf = $("#prefs"), ab = $("#about"), size = (n) => (n < 1e6 ? `${Math.round(n / 1e3)}KB` : `${Math.round(n / 1e6)}MB`);
const covered = (on) => { if (!$("#login").hidden) api("login/window/visible", { on }).catch(() => {}); }; // GitHub 로그인 화면이 창을 가리지 않게
async function openPanel(d) {
  if (d.open) return;
  document.querySelector("dialog[open]")?.close(); $("#pf-msg").textContent = $("#ab-msg").textContent = ""; $("#pf-text").hidden = true; covered(false); d.showModal(); plan(0);
  await fillPanel(d);
}
async function fillPanel(d) {
  try {
    const a = await api("about"), owner = a.repo.split("/")[0]; $("#pf-author").textContent = `@${owner}`; $("#pf-author").href = `https://github.com/${owner}`;

    $("#pf-ver").textContent = a.version; $("#pf-size").textContent = size(a.cache); $("#pf-issue").href = `https://github.com/${a.repo}/issues`;
    for (const i of document.querySelectorAll("[name=theme]")) i.checked = i.value === a.theme;
    if (a.mac) { $("#pf-bg").textContent = t("백그라운드"); $("#pf-tray-t").textContent = t("메뉴 막대에 아이콘 표시"); $("#pf-notify-t").textContent = t("알림 받기"); }
    $("#pf-tray").checked = !!a.tray; $("#pf-notify").checked = a.notify; $("#pf-notify").disabled = !a.mac && !a.tray; $("#pf-tray").mac = a.mac;
  } catch (e) { (d === pf ? $("#pf-msg") : $("#ab-msg")).textContent = e.message; }
}
for (const d of [pf, ab]) { d.querySelector("[data-close]").onclick = () => d.close(); d.onclick = (e) => { if (e.target === d) d.close(); }; d.onclose = () => { covered(true); plan(0); }; }
const option = (o) => api("options", o).catch((e) => ($("#pf-msg").textContent = e.message));
$("#pf-tray").onchange = (e) => { option({ tray: e.target.checked }); $("#pf-notify").disabled = !e.target.mac && !e.target.checked; };
$("#pf-notify").onchange = (e) => option({ notify: e.target.checked });
for (const i of document.querySelectorAll("[name=theme]")) i.onchange = () => api("theme", { theme: i.value }).catch((e) => ($("#pf-msg").textContent = e.message));
$("#pf-clear").onclick = async () => { await api("cache/clear", {}); $("#pf-size").textContent = size(0); $("#pf-msg").textContent = t("비웠습니다."); };
// 메모를 MD 파일 하나로 내보내고 가져오기 (도구 메뉴와 설정 창에서 함께 씀)
async function moveNotes(kind, tell) {
  try {
    await memo.save(); const d = await api(kind, {});
    if (d.empty) return tell(t("내보낼 메모가 없습니다."));
    if (d.cancelled || d.saved === false) return;
    if (kind === "export") return tell(t("메모 {0}개와 즐겨찾기 {1}개를 내보냈습니다.", d.memos, d.favs));
    const f = await api("forks"); state.favs = new Set(f.favs); state.memos = f.memos; memo.leave(); if (!$("#app").hidden) render();
    tell([d.memos || d.favs || !d.kept ? (d.memos || d.favs ? t("메모 {0}개와 즐겨찾기 {1}개를 가져왔습니다.", d.memos, d.favs) : t("새로 가져올 메모가 없습니다.")) : "", d.kept ? t("이 컴퓨터에서 나중에 고친 메모 {0}개는 그대로 두었습니다.", d.kept) : "", d.lost ? t("메모 {0}개는 지금 목록에 없는 저장소의 것이라 보이지 않습니다.", d.lost) : ""].filter(Boolean).join(" "));
  } catch (e) { tell(e.message, true); }
}
let toastTimer = 0;
function toast(m, bad) { const p = $("#toast"); p.textContent = m; p.className = bad ? "toast error" : "toast"; p.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (p.hidden = true), 7000); }
for (const kind of ["export", "import"]) $(`#pf-${kind}`).onclick = () => moveNotes(kind, (m) => ($("#pf-msg").textContent = m));
$("#pf-notice").onclick = async () => { const p = $("#pf-text"); if (!p.hidden) return (p.hidden = true); p.textContent = (await api("notices")).text; p.hidden = false; };
// 위쪽 메뉴와 트레이에서 보내는 명령
window.fpCommand = (c) => {
  if (c.startsWith("lang:")) return useLang(c.slice(5));
  if (c.startsWith("sort:")) return setSort(c.slice(5)); if (c === "about") return openPanel(ab); if (c === "settings") return openPanel(pf);
  document.querySelector("dialog[open]")?.close();
  if (c === "refresh") refresh(); else if (c === "export" || c === "import") moveNotes(c, toast); else if (c === "login") showLogin(); else if (c === "switch") switchAccount(); else if (c === "logout") logout().catch((e) => alertLine(e.message));
};
async function checkUpdate() {
  const u = await api("update"); $("#update").hidden = !u.version;
  if (u.version) { $("#update").href = u.url; $("#update").textContent = t("새 버전 {0} 받기", u.version); }
  return u;
}
$("#pf-update").onclick = async () => { const m = $("#ab-msg"); m.textContent = t("확인하고 있습니다."); try { const u = await checkUpdate(); m.textContent = u.version ? t("새 버전 {0}이 있습니다. 왼쪽 아래에서 받을 수 있습니다.", u.version) : u.checked ? t("최신 버전입니다.") : t("배포된 버전을 확인하지 못했습니다."); } catch (e) { m.textContent = e.message; } };
checkUpdate().catch(() => {}); setInterval(() => checkUpdate().catch(() => {}), 864e5);

// ── 언어 ── index.html에 적힌 한국어 문구를 기억해 두고 고른 언어로 바꿔 끼웁니다.
const words = [], HAN = /[가-힣]/;
for (const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); w.nextNode(); ) if (HAN.test(w.currentNode.data)) { const n = w.currentNode, [, a, key, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(n.data); words.push(() => { n.data = a + t(key) + z; }); }
for (const a of ["placeholder", "title", "aria-label"]) for (const e of document.querySelectorAll(`[${a}]`)) { const key = e.getAttribute(a); if (HAN.test(key)) words.push(() => e.setAttribute(a, t(key))); }
function applyLang(l) { setLang(l); document.documentElement.lang = lang; for (const f of words) f(); for (const e of document.querySelectorAll("[data-lang]")) e.value = lang; }
// 보던 화면을 유지한 채 문구만 바꿉니다.
async function useLang(l) {
  if (l === lang) return;
  await memo.save(); memo.el = null; applyLang(l);
  if (loginWords) [$("#l-title").textContent, $("#l-lede").textContent] = loginWords();
  if (state.session) header(state.session);
  if (state.repos.length) { const y = scrollY; state.repos = sorted(state.repos); render(); scrollTo(0, y); }
  if (cur) showItem(cur);
  for (const d of [pf, ab]) if (d.open) { $("#pf-msg").textContent = $("#ab-msg").textContent = ""; fillPanel(d); }
  if (!$("#update").hidden) checkUpdate().catch(() => {});
}
const pickLang = (l) => api("lang", { lang: l }).catch((e) => alertLine(e.message));
for (const e of document.querySelectorAll("[data-lang]")) { e.append(...Object.entries(LANGUAGES).map(([l, x]) => Object.assign(new Option(x.name, l), { lang: l }))); e.onchange = () => pickLang(e.value); }

// ── 시작 ──
api("session").then((s) => {
  applyLang(s.lang);
  if (s.session) { state.session = s.session; openApp(); } else showLogin(); }, (e) => { $("#login").hidden = false; loginError(e.message); });
