// My Fork — 앱 내부에서만 쓰는 로컬 서버 (main.mjs가 실행)
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { readFile, writeFile, mkdir, stat, rename, rm, readdir } from "node:fs/promises";
import { createHash, randomBytes } from "node:crypto";
import { homedir } from "node:os";
import { join, extname, normalize, sep, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import * as gh from "./lib/github.mjs";
import { scan } from "./lib/scan.mjs";
import { readNotes, writeNotes } from "./lib/notes.mjs";
import { t, lang, LANGUAGES } from "./ui/lang.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = process.env.FP_DATA ?? join(homedir(), ".my-fork");
const START = +(process.env.PORT ?? 4870);
const SCAN_VERSION = 5;
const PKG = JSON.parse(await readFile(join(HERE, "package.json"), "utf8")), REPO = PKG.repository.replace("github:", "");
const TYPES = { html: "text/html; charset=utf-8", htm: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json; charset=utf-8",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", apng: "image/apng", svg: "image/svg+xml", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", wav: "audio/wav",
  woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf", wasm: "application/wasm", glb: "model/gltf-binary", hdr: "application/octet-stream" };
const type = (p) => TYPES[extname(p).slice(1).toLowerCase()] ?? "text/plain; charset=utf-8";
const sha = (s) => createHash("sha1").update(s).digest("hex");

await mkdir(join(DATA, "cache"), { recursive: true, mode: 0o700 });
const load = async (f, d) => { try { return JSON.parse(await readFile(join(DATA, f), "utf8")); } catch { return d; } };
const save = (f, v) => writeFile(join(DATA, f), JSON.stringify(v), { mode: 0o600 });
const SALT = (await load("salt.json", null)) ?? randomBytes(16).toString("hex"); // 주소 추측 방지용 임의 값
await save("salt.json", SALT);
const { seal, unseal } = globalThis.myFork;
const tellSession = () => globalThis.myFork.onSession(!!session); // 메뉴의 로그인·로그아웃 표시 갱신
const saveSession = () => (tellSession(), save("session.json", { ...session, token: undefined, sealed: session.token ? seal(session.token) : undefined }));
let session = await load("session.json", null); // {token?, login, name, avatar}
if (session?.sealed) session = ((t) => (t ? { ...session, token: t } : null))(unseal(session.sealed));
if (session) await saveSession(); // 예전 버전이 남긴 평문 토큰도 암호화
let forks = null, forksAt = 0;
if (session && !session.uid) session.uid = +(/\/u\/(\d+)/.exec(session.avatar)?.[1] ?? 0) || undefined; // 예전 버전의 로그인 이어받기

// 계정별 기록: 이미 본 포크(known), 아직 열어 보지 않은 새 포크(fresh), 즐겨찾기(favs). 바뀌지 않는 고유 번호로 구분합니다.
const library = await load("library.json", {});
const mine = () => { const m = (library[session.uid] ??= { known: null, fresh: [], favs: [] }); m.memos ??= {}; return m; };
// 메모가 깨지지 않도록 한 번에 하나씩, 임시 파일에 쓴 뒤 바꿔치기합니다.
let writing = Promise.resolve();
const saveLibrary = () => (writing = writing.catch(() => {}).then(async () => { await save("library.json.tmp", library); await rename(join(DATA, "library.json.tmp"), join(DATA, "library.json")); }));
export const flush = () => writing.catch(() => {});
const MEMO_MAX = 100000;
const repos = new Map(); // 주소용 임의 키 → 저장소

const keyOf = (r) => { const k = sha(SALT + r.id + r.full + r.pushed).slice(0, 20); repos.set(k, r); return k; };
const publicSession = () => session && { login: session.login, name: session.name, avatar: session.avatar, guest: !session.token && !session.signedIn };

async function getForks(refresh) {
  if (!forks || refresh || Date.now() - forksAt > 600000) {
    let got = await gh.listForks(session).catch((e) => { if (e.status === 404 && session.uid) return null; throw e; });
    // GitHub 계정 이름이 바뀌었으면(또는 옛 이름을 다른 사람이 쓰고 있으면) 고유 번호로 다시 찾습니다.
    if (!session.token && session.uid && got?.owner !== session.uid) {
      const u = await gh.api(`/user/${session.uid}`);
      if (u.login !== session.login) { session = { ...session, login: u.login, name: u.name ?? u.login, avatar: u.avatar_url }; await saveSession(); got = await gh.listForks(session); }
    }
    forks = got?.forks ?? []; forksAt = Date.now();
    const m = mine(), ids = forks.map((r) => r.id);
    m.fresh = m.known ? [...m.fresh.filter((i) => ids.includes(i)), ...ids.filter((i) => !m.known.includes(i))] : [];
    m.known = [...new Set([...(m.known ?? []), ...ids])];
    await saveLibrary();
  }
  const { fresh } = mine();
  return { session: publicSession(), favs: mine().favs, memos: Object.fromEntries(Object.entries(mine().memos).map(([k, v]) => [k, v.text])), sort: globalThis.myFork.options().sort, forks: forks.map((r) => ({ ...r, key: keyOf(r), fresh: fresh.includes(r.id) })) };
}

// 창이 닫혀 있을 때 새로 추가된 포크 이름을 찾음
export async function checkUpdate() { const v = await gh.latestRelease(REPO), n = (s) => s.split(".").reduce((a, x) => a * 1000 + +x, 0); return { version: v && n(v) > n(PKG.version) ? v : null, checked: !!v, url: `https://github.com/${REPO}/releases/latest` }; }
export async function checkForks() {
  if (!session || !mine().known) return [];
  const before = new Set(mine().known);
  await getForks(true);
  return forks.filter((r) => !before.has(r.id)).map((r) => r.name);
}

// 받은 파일은 저장소의 마지막 업데이트 시각을 기준으로 디스크에 보관
const pending = new Map();
async function cached(repo, path) {
  const f = join(DATA, "cache", sha(repo.id + repo.pushed).slice(0, 16), sha(path) + extname(path).slice(0, 8).replace(/[^.\w]/g, ""));
  try { await stat(f); return f; } catch {}
  if (!pending.has(f)) pending.set(f, (async () => {
    const b = await gh.raw(repo, path, session?.token);
    await mkdir(dirname(f), { recursive: true });
    const tmp = `${f}.${randomBytes(4).toString("hex")}`;
    await writeFile(tmp, b); await rename(tmp, f);
    return f;
  })().finally(() => pending.delete(f)));
  return pending.get(f);
}

// README: 화면 언어에 맞는 문서를 먼저 고름
const findReadme = (files) => {
  const all = files.map((f) => f.path).filter((p) => /^((\.github|docs)\/)?readme[^/]*\.(md|markdown|mdx|rst|txt)$|^readme$/i.test(p));
  const own = (codes) => files.map((f) => f.path).filter((p) => new RegExp(`^((\\.github|docs|readmes?|i18n|translations)/)?readme[._-](${codes})\\.(md|markdown)$`, "i").test(p)).sort((a, b) => a.length - b.length)[0];
  const rank = (p) => (/^readme\.(md|markdown)$/i.test(p) ? 0 : /^readme(\.\w+)?$/i.test(p) ? 1 : /^readme/i.test(p) ? 3 : 2);
  const main = all.sort((a, b) => rank(a) - rank(b) || a.length - b.length)[0] ?? null;
  return Object.fromEntries(Object.entries(LANGUAGES).map(([l, x]) => [l, own(x.readme) ?? main]));
};

async function dirSize(d) {
  let n = 0;
  for (const e of await readdir(d, { withFileTypes: true }).catch(() => [])) { const p = join(d, e.name); n += e.isDirectory() ? await dirSize(p) : (await stat(p).catch(() => ({ size: 0 }))).size; }
  return n;
}
async function clearCache() { await rm(join(DATA, "cache"), { recursive: true, force: true }); await mkdir(join(DATA, "cache"), { recursive: true }); }

async function scanRepo(repo) {
  const f = `cache/scan-${sha(repo.id + repo.pushed + SCAN_VERSION).slice(0, 16)}.json`;
  const old = await load(f, null);
  if (old) return old;
  let t;
  try { t = await gh.tree(repo, session?.token); } catch (e) { if (e.status === 409) t = { files: [] }; else throw e; }
  const read = async (p) => readFile(await cached(repo, p));
  const items = await scan({
    repo, files: t.files, read,
    readAll: async (ps) => { const out = []; for (let i = 0; i < ps.length; i += 12) out.push(...await Promise.all(ps.slice(i, i + 12).map((p) => read(p).then(String, (e) => { if (e.status === 404) return null; throw e; })))); return out; },
    parent: async () => { const d = await gh.api(`/repos/${repo.full}`, session?.token), p = d.source ?? d.parent; return p && { owner: p.owner.login, name: p.name }; },
  });
  const res = { items, truncated: !!t.truncated, readme: findReadme(t.files) };
  await save(f, res);
  return res;
}

async function signIn(token) {
  const u = await gh.api("/user", token);
  session = { uid: u.id, token, login: u.login, name: u.name ?? u.login, avatar: u.avatar_url };
  forks = null;
  await saveSession();
  return publicSession();
}

async function enter(login, signedIn) {
  const u = await gh.api(`/users/${encodeURIComponent(login)}`);
  session = { uid: u.id, login: u.login, name: u.name ?? u.login, avatar: u.avatar_url, signedIn }; forks = null;
  await saveSession();
  return publicSession();
}

const bad = (m, s = 400) => { throw new gh.GhError(s, m); };
const routes = {
  "GET /api/session": async () => ({ session: publicSession(), lang }),
  "POST /api/lang": async (b) => { globalThis.myFork.setLang(String(b.lang)); return { ok: true }; },
  // 앱 창 안에 GitHub 로그인 화면을 띄우고, 로그인이 끝나면 계정 이름만 받아옵니다.
  "POST /api/login/window": async () => {
    const login = await globalThis.myFork.login();
    return login ? { session: await enter(login, true) } : { cancelled: true };
  },
  "POST /api/login/window/close": async () => { globalThis.myFork.close(); return { ok: true }; },
  "GET /api/login/window": async () => globalThis.myFork.state(),
  "POST /api/login/token": (b) => signIn(String(b.token ?? "").trim() || bad(t("토큰을 입력해 주세요."))),
  "POST /api/login/guest": async (b) => {
    const login = String(b.login ?? "").trim().replace(/^@|^https?:\/\/github\.com\//g, "").replace(/\/.*$/, "");
    if (!/^[\w-]{1,39}$/.test(login)) bad(t("GitHub 사용자 이름을 확인해 주세요."));
    return enter(login, false);
  },
  "POST /api/logout": async () => { session = null; tellSession(); forks = null; repos.clear(); await rm(join(DATA, "session.json"), { force: true }); await clearCache(); return { ok: true }; },
  "GET /api/forks": (b, q) => (session ? getForks(q.get("refresh")) : bad(t("로그인이 필요합니다."), 401)),
  "POST /api/seen": async (b) => { const m = mine(); m.fresh = m.fresh.filter((i) => i !== b.id); await saveLibrary(); return { ok: true }; },
  "POST /api/fav": async (b) => { const m = mine(), k = String(b.key).slice(0, 600); m.favs = m.favs.filter((x) => x !== k); if (b.on) m.favs.unshift(k); await saveLibrary(); return { ok: true }; },
  "POST /api/memo": async (b) => {
    const m = mine(), text = String(b.text ?? ""), id = Number(b.id);
    if (!Number.isSafeInteger(id)) bad(t("저장소를 찾지 못했습니다."));
    if (text.length > MEMO_MAX) bad(t("메모가 너무 깁니다. 10만 자까지 적을 수 있습니다."));
    if (text.trim()) m.memos[id] = { text, at: Date.now() }; else delete m.memos[id];
    await saveLibrary(); return { ok: true };
  },
  "POST /api/export": async () => {
    if (!session) bad(t("로그인이 필요합니다."), 401);
    const m = mine(), order = new Map((forks ?? []).map((r, i) => [r.id, [i, r.full]])), place = (n) => order.get(n.id)?.[0] ?? Infinity, d = new Date();
    const notes = Object.entries(m.memos).map(([id, v]) => ({ id: +id, repo: order.get(+id)?.[1] ?? "", ...v })).sort((x, y) => (place(x) === place(y) ? 0 : place(x) - place(y)));
    if (!notes.length && !m.favs.length) return { empty: true };
    const date = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
    return { saved: await globalThis.myFork.saveFile(`${t("My Fork 메모")} ${date}.md`, writeNotes({ account: session.login, date, notes, favs: m.favs })), memos: notes.length, favs: m.favs.length };
  },
  "POST /api/import": async () => {
    if (!session) bad(t("로그인이 필요합니다."), 401);
    const text = await globalThis.myFork.openFile();
    if (text === null) return { cancelled: true };
    const d = readNotes(text) ?? bad(t("My Fork에서 내보낸 파일이 아닙니다."));
    const m = mine(), own = new Set((forks ?? []).map((r) => r.id)); let memos = 0, kept = 0, lost = 0;
    for (const x of d.notes) {
      if (!Number.isSafeInteger(x?.id) || typeof x.text !== "string" || !x.text.trim() || x.text.length > MEMO_MAX) continue;
      // 다시 포크했거나 다른 계정이라 번호가 다르면 저장소 이름으로 찾음
      const name = String(x.repo ?? "").split("/").pop(), id = own.has(x.id) ? x.id : (name && (forks ?? []).find((r) => r.name === name)?.id) || x.id;
      const at = Math.min(Number(x.at) || 0, Date.now()), old = m.memos[id];
      if (old?.text === x.text) continue;
      if (old && old.at > at) { kept++; continue; } // 이 컴퓨터에서 나중에 쓴 메모는 그대로 둠
      m.memos[id] = { text: x.text, at: old?.at === at ? Date.now() : at }; memos++; // 시각이 같은데 내용이 다르면 파일을 직접 고친 것
      if (!own.has(id)) lost++;
    }
    const add = new Set(d.favs.filter((k) => typeof k === "string" && k.length <= 600 && !m.favs.includes(k))); m.favs.push(...add);
    await saveLibrary(); return { memos, kept, lost, favs: add.size };
  },
  "GET /api/about": async () => ({ version: PKG.version, repo: REPO, theme: globalThis.myFork.theme(), ...globalThis.myFork.options(), cache: await dirSize(join(DATA, "cache")) }),
  "GET /api/notices": async () => ({ text: await readFile(join(HERE, "THIRD_PARTY_NOTICES.md"), "utf8") }),
  "GET /api/update": () => checkUpdate(),
  "POST /api/options": async (b) => { globalThis.myFork.setOptions(b); return { ok: true }; },
  "POST /api/login/window/visible": async (b) => { globalThis.myFork.showLogin(!!b.on); return { ok: true }; },
  "POST /api/theme": async (b) => { globalThis.myFork.setTheme(["light", "dark"].includes(b.theme) ? b.theme : "system"); return { ok: true }; },
  "POST /api/cache/clear": async () => { await clearCache(); return { ok: true }; },
  "GET /api/scan": async (b, q) => {
    if (!session) bad(t("로그인이 필요합니다."), 401);
    if (!forks) await getForks();
    return scanRepo(repos.get(q.get("key")) ?? bad(t("포크 목록을 새로고침해 주세요."), 404));
  },
};

async function sendFile(req, res, file, headers) {
  const { size } = await stat(file), m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  let a = 0, z = size - 1, code = 200;
  if (m && (m[1] || m[2])) {
    if (m[1]) { a = +m[1]; if (m[2]) z = Math.min(+m[2], z); } else a = Math.max(0, size - +m[2]);
    if (a > z) return res.writeHead(416, { "content-range": `bytes */${size}` }).end();
    code = 206; headers["content-range"] = `bytes ${a}-${z}/${size}`;
  }
  res.writeHead(code, { ...headers, "accept-ranges": "bytes", "content-length": size ? z - a + 1 : 0 });
  if (req.method === "HEAD" || !size) return res.end();
  createReadStream(file, { start: a, end: z }).on("error", () => res.destroy()).pipe(res);
}

// 포크한 코드는 믿을 수 없는 코드로 취급: 로그인 정보에 닿지 못하는 격리된 환경에서만 실행
// 통신은 앱 내부 주소로만 허용
const SANDBOX = () => { const o = [...origins].join(" "); return `sandbox allow-scripts allow-pointer-lock; connect-src ${o} blob: data:; form-action 'none'; frame-src ${o}`; };
let origins;
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost"), path = url.pathname;
  try {
    if (!origins.has(`http://${req.headers.host}`)) return res.writeHead(403).end();
    if (path.startsWith("/api/")) {
      const h = routes[`${req.method} ${path}`];
      if (!h) return res.writeHead(404).end();
      if (req.headers["x-my-fork"] !== "1" || (req.headers.origin && !origins.has(req.headers.origin))) return res.writeHead(403).end();
      let body = "";
      for await (const c of req) if ((body += c).length > 1e6) return res.writeHead(413).end();
      let out;
      try { out = await h(body ? JSON.parse(body) : {}, url.searchParams); }
      catch (e) { if (e.offline) e = new gh.GhError(503, t("GitHub 로그인 화면을 열지 못했습니다. 인터넷 연결을 확인해 주세요.")); if (!(e instanceof gh.GhError)) console.error(e); return res.writeHead(e.status ?? 500, { "content-type": TYPES.json }).end(JSON.stringify({ error: e instanceof gh.GhError ? e.message : t("처리 중 문제가 생겼습니다. 다시 시도해 주세요.") })); }
      return res.writeHead(200, { "content-type": TYPES.json, "cache-control": "no-store" }).end(JSON.stringify(out));
    }
    if (req.method !== "GET" && req.method !== "HEAD") return res.writeHead(405).end();
    const raw = /^\/raw\/([0-9a-f]{20})\/(.+)$/.exec(path);
    if (raw) {
      const repo = repos.get(raw[1]);
      if (!repo) return res.writeHead(404).end();
      const p = decodeURIComponent(raw[2]);
      if (p.split(/[\\/]/).some((x) => x === ".." || x === ".")) return res.writeHead(400).end();
      const text = url.searchParams.has("text");
      return await sendFile(req, res, await cached(repo, p), { "content-type": text ? "text/plain; charset=utf-8" : type(p), "access-control-allow-origin": "*", "cache-control": "private, max-age=604800, immutable", "content-security-policy": SANDBOX(), "x-content-type-options": "nosniff" });
    }
    let p = decodeURIComponent(path);
    if (p === "/") return res.writeHead(302, { location: "/ui/index.html" }).end();
    if (!/^\/(ui|sandbox|packs|vendor)\//.test(p)) return res.writeHead(404).end();
    const file = normalize(join(HERE, p));
    if (!file.startsWith(HERE + sep)) return res.writeHead(403).end();
    const own = p.startsWith("/ui/");
    return await sendFile(req, res, file, { "content-type": type(file), "cache-control": "no-cache", ...(own
      ? { "content-security-policy": "default-src 'self'; img-src 'self' data: https://avatars.githubusercontent.com; media-src 'self' https:; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" }
      : { "access-control-allow-origin": "*", "content-security-policy": SANDBOX() }) });
  } catch (e) {
    if (res.headersSent) return res.destroy();
    res.writeHead(e.code === "ENOENT" ? 404 : e.status ?? 500).end();
  }
});

export const ready = new Promise((ok, no) => {
  const listen = (port) => {
    server.removeAllListeners("error");
    server.once("error", (e) => (e.code === "EADDRINUSE" && port < START + 50 ? listen(port + 1) : no(e)));
    server.listen(port, "127.0.0.1", () => {
      origins = new Set([`http://localhost:${port}`, `http://127.0.0.1:${port}`]);
      ok(`http://localhost:${port}`);
    });
  };
  server.removeAllListeners("listening");
  listen(START);
});
