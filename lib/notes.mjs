// 모든 메모를 사람이 읽을 수 있는 MD 파일 하나로 만들고, 그 파일에서 다시 읽어 옵니다.
// 앱이 읽을 정보는 화면에 보이지 않는 주석(<!-- my-fork:… -->)에 넣습니다.
import { t } from "../ui/lang.js";
const hidden = (kind, data) => `<!-- my-fork:${kind} ${JSON.stringify(data).replace(/[<>]/g, (c) => (c === "<" ? "\\u003c" : "\\u003e"))} -->`;
// 메모 내용에 같은 모양의 주석이 있으면 역슬래시를 붙여 구분하고, 읽을 때 되돌림
const guard = (s) => s.replace(/<!-- my-fork(\\*):/g, "<!-- my-fork$1\\:"), unguard = (s) => s.replace(/<!-- my-fork(\\*)\\:/g, "<!-- my-fork$1:");

export function writeNotes({ account, date, notes, favs }) {
  const out = [`# ${t("My Fork 메모")}`, "", `@${account} · ${date} · ${t("메모 {0}개", notes.length)}`, "", hidden("file", { version: 1, account }), ""];
  for (const n of notes) out.push("---", "", hidden("note", { id: n.id, repo: n.repo, at: n.at }), n.repo ? `## [${n.repo.split("/").pop()}](https://github.com/${n.repo})` : `## ${t("목록에 없는 저장소")} (${n.id})`, "", guard(n.text), "<!-- my-fork:end -->", "");
  out.push(hidden("favs", favs), "");
  return out.join("\n");
}
// My Fork에서 만든 파일이 아니면 null
export function readNotes(file) {
  const s = file.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (/^\s*\{/.test(s)) { // 2.6까지 쓰던 JSON 백업
    try { const d = JSON.parse(s); return ["my-fork", "fork-preview"].includes(d?.app) && Array.isArray(d.memos) && Array.isArray(d.favs) ? { notes: d.memos, favs: d.favs } : null; } catch { return null; }
  }
  if (!/^<!-- my-fork:file /m.test(s)) return null;
  const parse = (x) => { try { return JSON.parse(x); } catch { return null; } }, notes = [];
  for (const [, head, body] of s.matchAll(/^<!-- my-fork:note (.*) -->\n([\s\S]*?)\n?<!-- my-fork:end -->/gm)) {
    const d = parse(head); if (d) notes.push({ ...d, text: unguard(body.replace(/^\n*## (\[[^\]\n]*\]\(https:\/\/github\.com\/[^)\n]*\)|[^\n]*\(\d+\))[ \t]*(\n\n?|$)/, "")) });
  }
  const favs = parse(/^<!-- my-fork:favs (.*) -->/m.exec(s)?.[1] ?? "[]");
  return { notes, favs: Array.isArray(favs) ? favs : [] };
}
