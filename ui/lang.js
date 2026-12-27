// 화면 문구: 한국어 원문을 열쇠로 다른 언어 문구를 찾습니다. 빠진 문구는 영어로 나옵니다.
// 언어 추가: EN과 같은 표를 만들어 맨 아래 LANGUAGES에 한 줄 넣으면 로그인 화면, 설정, 도구 메뉴에 자동으로 나타납니다.
const s = (n, one, many = one + "s") => `${n} ${+n === 1 ? one : many}`;
const EN = {
  // 로그인
  "GitHub 아이디와 비밀번호로 로그인하면 포크한 저장소의 효과와 모션 그래픽을 찾아 보여 드립니다.": "Sign in with your GitHub account to see the effects and motion graphics inside the repositories you've forked.",
  "포크를 확인하고 있습니다.": "Checking your forks.",
  "로그인": "Sign in", "로그아웃": "Sign out", "계정 변경": "Switch account", "보기": "View", "취소하고 돌아가기": "Cancel and go back",
  "오른쪽은 GitHub의 공식 로그인 화면입니다. 비밀번호는 GitHub로 바로 전달되며 이 프로그램은 읽거나 저장하지 않습니다.": "The page on the right is GitHub's official sign-in page. Your password goes straight to GitHub. This app never reads or stores it.",
  "현재 주소:": "Current address:", "다른 방법으로 보기": "Other ways to view", "로그인 없이 공개 포크 보기": "View public forks without signing in", "GitHub 아이디": "GitHub username",
  "액세스 토큰으로 로그인": "Sign in with an access token", "포크가 매우 많거나 비공개 포크가 있을 때 사용합니다.": "Use this if you have a lot of forks or private forks.", "토큰 만들기": "Create a token", "GitHub 로그인 화면": "GitHub sign-in page",
  "로그아웃했습니다": "You're signed out", "다시 보려면 로그인해 주세요. 즐겨찾기와 메모는 그대로 남아 있습니다.": "Sign in to see your forks again. Your favorites and notes are still here.",
  "새 계정으로 로그인해 주세요. 로그인이 끝날 때까지 지금 계정(@{0})을 유지합니다.": "Sign in with the new account. You'll stay signed in as @{0} until that's done.",
  // 목록과 위쪽 줄
  "새로고침": "Refresh", "포크한 저장소": "Forked repositories", "GitHub 프로필 열기": "Open GitHub profile", "로그인 없이 보는 중": "Viewing without sign-in",
  "효과 이름 검색 (예: 불, 번개, orbit)": "Search effects (e.g. fire, orbit)", "효과 검색": "Search effects", "자동 재생": "Autoplay",
  "전체": "All", "즐겨찾기": "Favorites", "오류": "Error", "분석 중": "Scanning", "미리볼 효과가 없는 포크": "Forks with nothing to preview", "새로 추가됨": "New",
  "확인하고 있습니다": "Checking", "새 포크 {0}개": (n) => s(n, "new fork"), "목록을 갱신했습니다": "List updated", "새 포크가 없습니다": "No new forks", "새 버전 {0} 받기": "Get version {0}",
  // 본문
  "포크한 저장소를 불러오고 있습니다.": "Loading your forks.", "포크한 저장소가 없습니다. GitHub에서 저장소를 포크한 뒤 새로고침을 눌러 주세요.": "No forks yet. Fork a repository on GitHub, then select Refresh.",
  "이 저장소에서 미리볼 수 있는 효과나 그래픽을 찾지 못했습니다. 프로그램 코드나 문서 위주의 저장소일 수 있습니다.": "No effects or graphics to preview in this repository. It may be mostly code or documentation.",
  "{0}개": (n) => s(n, "item"), "모두 보기": "View all", "미리보기": "Preview", "메모": "Notes", "메모 열기": "Open notes", "GitHub에서 저장소 열기": "Open repository on GitHub", "이 저장소에는 README가 없습니다.": "This repository has no README.",
  "‘{0}’ 검색 결과 {1}개": (q, n) => `${s(n, "result")} for “${q}”`, "메모에서 찾은 포크": "Forks found in your notes", "효과를 찾고 있습니다.": "Looking for effects.",
  "즐겨찾기를 불러오고 있습니다.": "Loading your favorites.", "아직 즐겨찾기가 없습니다. 효과 그림 위의 별을 누르면 여기에 모입니다.": "No favorites yet. Select the star on any effect to keep it here.",
  "일치하는 효과가 없습니다. 다른 이름이나 영문 이름으로 검색해 보세요.": "No matching effects. Try another name.", "분류 더 보기 ({0})": "More categories ({0})", "접기": "Show less", "더 보기 ({0}개 남음)": "Show more ({0} left)", "저장소가 매우 커서 일부 파일만 확인했습니다.": "This repository is very large, so only some files were checked.",
  "즐겨찾기 해제": "Remove from favorites", "즐겨찾기에 추가": "Add to favorites", "★ 즐겨찾기 해제": "★ Remove from favorites", "☆ 즐겨찾기": "☆ Add to favorites",
  // 메모
  "왜 포크했는지, 어디에 쓸지 적어 두세요.\n\n# 제목\n- 목록\n- [ ] 할 일": "Why you forked this, where you plan to use it.\n\n# Heading\n- List item\n- [ ] To-do", "{0} 메모": "{0} notes", "완료": "Done", "편집": "Edit",
  "마크다운을 쓸 수 있습니다. 자동으로 저장됩니다.": "Supports Markdown. Saves automatically.", "쓰는 중": "Editing", "저장했습니다": "Saved", "저장하지 못했습니다": "Not saved", "메모를 저장하지 못했습니다. {0}": "Couldn't save your notes. {0}",
  // 크게 보기
  "이전": "Previous", "다음": "Next", "닫기": "Close", "코드 보기": "Show code", "코드 접기": "Hide code", "GitHub에서 열기": "Open on GitHub", "처음부터 재생": "Replay", "코드 복사": "Copy code", "복사했습니다": "Copied", "불러오는 중입니다.": "Loading.", "코드를 불러오지 못했습니다.": "Couldn't load the code.", "직접 조작하기": "Interactive",
  "이미지를 불러오지 못했습니다.": "Couldn't load the image.", "영상을 불러오지 못했습니다.": "Couldn't load the video.", "영상을 불러오지 못했습니다. 원본 사이트에서 삭제되었을 수 있습니다.": "Couldn't load the video. It may have been removed from the original site.", "이 효과를 실행하지 못했습니다.": "Couldn't run this effect.",
  // 설정, 정보
  "설정": "Settings", "정보": "About", "화면 모드": "Appearance", "시스템 설정 따르기": "Use system setting", "밝게": "Light", "어둡게": "Dark", "창을 닫았을 때": "When the window is closed", "시스템 트레이에 남겨 두기": "Keep running in the system tray", "백그라운드": "Background", "메뉴 막대에 아이콘 표시": "Show icon in the menu bar",
  "트레이 알림 받기": "Show tray notifications", "알림 받기": "Show notifications", "창이 닫혀 있는 동안 한 시간에 한 번 확인해 새 포크와 새 버전을 작은 알림으로 알려 드립니다.": "Checks once an hour while the window is closed and shows a small notification for new forks and new versions.",
  "저장 공간": "Storage", "받아 둔 미리보기 파일": "Downloaded preview files", "비우기": "Clear", "비우면 다음에 볼 때 다시 받습니다. 즐겨찾기와 메모는 지워지지 않습니다.": "Previews download again when you next open them. Your favorites and notes are kept.", "비웠습니다.": "Cleared.",
  "메모와 즐겨찾기": "Notes and favorites", "내보내기": "Export", "가져오기": "Import", "이 컴퓨터에만 저장됩니다. MD 파일 하나로 백업하거나 다른 컴퓨터로 옮길 수 있습니다.": "Stored only on this computer. Use a single MD file to back them up or move them to another computer.",
  "메모 {0}개": (n) => s(n, "note"), "목록에 없는 저장소": "Repository not in your list", "내보낼 메모가 없습니다.": "There are no notes to export.", "새로 가져올 메모가 없습니다.": "There was nothing new to import.",
  "이 컴퓨터에서 나중에 고친 메모 {0}개는 그대로 두었습니다.": (n) => `Kept ${s(n, "note")} edited more recently on this computer.`, "메모 {0}개는 지금 목록에 없는 저장소의 것이라 보이지 않습니다.": (n) => `${s(n, "note")} can't be shown because the repository isn't in your list.`,
  "메모 {0}개와 즐겨찾기 {1}개를 내보냈습니다.": (a, b) => `Exported ${s(a, "note")} and ${s(b, "favorite")}.`, "메모 {0}개와 즐겨찾기 {1}개를 가져왔습니다.": (a, b) => `Imported ${s(a, "note")} and ${s(b, "favorite")}.`,
  "GitHub 사용자": "A personal project by", "의 개인 프로젝트입니다. 무료로 제공하며 별도의 보증은 없습니다. GitHub, Inc.와는 관련이 없습니다.": ". Free to use, with no warranty. Not affiliated with GitHub, Inc.",
  "새 버전 확인": "Check for updates", "오류 제보": "Report a problem", "라이선스": "Licenses", "확인하고 있습니다.": "Checking.", "새 버전 {0}이 있습니다. 왼쪽 아래에서 받을 수 있습니다.": "Version {0} is available. Get it at the bottom left.", "최신 버전입니다.": "You're up to date.", "배포된 버전을 확인하지 못했습니다.": "Couldn't check for a newer version.",
  // 메뉴, 트레이, 알림
  "My Fork 종료": "Quit My Fork", "종료": "Exit", "My Fork 정보": "About My Fork", "가리기": "Hide", "실행 취소": "Undo", "다시 실행": "Redo", "잘라내기": "Cut", "복사": "Copy", "붙여넣기": "Paste", "모두 선택": "Select all",
  "포크 새로고침": "Refresh forks", "포크 정렬": "Sort forks", "포크한 날짜순 (최신 먼저)": "By fork date (newest first)", "이름순": "By name", "확대": "Zoom in", "축소": "Zoom out", "원래 크기": "Actual size", "전체 화면": "Full screen", "창": "Window", "최소화": "Minimize", "도구": "Tools",
  "열기": "Open", "새 포크 확인": "Check for new forks", "마크다운 문서": "Markdown document", "My Fork 메모": "My Fork notes", "MD 파일로 내보내기...": "Export to an MD file...", "MD 파일에서 가져오기...": "Import from an MD file...",
  "창을 닫아도 시스템 트레이에 남겨 둘까요?": "Keep My Fork running in the system tray?", "트레이에 남겨 두면 새 포크와 새 버전을 알려 드립니다.\n이 선택은 나중에 도구 > 설정에서 바꿀 수 있습니다.": "In the tray, it tells you about new forks and new versions.\nYou can change this later in Tools > Settings.", "트레이에 남기기": "Keep in tray", "완전히 종료": "Exit completely", "취소": "Cancel",
  "새 포크 {0}개를 찾았습니다": (n) => `Found ${s(n, "new fork")}`, "새 버전 {0}이 나왔습니다": "Version {0} is available", "누르면 다운로드 페이지가 열립니다.": "Select to open the download page.", "새 포크가 없습니다.": "No new forks.", "로그인한 뒤 확인할 수 있습니다.": "Sign in first to check for new forks.", "My Fork를 시작하지 못했습니다": "My Fork couldn't start",
  // 오류
  "프로그램에 문제가 생겼습니다. 앱을 종료한 뒤 다시 열어 주세요.": "Something went wrong. Close the app and open it again.", "토큰을 입력해 주세요.": "Enter a token.", "GitHub 사용자 이름을 확인해 주세요.": "Check the GitHub username.", "로그인이 필요합니다.": "Sign in first.", "저장소를 찾지 못했습니다.": "Couldn't find the repository.", "메모가 너무 깁니다. 10만 자까지 적을 수 있습니다.": "This note is too long. The limit is 100,000 characters.", "My Fork에서 내보낸 파일이 아닙니다.": "This file wasn't exported from My Fork.", "포크 목록을 새로고침해 주세요.": "Refresh your list of forks.",
  "GitHub 로그인 화면을 열지 못했습니다. 인터넷 연결을 확인해 주세요.": "Couldn't open the GitHub sign-in page. Check your internet connection.", "처리 중 문제가 생겼습니다. 다시 시도해 주세요.": "Something went wrong. Try again.", "GitHub에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.": "Couldn't reach GitHub. Check your internet connection.", "로그인이 만료되었거나 토큰이 올바르지 않습니다. 다시 로그인해 주세요.": "Your sign-in expired or the token isn't valid. Sign in again.",
  "GitHub의 시간당 조회 한도를 모두 썼습니다. {0} 이후에 새로고침해 주세요.": "You've reached GitHub's hourly request limit. Refresh after {0}.", "액세스 토큰으로 로그인하면 한도가 크게 늘어납니다.": "Signing in with an access token raises the limit.", "GitHub에서 찾을 수 없습니다. 이름을 확인해 주세요.": "Not found on GitHub. Check the name.", "비어 있는 저장소입니다.": "This repository is empty.", "GitHub가 요청을 거절했습니다 ({0}).": "GitHub declined the request ({0}).", "파일을 받지 못했습니다: {0}": "Couldn't download the file: {0}",
  // 효과 재생기
  "스타일 파일을 불러오지 못했습니다.": "Couldn't load the style file.", "다른 파일과 함께 써야 하는 셰이더라 단독으로 재생할 수 없습니다.": "This shader depends on other files, so it can't play on its own.", "이 컴퓨터에서 3D 그래픽을 사용할 수 없습니다.": "3D graphics aren't available on this computer.", "전용 입력값이 필요한 셰이더라 단독으로 재생할 수 없습니다.": "This shader needs its own inputs, so it can't play on its own.", "Lottie 애니메이션 파일이 아닙니다.": "This isn't a Lottie animation file.", "미리보기를 불러오지 못했습니다.": "Couldn't load the preview.",
  "README를 불러오고 있습니다.": "Loading the README.", "README를 불러오지 못했습니다.": "Couldn't load the README.",
  // 효과 표시와 분류
  "실시간": "Live", "조작 가능": "Interactive", "3D 카메라 원본": "3D camera source", "AI 영상 결과": "AI video result", "데모": "Demo", "기타": "Other", "CSS 애니메이션": "CSS animations", "셰이더": "Shaders", "HTML 데모": "HTML demos", "영상·움직이는 이미지": "Videos & animated images", "이미지": "Images",
  "공격 동작": "Attack moves", "불": "Fire", "폭발": "Explosions", "물": "Water", "얼음": "Ice", "번개": "Lightning", "SF": "Sci-fi", "근접 공격": "Melee", "타격": "Impacts", "발사체": "Projectiles", "등장·소멸": "Spawn & vanish", "비전 마법": "Arcane", "신성": "Holy", "어둠": "Shadow", "상태 이상": "Status effects", "자연": "Nature", "날씨": "Weather", "아이템 획득": "Pickups", "화면 전환": "Transitions", "생물": "Critters",
  "오프닝": "Openings", "타이포그래피": "Typography", "UI 등장": "UI entrances", "카메라": "Camera", "데이터": "Data", "인터랙션": "Interaction", "리듬·몽타주": "Rhythm & montage", "빛·강조 효과": "Light & emphasis", "마무리": "Outros",
  "인물 카메라 무빙": "Character camera moves", "사물 카메라 무빙": "Object camera moves", "액션": "Action", "원테이크": "One take", "장면": "Scenes", "유명 샷": "Famous shots", "제품 샷": "Product shots", "쇼케이스": "Showcase", "앵글·샷 크기": "Angles & shot sizes", "스토리": "Story", "신호 시각화": "Signal display",
  "3D·미니어처": "3D & miniature", "카툰": "Cartoons", "데이터·지도": "Data & maps", "편집·다큐멘터리": "Editing & documentary", "필름·테이프": "Film & tape", "게임": "Games", "그래픽·타이포": "Graphic & type", "계측·기록": "Instruments & evidence", "빛·선": "Light & lines", "선화 도해": "Line diagrams", "회화·일러스트": "Painting & illustration", "인쇄·판화": "Print & printmaking", "스크린·인터페이스": "Screens & interfaces", "스케치·보드": "Sketch & board", "전통 공예": "Traditional crafts",
  "애니메이션 기본": "Animation basics", "궤적·테두리": "Traces & boundaries", "순차 재생": "Sequencing", "그리기·쓰기": "Drawing & writing", "페이드": "Fades", "커지며 등장": "Growing in", "강조 표시": "Highlighting", "경로 이동": "Motion paths", "숫자 변화": "Changing numbers", "회전": "Rotation", "특수 효과": "Special effects", "속도 조절": "Speed control", "변형": "Transforms", "짝맞춤 변형": "Matching transforms", "실시간 갱신": "Updaters", "종합 예제": "Full examples", "원·호": "Circles & arcs", "선·화살표": "Lines & arrows", "다각형": "Polygons", "네트워크 그래프": "Network graphs", "로고": "Logos", "객체 조작": "Object handling", "중괄호": "Braces", "표": "Tables", "텍스트": "Text", "점 구름": "Point clouds", "벡터 도형": "Vector shapes", "값 추적": "Value tracking", "벡터장": "Vector fields", "카메라 이동": "Camera movement", "선형 변환": "Linear transforms", "확대 화면": "Zoomed views", "가속 곡선": "Easing curves", "선 스타일": "Line styles", "도형 연산": "Shape operations", "라벨 도형": "Labeled shapes", "테두리·배경": "Borders & backgrounds", "화살촉": "Arrow tips", "좌표계": "Coordinate systems", "함수 그래프": "Function graphs", "수직선": "Number lines", "막대·확률 차트": "Bar & probability charts", "행렬": "Matrices", "코드": "Code", "수식": "Formulas", "3D 다면체": "3D polyhedra", "3D 도형": "3D shapes", "색상": "Colors", "디버그": "Debugging", "3D 물리 데모": "3D physics demos",
};
// name: 그 언어로 적은 이름, readme: 저장소에서 먼저 찾을 README 파일 이름 (README.ko.md 등)
export const LANGUAGES = {
  ko: { name: "한국어", readme: "ko|kr|ko[_-]kr|korean" },
  en: { name: "English", readme: "en|en[_-]us|english", words: EN },
};
export const LANGS = Object.keys(LANGUAGES);
export const systemLang = (tag) => LANGS.find((l) => tag.toLowerCase().split("-")[0] === l) ?? "en";
export let lang = "ko";
export const setLang = (l) => { lang = LANGS.includes(l) ? l : "en"; };
const fill = (m, a) => (typeof m === "function" ? m(...a) : a.length ? m.replace(/\{(\d)\}/g, (_, i) => a[i]) : m);
export const tr = (l, key, ...a) => fill(l === "ko" ? key : LANGUAGES[l]?.words?.[key] ?? EN[key] ?? key, a);
export const t = (key, ...a) => tr(lang, key, ...a);
