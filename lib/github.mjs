// GitHub 통신: 포크 목록, 파일 트리, 원본 파일
import { t, lang } from "../ui/lang.js";
export const API = process.env.FP_API ?? "https://api.github.com";
export const RAW = process.env.FP_RAW ?? "https://raw.githubusercontent.com";

export class GhError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const headers = (token, extra = {}) => ({
  "user-agent": "my-fork",
  "x-github-api-version": "2022-11-28",
  accept: "application/vnd.github+json",
  ...(token ? { authorization: `Bearer ${token}` } : {}),
  ...extra,
});

async function net(url, init) {
  try {
    return await fetch(url, { signal: AbortSignal.timeout(60000), ...init });
  } catch {
    throw new GhError(503, t("GitHub에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요."));
  }
}

export async function api(path, token) {
  const r = await net(API + path, { headers: headers(token) });
  if (r.ok) return r.json();
  if (r.status === 401) throw new GhError(401, t("로그인이 만료되었거나 토큰이 올바르지 않습니다. 다시 로그인해 주세요."));
  if ((r.status === 403 || r.status === 429) && r.headers.get("x-ratelimit-remaining") === "0") {
    const at = new Date(+r.headers.get("x-ratelimit-reset") * 1000).toLocaleTimeString(lang === "ko" ? "ko-KR" : "en-US", { hour: "2-digit", minute: "2-digit" });
    throw new GhError(429, t("GitHub의 시간당 조회 한도를 모두 썼습니다. {0} 이후에 새로고침해 주세요.", at) + (token ? "" : " " + t("액세스 토큰으로 로그인하면 한도가 크게 늘어납니다.")));
  }
  if (r.status === 404) throw new GhError(404, t("GitHub에서 찾을 수 없습니다. 이름을 확인해 주세요."));
  if (r.status === 409) throw new GhError(409, t("비어 있는 저장소입니다."));
  throw new GhError(r.status, t("GitHub가 요청을 거절했습니다 ({0}).", r.status));
}

export async function listForks({ token, login }) {
  const out = [];
  let owner = null; // 목록이 실제로 누구의 것인지 (이름이 바뀐 계정 확인용)
  for (let page = 1; page <= 20; page++) {
    const q = `per_page=100&page=${page}&sort=pushed`;
    const list = await api(token ? `/user/repos?affiliation=owner,organization_member&${q}` : `/users/${encodeURIComponent(login)}/repos?${q}`, token);
    owner ??= list[0]?.owner.id ?? null;
    out.push(...list.filter((r) => r.fork));
    if (list.length < 100) break;
  }
  return { owner, forks: out.map((r) => ({
    id: r.id, full: r.full_name, owner: r.owner.login, name: r.name, desc: r.description ?? "", branch: r.default_branch,
    pushed: r.pushed_at, created: r.created_at, private: r.private, url: r.html_url, homepage: r.homepage ?? "", stars: r.stargazers_count,
  })) };
}

export async function tree(repo, token) {
  const t = await api(`/repos/${repo.full}/git/trees/${encodeURIComponent(repo.branch)}?recursive=1`, token);
  return { files: t.tree.filter((e) => e.type === "blob").map((e) => ({ path: e.path, size: e.size ?? 0 })), truncated: !!t.truncated };
}

export const rawUrl = (repo, path) => `${RAW}/${repo.full}/${encodeURIComponent(repo.branch)}/${path.split("/").map(encodeURIComponent).join("/")}`;

export async function raw(repo, path, token) {
  const r = await net(rawUrl(repo, path), { headers: token ? { authorization: `Bearer ${token}` } : {} });
  if (!r.ok) throw new GhError(r.status, t("파일을 받지 못했습니다: {0}", path));
  return Buffer.from(await r.arrayBuffer());
}


// 새 버전 확인: 조회 한도를 쓰지 않도록 최신 릴리스 주소가 어디로 이어지는지만 봅니다.
export async function latestRelease(repo) {
  const r = await fetch(`${process.env.FP_WEB ?? "https://github.com"}/${repo}/releases/latest`, { redirect: "manual", signal: AbortSignal.timeout(10000) }).catch(() => null);
  return /\/releases\/tag\/v?(\d+\.\d+\.\d+)$/.exec(r?.headers.get("location") ?? "")?.[1] ?? null;
}
