# My Fork

English | [한국어](README.ko.md)

My Fork is a desktop app that finds the effects and motion graphics inside the GitHub repositories you've forked, and plays them on one screen with their names.

![Effects from a forked repository](docs/screenshot.png)

## Features

- Sign in to GitHub and your public forks are found and organized by repository.
- CSS animations, shaders (GLSL), Lottie files, HTML demos, GIFs, videos and gallery images are detected and played.
- Browse by category or search by name.
- Select an effect to see it larger, along with its code. Star it to keep it in your favorites.
- Each repository has Preview, README and Notes tabs. If there's nothing to preview, the README opens first.
- Keep one Markdown note per fork. Search looks through your notes too.
- Refresh to pick up forks you've just added. They're marked "new" until you open them.
- Sort your forks by date or name from **View > Sort forks**.
- Keep the app in the system tray and get small notifications about new forks and new versions. Turn them on or off in **Tools > Settings**.
- Available in English and Korean. The app follows your computer's language at first. Change it on the sign-in screen or in **Tools > Settings**.

## Install

Download the file for your computer from [Releases](../../releases).

| System | File | Requires |
|---|---|---|
| Windows | `MyFork-version-Windows.zip` | 64-bit Windows 10 or later |
| Mac | `MyFork-version-Mac.zip` | Apple silicon (M1 or later), macOS 13 or later |

The app isn't signed with a developer certificate, so you'll see a security warning the first time you open it.

- **Windows:** Unzip the file and run the installer. Select **More info**, then **Run anyway**.
- **Mac:** Move the app to your Applications folder and open it. If it's blocked, go to **System Settings > Privacy & Security** and select **Open Anyway**.

## Your sign-in and data

GitHub's official sign-in page opens inside the app, and your password goes straight to GitHub. The app never reads or stores your password. It saves only your account name, account number and profile picture address on your computer, and removes them when you sign out. Your notes, favorites and the list of forks you've seen stay on your computer for the next time you sign in. Notes aren't encrypted, so don't put passwords or tokens in them.

Notes and favorites don't sync between computers. To move them, use **Tools > Notes** to export all your notes to a single MD file, then import it on the other computer. Your favorites go with them. You can open the file in any text or Markdown editor, but keep the lines that start with `<!-- my-fork`, because the import needs them.

If you sign in with an access token, it's locked with your operating system's encryption before it's saved.

## Known limits

- Signing in with your account shows public forks only. To see private forks, use an access token.
- GitHub allows 60 requests an hour per internet address. An access token raises the limit.
- Components that need a build step, and Python effects, appear only if the repository includes videos or images of them.
- For manim and react-three-rapier, the app shows previews made in December 2026.
- Forked code runs in isolation. HTML demos that load data from other sites may not display fully.
- The app tells you about new versions but doesn't install them. Download them from Releases.
- External images in a README load directly from the sites that host them.

## Run and build from source

You need Node.js 22.12 or later.

```bash
npm install
npm start            # run the app
npm run build:win    # build the Windows app into dist
npm run build:mac    # build the Mac app into dist
```

To make the Windows installer, run `build:win`, then use [NSIS](https://nsis.sourceforge.io).

```bash
makensis -INPUTCHARSET UTF8 build/installer.nsi
```

| Path | Contents |
|---|---|
| `main.mjs` | App window and GitHub sign-in page |
| `server.mjs` | Internal server and file storage |
| `lib/scan.mjs` | Rules for finding effects in a repository |
| `ui` | Interface |
| `ui/lang.js` | Interface text for each language |
| `sandbox` | Players that run forked code in isolation |
| `packs` | Previews made in advance |

Code comments are in Korean.

## Add a language

In `ui/lang.js`, make a table like `EN` with your translations, then add one line to `LANGUAGES` at the bottom of the file. The new language appears on the sign-in screen, in Settings and in the Tools menu. Any text you haven't translated is shown in English. Text for the Windows installer is in `build/installer.nsi`.

## Author and license

This is a personal project by [@SIK0121](https://github.com/SIK0121). It's free to use and comes with no support or warranty. Send questions and bug reports through [Issues](../../issues).

The source code is released under the [MIT License](LICENSE). Third-party material is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

This is an unofficial app and isn't affiliated with GitHub, Inc.
