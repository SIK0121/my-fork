// My Fork — 데스크톱 앱 창과 GitHub 로그인 화면
import { app, BrowserWindow, WebContentsView, Menu, session, shell, nativeTheme, dialog, safeStorage, screen, Tray, Notification, nativeImage } from "electron";
import { join } from "node:path";
import { readFileSync, writeFileSync, mkdirSync, statSync, existsSync, cpSync, renameSync } from "node:fs";
import { t, lang, setLang, LANGS, LANGUAGES, systemLang } from "./ui/lang.js";

if (app.isPackaged) for (const k of Object.keys(process.env)) if (k.startsWith("FP_")) delete process.env[k]; // 시험용 설정은 배포본에서 무시
const LEFT = 380; // 로그인 화면 왼쪽 안내 영역 너비 (ui/style.css의 .login과 같은 값)
const LOGIN = process.env.FP_LOGIN_URL ?? "https://github.com/login";
const HOME = new URL(LOGIN).origin;
// 로그인 도중 이동해도 되는 곳: GitHub와 GitHub가 제공하는 Google·Apple 로그인
const allowed = (u) => { try { const x = new URL(u); return x.origin === HOME || (x.protocol === "https:" && ["accounts.google.com", "appleid.apple.com"].includes(x.hostname)); } catch { return false; } };
const openOutside = (u) => { if (/^https:\/\//.test(u)) shell.openExternal(u); };

app.setAppUserModelId("io.github.sik0121.myfork");
if (!app.requestSingleInstanceLock()) app.quit();
const MAC = process.platform === "darwin", HERE = import.meta.dirname;
let win = null, view = null, finish = null, done = false, tray = null, quitting = false, asking = false, signedIn = false, appUrl = null, server = null;
if (!process.env.FP_DATA) {
  process.env.FP_DATA = join(app.getPath("userData"), "data");
  // 예전 이름(포크 미리보기)으로 쓰던 로그인, 메모, 즐겨찾기를 처음 한 번 옮겨 옵니다. 원본은 남겨 둡니다.
  const old = join(app.getPath("appData"), "포크 미리보기");
  if (!existsSync(process.env.FP_DATA) && existsSync(join(old, "data"))) {
    const moving = process.env.FP_DATA + ".moving";
    try {
      cpSync(join(old, "data"), moving, { recursive: true, force: true, filter: (p) => !p.startsWith(join(old, "data", "cache")) });
      if (process.platform === "win32" && existsSync(join(old, "Local State"))) cpSync(join(old, "Local State"), join(app.getPath("userData"), "Local State")); // 저장된 토큰을 푸는 열쇠
      renameSync(moving, process.env.FP_DATA);
    } catch (e) { console.error("예전 데이터를 옮기지 못했습니다:", e.message); }
  }
}

// 창 크기·위치와 화면 모드 기억
const PREFS = join(process.env.FP_DATA, "window.json");
let prefs = {};
try { prefs = JSON.parse(readFileSync(PREFS, "utf8")); } catch {}
const savePrefs = () => { try { mkdirSync(process.env.FP_DATA, { recursive: true }); writeFileSync(PREFS, JSON.stringify(prefs)); } catch {} };
function savedBounds() {
  const b = prefs.bounds;
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return { width: 1360, height: 880 };
  const seen = screen.getAllDisplays().some(({ workArea: a }) => b.x + b.width > a.x + 80 && b.x < a.x + a.width - 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 80);
  return seen ? b : { width: b.width, height: b.height }; // 모니터가 바뀌어 화면 밖이면 가운데에
}

function closeLogin(result = null) {
  const f = finish, v = view;
  finish = view = null;
  if (v) { if (win && !win.isDestroyed()) win.contentView.removeChildView(v); const s = v.webContents.session; v.webContents.close(); s.clearStorageData().catch(() => {}); }
  f?.(result);
}
const place = () => { if (!view || !win) return; const [w, h] = win.getContentSize(); view.setBounds({ x: LEFT + 1, y: 0, width: Math.max(0, w - LEFT - 1), height: h }); };

globalThis.myFork = {
  options: () => ({ mac: MAC, tray: prefs.tray ?? null, notify: prefs.notify ?? true, sort: prefs.sort ?? "date" }),
  setOptions: (o) => { if (typeof o.tray === "boolean") prefs.tray = o.tray; if (typeof o.notify === "boolean") prefs.notify = o.notify; savePrefs(); drawTray(); },
  onSession: (on) => { if (signedIn !== on) { signedIn = on; drawMenu(); } },
  saveFile: async (name, text) => {
    const { filePath } = await dialog.showSaveDialog(win, { defaultPath: join(app.getPath("documents"), name), filters: [{ name: t("마크다운 문서"), extensions: ["md"] }] });
    if (!filePath) return false;
    writeFileSync(filePath, text); return true;
  },
  openFile: async () => {
    const { filePaths } = await dialog.showOpenDialog(win, { properties: ["openFile"], filters: [{ name: t("My Fork 메모"), extensions: ["md", "json"] }] });
    if (!filePaths?.[0]) return null;
    return statSync(filePaths[0]).size > 2e7 ? "" : readFileSync(filePaths[0], "utf8");
  },
  showLogin: (on) => view?.setVisible(on),
  setLang: (l) => useLang(l),
  theme: () => prefs.theme ?? "system",
  setTheme: (t) => { prefs.theme = nativeTheme.themeSource = t; savePrefs(); },
  // 액세스 토큰은 운영체제의 암호화 기능으로 잠가 저장하고, 쓸 수 없으면 저장하지 않습니다.
  seal: (t) => { try { return safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(t).toString("base64") : undefined; } catch { return undefined; } },
  unseal: (t) => { try { return safeStorage.decryptString(Buffer.from(t, "base64")); } catch { return null; } },
  state: () => { let host = new URL(LOGIN).host; try { host = new URL(view.webContents.getURL()).host || host; } catch {} return { host, done }; },
  close: () => closeLogin(),
  login: () => new Promise((resolve, reject) => {
    closeLogin(); done = false; finish = resolve;
    // 디스크에 남지 않는 임시 공간에서 열고, 계정 이름을 확인하면 바로 지웁니다.
    const v = (view = new WebContentsView({ webPreferences: { partition: "github-login", sandbox: true, contextIsolation: true, nodeIntegration: false } })), wc = v.webContents;
    wc.session.setPermissionRequestHandler((_, __, cb) => cb(false));
    wc.setWindowOpenHandler(({ url }) => { if (allowed(url)) wc.loadURL(url); else openOutside(url); return { action: "deny" }; });
    const guard = (e) => { if (!allowed(e.url)) { e.preventDefault(); openOutside(e.url); } };
    wc.on("will-navigate", guard); wc.on("will-redirect", (e) => { if (e.isMainFrame) guard(e); });
    const check = async () => {
      if (view !== v || done || new URL(wc.getURL()).origin !== HOME) return;
      const name = await wc.executeJavaScript(`document.querySelector('meta[name="user-login"]')?.content ?? ""`).catch(() => "") || (await wc.session.cookies.get({ name: "dotcom_user" }))[0]?.value || "";
      if (view !== v || done || !/^[\w-]{1,39}$/.test(name)) return;
      done = true; closeLogin(name);
    };
    wc.on("dom-ready", check); wc.on("did-navigate-in-page", check);
    wc.on("did-fail-load", (_, code, __, ___, main) => { if (main && code !== -3 && view === v) { finish = null; closeLogin(); reject(Object.assign(new Error(), { offline: true })); } });
    win.contentView.addChildView(v); place(); wc.loadURL(LOGIN).catch(() => {}); wc.focus();
  }),
};

function open(command) {
  const run = () => command && win?.webContents.executeJavaScript(`window.fpCommand?.(${JSON.stringify(command)})`).catch(() => {});
  if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return run(); }
  win = new BrowserWindow({ ...savedBounds(), minWidth: 900, minHeight: 600, title: "My Fork", show: false, backgroundColor: nativeTheme.shouldUseDarkColors ? "#15181b" : "#f1f3f4", webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  const w = win;
  w.webContents.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: "deny" }; });
  w.webContents.on("will-navigate", (e) => { if (new URL(e.url).origin !== appUrl) e.preventDefault(); });
  w.webContents.on("did-start-navigation", (e) => { if (e.isMainFrame && !e.isSameDocument) closeLogin(); });
  if (prefs.maximized) w.maximize();
  w.on("close", (e) => {
    // 처음 닫을 때 한 번만 묻습니다. Mac은 원래 창을 닫아도 앱이 남으므로 묻지 않습니다.
    if (!MAC && !quitting && prefs.tray === undefined) { e.preventDefault(); return askTray(); }
    if (!w.flushed) { // 쓰던 메모를 저장한 뒤 닫음
      e.preventDefault(); if (w.flushed === false) return; w.flushed = false;
      const late = new Promise((ok) => setTimeout(ok, 1500));
      Promise.race([w.webContents.executeJavaScript("window.fpFlush?.()").catch(() => {}).then(() => server.flush()), late]).then(() => { w.flushed = true; if (quitting) app.quit(); else if (!w.isDestroyed()) w.close(); });
      return;
    }
    prefs.bounds = w.getNormalBounds(); prefs.maximized = w.isMaximized(); savePrefs();
  });
  w.on("resize", place); w.on("closed", () => { win = null; closeLogin(); });
  w.once("ready-to-show", () => { w.show(); run(); });
  w.loadURL(appUrl);
}
async function askTray() {
  if (asking) return; asking = true;
  const { response } = await dialog.showMessageBox(win, { type: "question", title: "My Fork", message: t("창을 닫아도 시스템 트레이에 남겨 둘까요?"), detail: t("트레이에 남겨 두면 새 포크와 새 버전을 알려 드립니다.\n이 선택은 나중에 도구 > 설정에서 바꿀 수 있습니다."), buttons: [t("트레이에 남기기"), t("완전히 종료"), t("취소")], defaultId: 0, cancelId: 2, noLink: true });
  asking = false;
  if (response === 2) return;
  prefs.tray = response === 0; savePrefs(); drawTray();
  if (prefs.tray) win?.close(); else app.quit();
}

function drawTray() {
  if (!prefs.tray) { tray?.destroy(); tray = null; return; }
  if (tray) return;
  try {
    const icon = nativeImage.createFromPath(join(HERE, "ui", MAC ? "trayTemplate.png" : "tray.png"));
    tray = new Tray(icon); tray.setToolTip("My Fork");
    tray.setContextMenu(Menu.buildFromTemplate([{ label: t("열기"), click: () => open() }, { label: t("새 포크 확인"), click: () => checkForks(true) }, { type: "separator" }, { label: t("종료"), click: () => app.quit() }]));
    if (!MAC) tray.on("click", () => open());
  } catch (e) { console.error(e); tray = null; }
}
function tell(title, body, act = open) {
  if (process.platform === "win32" && tray) { tray.removeAllListeners("balloon-click"); tray.once("balloon-click", () => act()); return tray.displayBalloon({ title, content: body, icon: nativeImage.createFromPath(join(HERE, "ui", "tray.png")) }); }
  if (Notification.isSupported()) { const n = new Notification({ title, body }); n.on("click", () => act()); n.show(); }
}
// 언어를 바꾸면 메뉴, 트레이, 화면을 함께 바꿉니다. 고른 적이 없으면 컴퓨터 언어를 따릅니다.
function useLang(l) {
  if (!LANGS.includes(l)) return;
  prefs.lang = l; savePrefs(); setLang(l); drawMenu(); tray?.destroy(); tray = null; drawTray();
  win?.webContents.executeJavaScript(`window.fpCommand?.("lang:${l}")`).catch(() => {});
}
// 창이 닫혀 있는 동안 한 시간에 한 번 새 포크와 새 버전을 확인합니다. 알림은 한 번에 하나만 띄웁니다.
async function watch() { if (!(await checkForks())) await checkVersion(); }
// 같은 버전은 한 번만 알립니다. 누르면 다운로드 페이지가 열립니다.
async function checkVersion() {
  if (win || prefs.notify === false) return;
  try {
    const { version, url } = await server.checkUpdate();
    if (!version || version === prefs.told || win) return;
    prefs.told = version; savePrefs();
    tell(t("새 버전 {0}이 나왔습니다", version), t("누르면 다운로드 페이지가 열립니다."), () => openOutside(url));
  } catch (e) { console.error(e); }
}
async function checkForks(asked) {
  if (asked && win) return open("refresh");
  if (!asked && (win || prefs.notify === false)) return;
  try {
    const added = await server.checkForks();
    if (added.length) { tell(t("새 포크 {0}개를 찾았습니다", added.length), added.join(", ")); return true; }
    if (asked) tell("My Fork", signedIn ? t("새 포크가 없습니다.") : t("로그인한 뒤 확인할 수 있습니다."));
  } catch (e) { if (asked) tell("My Fork", e.message); }
}

function drawMenu() {
  const go = (c) => () => open(c), quit = { label: MAC ? t("My Fork 종료") : t("종료"), accelerator: MAC ? "Cmd+Q" : "Ctrl+Q", click: () => app.quit() }, line = { type: "separator" };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(MAC ? [{ role: "appMenu", label: "My Fork", submenu: [{ label: t("My Fork 정보"), click: go("about") }, line, { role: "hide", label: t("가리기") }, line, quit] }] : []),
    { label: t("편집"), submenu: [{ role: "undo", label: t("실행 취소") }, { role: "redo", label: t("다시 실행") }, line, { role: "cut", label: t("잘라내기") }, { role: "copy", label: t("복사") }, { role: "paste", label: t("붙여넣기") }, { role: "selectAll", label: t("모두 선택") }] },
    { label: t("보기"), submenu: [{ label: t("포크 새로고침"), accelerator: "CmdOrCtrl+R", click: go("refresh") },
      { label: t("포크 정렬"), submenu: [["date", t("포크한 날짜순 (최신 먼저)")], ["name", t("이름순")]].map(([k, label]) => ({ label, type: "radio", checked: (prefs.sort ?? "date") === k, click: () => { prefs.sort = k; savePrefs(); open(`sort:${k}`); } })) }, line, { role: "zoomIn", label: t("확대") }, { role: "zoomOut", label: t("축소") }, { role: "resetZoom", label: t("원래 크기") }, { role: "togglefullscreen", label: t("전체 화면") }] },
    { label: t("창"), submenu: [{ role: "minimize", label: t("최소화") }, { role: "close", label: t("닫기") }] },
    { label: t("도구"), submenu: [
      { label: t("메모"), enabled: signedIn, submenu: [{ label: t("MD 파일로 내보내기..."), click: go("export") }, { label: t("MD 파일에서 가져오기..."), click: go("import") }] }, line,
      { label: t("정보"), click: go("about") }, { label: t("설정"), accelerator: "CmdOrCtrl+,", click: go("settings") },
      { label: "언어 / Language", submenu: LANGS.map((l) => ({ label: LANGUAGES[l].name, type: "radio", checked: lang === l, click: () => useLang(l) })) }, line,
      { label: t("계정 변경"), enabled: signedIn, click: go("switch") }, signedIn ? { label: t("로그아웃"), click: go("logout") } : { label: t("로그인"), click: go("login") }, ...(MAC ? [] : [line, quit]) ] },
  ]));
}

app.on("before-quit", () => { quitting = true; });
app.on("window-all-closed", () => { if (!MAC && !tray) app.quit(); });
app.on("activate", () => { if (appUrl) open(); });
app.on("second-instance", () => { if (appUrl) open(); });
app.whenReady().then(async () => {
  nativeTheme.themeSource = prefs.theme ?? "system";
  setLang(prefs.lang ?? systemLang(app.getPreferredSystemLanguages()[0] ?? app.getLocale()));
  session.defaultSession.setPermissionRequestHandler((_, p, cb) => cb(["clipboard-sanitized-write", "fullscreen", "pointerLock"].includes(p)));
  drawMenu();
  server = await import("./server.mjs"); appUrl = await server.ready;
  drawTray(); open();
  setInterval(watch, +(process.env.FP_CHECK_MS ?? 3600000));
}).catch((e) => { dialog.showErrorBox(t("My Fork를 시작하지 못했습니다"), String(e?.message ?? e)); app.quit(); });
