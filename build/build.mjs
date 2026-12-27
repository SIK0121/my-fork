// 사용법: node build/build.mjs <win32|darwin> <x64|arm64>
import { packager } from "@electron/packager";
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const [platform, arch] = process.argv.slice(2), root = join(import.meta.dirname, "..");
const { version } = JSON.parse(await readFile(join(root, "package.json"), "utf8")), name = "My Fork";
const [out] = await packager({
  dir: root, out: join(root, "dist"), name: "My Fork", executableName: platform === "darwin" ? "My Fork" : "MyFork", platform, arch, overwrite: true, asar: false, appVersion: version,
  icon: join(root, "build", platform === "darwin" ? "icon.icns" : "icon.ico"),
  ignore: [/^\/(build|dist|docs|node_modules)($|\/)/, /^\/\.git/, /^\/(README|README\.ko|CHANGELOG|SECURITY)\.md$/, /^\/package-lock\.json$/],
  appCopyright: "Copyright (c) 2026 SIK0121", appBundleId: "io.github.sik0121.myfork", extendInfo: { CFBundleDisplayName: name },
  win32metadata: { CompanyName: "SIK0121", FileDescription: name, ProductName: name },
});
// 한국어와 영어만 남겨 용량을 줄임
const keep = platform === "darwin" ? /^(ko|en)\.lproj$/ : /^(ko|en-US)\.pak$/, target = platform === "darwin" ? /\.lproj$/ : /\.pak$/;
const app = join(out, "My Fork.app"), dir = platform === "darwin" ? join(app, "Contents/Frameworks/Electron Framework.framework/Versions/A/Resources") : join(out, "locales");
for (const f of await readdir(dir)) if (target.test(f) && !keep.test(f)) await rm(join(dir, f), { recursive: true });
if (platform === "darwin") {
  if (process.platform === "darwin") execFileSync("codesign", ["--force", "--deep", "--sign", "-", app], { stdio: "inherit" });
  else console.log("Mac에서 열려면 서명이 필요합니다: codesign --force --deep --sign -");
}
console.log("완료:", out);
