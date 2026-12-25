// 저장소 파일 목록을 보고 "미리볼 수 있는 효과"를 이름과 함께 찾아냅니다.
// 구조를 아는 저장소는 전용 규칙으로, 나머지는 공통 규칙(CSS·셰이더·Lottie·HTML·영상/이미지)으로 처리합니다.
import { readFileSync, existsSync } from "node:fs";

const PACKS = new URL("../packs/", import.meta.url);
export const words = (s) => s.replace(/\.[^.]+$/, "").replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_\-.]+/g, " ").trim().replace(/^./, (c) => c.toUpperCase());
const base = (p) => p.split("/").pop();
const dir = (p) => p.split("/").slice(0, -1).join("/");
const json = async (c, p) => JSON.parse((await c.read(p)).toString("utf8"));

const CAT = {
  moves: "공격 동작", fire: "불", explosions: "폭발", water: "물", ice: "얼음", lightning: "번개", scifi: "SF", melee: "근접 공격", impacts: "타격",
  projectiles: "발사체", spawn: "등장·소멸", arcane: "비전 마법", holy: "신성", shadow: "어둠", status: "상태 이상", nature: "자연", weather: "날씨",
  ui: "UI", pickups: "아이템 획득", transitions: "화면 전환", critters: "생물",
  opening: "오프닝", typography: "타이포그래피", "ui-entrance": "UI 등장", camera: "카메라", data: "데이터", interaction: "인터랙션",
  transition: "화면 전환", rhythm: "리듬·몽타주", effects: "빛·강조 효과", outro: "마무리",
  CAM: "인물 카메라 무빙", OBJ: "사물 카메라 무빙", ACT: "액션", ONE: "원테이크", SC: "장면", FAM: "유명 샷", PRD: "제품 샷", SHOW: "쇼케이스", ANG: "앵글·샷 크기", STORY: "스토리", display: "신호 시각화",
  "3D & Miniature": "3D·미니어처", Cartoons: "카툰", "Data & Maps": "데이터·지도", "Edit & Documentary": "편집·다큐멘터리", "Film & Tape": "필름·테이프",
  Games: "게임", "Graphic & Type": "그래픽·타이포", "Instruments & Evidence": "계측·기록", "Light & Lines": "빛·선", "Line Diagrams": "선화 도해",
  "Painting & Illustration": "회화·일러스트", "Print & Printmaking": "인쇄·판화", "Screens & Interfaces": "스크린·인터페이스", "Sketch & Board": "스케치·보드", "Traditional Crafts": "전통 공예",
};
const cat = (k) => CAT[k] ?? (/[가-힣]/.test(k) ? k : words(k));

// ── 전용 규칙 ──────────────────────────────────────────────
const recipes = [
  { // 코드로 그리는 픽셀 아트 효과
    test: (c) => c.has("src/core/index.js") && c.has("src/fx/index.js"),
    async run(c) {
      const info = {};
      if (c.has("docs/CATALOG.md"))
        for (const m of (await c.read("docs/CATALOG.md")).toString().matchAll(/^\| (.+?) \| `(.+?)` \| (.*?) \| .*? \| (.*?) \|$/gm)) info[m[2]] = { name: m[1], desc: m[4], loop: m[3].startsWith("loop") };
      return c.files.filter((f) => /^src\/fx\/[^/]+\/[^_/][^/]*\.js$/.test(f.path)).map((f) => {
        const id = f.path.slice(7, -3), i = info[id];
        return { name: i?.name ?? words(base(f.path)), desc: i?.desc ?? "", cat: cat(id.split("/")[0]), kind: "pixel", path: f.path, src: f.path, tag: "실시간" };
      });
    },
  },
  { // 카메라 무빙 템플릿 (3D 블로킹 영상 + AI 결과 영상)
    test: (c) => c.has("templates/INDEX.md") && c.files.some((f) => /^templates\/[^/]+\/pill\.mp4$/.test(f.path)),
    async run(c) {
      const info = {}, cards = {};
      for (const m of (await c.read("templates/INDEX.md")).toString().matchAll(/\| \[([\w-]+): (.+?)\]\(.*?\) \| (.*?) \|/g)) info[m[1]] = { name: m[2], desc: m[3] };
      if (c.has("gallery/data.json")) for (const x of (await json(c, "gallery/data.json")).cards ?? []) cards[x.id] = x;
      return c.files.filter((f) => /^templates\/[^/]+\/pill\.mp4$/.test(f.path)).map((f) => {
        const d = dir(f.path), id = base(d), card = cards[id], res = card?.result && `gallery/${card.result}`;
        const videos = [{ label: "3D 카메라 원본", path: f.path }];
        if (res && c.has(res)) videos.unshift({ label: "AI 영상 결과", path: res });
        return { name: info[id]?.name ?? words(id.replace(/^[A-Z]+\d+-/, "")), code: id.split("-")[0], desc: info[id]?.desc ?? "", cat: cat(id.match(/^[A-Z]+/)?.[0] ?? "기타"),
          kind: "video", poster: videos.length === 1 && c.has(`${d}/poster.jpg`) ? { path: `${d}/poster.jpg` } : card?.poster && c.has(`gallery/${card.poster}`) ? { path: `gallery/${card.poster}` } : null, videos, src: c.has(`${d}/template.ts`) ? `${d}/template.ts` : f.path };
      });
    },
  },
  { // 영화 스타일 모음 (영상은 원작자 공개 사이트)
    test: (c) => c.has("styleboard/catalog.json") && c.files.some((f) => /^styles\/[^/]+\/style\.json$/.test(f.path)),
    async run(c) {
      const films = c.has("styleboard/films_repo.json") ? await json(c, "styleboard/films_repo.json") : { films: {} };
      return (await json(c, "styleboard/catalog.json")).map((s) => {
        const poster = `styles/${s.slug}/poster.jpg`, has = films.films?.[s.slug];
        return { name: s.en, code: s.num, desc: s.line, cat: cat(s.cat_en), kind: has ? "video" : "image", poster: c.has(poster) ? { path: poster } : null, image: { path: poster },
          videos: has ? [{ label: s.film ?? "데모", url: `${films.base}${s.slug}.mp4` }] : [], hover: true, sound: true, src: `styles/${s.slug}/STYLE.md` };
      });
    },
  },
  { // 모션 샷 라이브러리 (영상은 원작자 공개 사이트)
    test: (c) => c.has("gallery/api/library.json") && c.has("gallery/translations.js"),
    async run(c) {
      const lib = await json(c, "gallery/api/library.json"), tr = (await c.read("gallery/translations.js")).toString(), en = {};
      for (const block of ["cardsEn", "stylesEn"]) {
        const i = tr.indexOf(`${block}: {`);
        if (i >= 0) for (const m of tr.slice(i, tr.indexOf("\n  }", i)).matchAll(/^\s*(?:'([^']+)'|"([^"]+)"|([\w$]+)):\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"),?\s*$/gm))
          en[m[1] ?? m[2] ?? m[3]] ??= (m[4] ?? m[5]).replace(/\\(.)/g, "$1");
      }
      const p = await c.parent(), site = p ? `https://${p.owner.toLowerCase()}.github.io/${p.name}/` : null;
      return lib.cards.flatMap((card) => card.styles.filter((s) => s.media).map((s) => {
        const url = s.media.url.replace(/^\.\//, ""), local = `gallery/${url.split("?")[0]}`, poster = `gallery/media/poster/${s.key}.jpg`;
        return { name: words(s.key), desc: en[s.key] ?? en[card.name] ?? s.description ?? card.summary, cat: cat(card.category), kind: "video", poster: c.has(poster) ? { path: poster } : null,
          videos: [c.has(local) ? { label: "미리보기", path: local } : { label: "미리보기", url: site + url }], src: card.source };
      }));
    },
  },
  { // 미리 렌더링해 둔 팩 (브라우저에서 바로 실행할 수 없는 저장소)
    test: (c) => !!c.pack,
    run: async (c) => JSON.parse(readFileSync(new URL(`${c.pack}/items.json`, PACKS), "utf8")).map((i) => ({ ...i, cat: cat(i.cat) })),
  },
];
const packFor = (c) => {
  const p = c.has("manim/animation/creation.py") ? "manim" : c.has("packages/react-three-rapier/package.json") && c.has("demo/src/App.tsx") ? "rapier" : null;
  return p && existsSync(new URL(`${p}/items.json`, PACKS)) ? p : null;
};

// ── 공통 규칙 ──────────────────────────────────────────────
const SKIP_DIR = /(^|\/)(node_modules|bower_components|vendor|third_party|\.[^/]+|i18n|locales?|coverage|__tests__|tests?|spec|fixtures|e2e)\//i;
const SKIP_NAME = /(^|[\/_-])(logo|icon|favicon|banner|badge|avatar|sponsor|wechat|wx|qr|og-image|social|cover|screenshot)s?([._-]|\d|$)/i;
const SKIP_SHOTS = /(^|\/)(screenshots?|icons?|logos?|favicons?|flags?|sponsors?|brand)\//i;
const SHOW_DIR = /(^|\/)(gallery|examples?|demos?|previews?|showcase|samples?|effects?|baseline_images|animations?)\//i;
const PRIMARY = /^(preview|demo|poster|thumb(nail)?|cover|index|screenshot|example)$/i;
const isMin = (p) => /[.-]min\./.test(p) || /(^|\/)(dist|build|out)\//.test(p);

async function generic(c) {
  const files = c.files.filter((f) => /baseline_images\//.test(f.path) || !SKIP_DIR.test(f.path)), items = [];

  // CSS @keyframes
  const css = files.filter((f) => /\.css$/.test(f.path) && f.size < 600000).sort((a, b) => isMin(a.path) - isMin(b.path) || a.size - b.size).slice(0, 150), seen = new Set();
  const texts = await c.readAll(css.map((f) => f.path));
  css.forEach((f, i) => {
    for (const m of (texts[i] ?? "").matchAll(/@keyframes\s+["']?([\w-]+)/g)) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      items.push({ name: words(m[1]), desc: "", cat: css.length > 4 && dir(f.path) ? cat(base(dir(f.path))) : "CSS 애니메이션", kind: "css", path: f.path, key: m[1], src: f.path, tag: "실시간" });
    }
  });
  // 셰이더
  for (const f of files) if (/\.(frag|fs|fsh|glsl)$/i.test(f.path) && f.size < 200000 && !/vert|\.vs|common|util|include|noise\.glsl/i.test(base(f.path)))
    items.push({ name: words(base(f.path)), desc: "", cat: "셰이더", kind: "glsl", path: f.path, src: f.path, tag: "실시간" });
  // Lottie
  for (const f of files) if (/\.json$/.test(f.path) && /lottie|animations?\//i.test(f.path) && f.size > 800 && f.size < 4e6 && !/(package|tsconfig|manifest|composer)[^/]*\.json$/.test(f.path))
    items.push({ name: words(base(f.path)), desc: "", cat: "Lottie", kind: "lottie", path: f.path, src: f.path, tag: "실시간" });
  // 단독 실행 HTML
  const html = files.filter((f) => /\.html?$/i.test(f.path) && !isMin(f.path) && !/(^|\/)(docs?|templates?|api|_)[^/]*\//i.test(f.path) && !/^(404|google|_)/.test(base(f.path)));
  const bundled = files.some((f) => /(^|\/)(vite|webpack|next|nuxt|svelte|astro|rollup)\.config\./.test(f.path));
  const pages = html.filter((f) => SHOW_DIR.test(f.path) || !/(^|\/)src\//.test(f.path)).slice(0, 200), bodies = await c.readAll(pages.map((f) => f.path));
  for (const [n, f] of pages.entries()) {
    if (/src=["'][^"']+\.(tsx?|jsx|vue|svelte)["']/.test(bodies[n] ?? "")) continue; // 빌드가 필요한 페이지
    if (bundled && base(f.path) === "index.html" && !SHOW_DIR.test(f.path)) continue;
    const index = /^index\.html?$/i.test(base(f.path));
    items.push({ name: words(index ? base(dir(f.path)) || c.repo.name : base(f.path)), desc: "", cat: "HTML 데모", kind: "html", path: f.path, src: f.path, tag: "실시간" });
  }
  // 영상·움직이는 이미지, 그리고 갤러리 폴더의 정지 이미지
  const media = files.filter((f) => !SKIP_SHOTS.test(f.path) && (/\.(gif|mp4|webm|apng)$/i.test(f.path) || (/\.(webp|png|jpe?g|svg|avif)$/i.test(f.path) && SHOW_DIR.test(f.path) && !/(^|\/)src\//.test(f.path))) && f.size < 60e6 && f.size > 400);
  const groups = new Map();
  for (const f of media) {
    const stem = base(f.path).replace(/\.[^.]+$/, ""), d = dir(f.path), folder = PRIMARY.test(stem) && d;
    if (!folder && SKIP_NAME.test(base(f.path))) continue;
    const k = folder ? d : `${d}/${stem}`;
    (groups.get(k) ?? groups.set(k, []).get(k)).push(f.path);
  }
  for (const [k, ps] of groups) {
    const vid = ps.filter((p) => /\.(mp4|webm)$/i.test(p)), gif = ps.find((p) => /\.(gif|apng|webp)$/i.test(p)), still = ps.find((p) => /\.(png|jpe?g|svg|avif)$/i.test(p));
    const name = words(base(k).replace(/^test_/, "")) || c.repo.name, main = vid[0] ?? gif ?? still;
    const top = dir(k).split("/").filter((s) => !/^(src|public|assets?|static|media|images?|img|docs?|tests?|gallery|examples?|demos?|readme)$/i.test(s)).pop();
    items.push({ name, desc: "", cat: top ? cat(top.replace(/^test_/, "")) : vid.length || gif ? "영상·움직이는 이미지" : "이미지", kind: vid.length ? "video" : "image", image: { path: gif ?? still }, poster: still ? { path: still } : null,
      videos: vid.map((p, i) => ({ label: vid.length > 1 ? words(base(p)) : `미리보기${i || ""}`, path: p })), src: main });
  }
  return items;
}

export async function scan(ctx) {
  const set = new Set(ctx.files.map((f) => f.path));
  ctx.has = (p) => set.has(p);
  ctx.pack = packFor(ctx);
  let items = [];
  const r = recipes.find((r) => r.test(ctx));
  if (r) { try { items = await r.run(ctx); } catch (e) { if (e.status) throw e; } } // 구조가 바뀌었으면 공통 규칙으로
  if (!items.length) items = await generic(ctx);
  return items.slice(0, 3000).map((i, n) => ({ id: String(n), ...i }));
}
