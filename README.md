# KhaiOS

**A web operating system. Pronounced "chaos".**

**Live: https://kjt1203.github.io/khaios/**

An entire desktop OS running in one browser tab — boot sequence, window manager,
terminal, virtual filesystem — built in plain HTML, CSS and JavaScript.
Zero dependencies, zero frameworks, zero build step.

## What's inside

- **Boot sequence** — BIOS-style POST, logo, loading bar (click to skip)
- **Window manager** — drag, resize, minimize, maximize, focus stacking, taskbar
- **Terminal (ksh)** — `ls` `cd` `cat` `mkdir` `touch` `rm` `echo >` `open` `khaifetch` and more, with command history
- **Virtual filesystem** — persists in localStorage; edit a file, refresh, it's still there
- **Files** — explorer over the VFS with create/delete/navigate
- **Notepad** — opens files from the explorer, Ctrl+S to save
- **Real apps in windows** — [Meridian](https://kjt1203.github.io/meridian/), [TCG Vault](https://kjt1203.github.io/tcg-vault/) and [Pixel Pad](https://kjt1203.github.io/pixel-art-maker/) are separate hosted projects embedded as OS apps
- **Snake** — with a persistent high score
- **Settings** — wallpapers, accent colors, factory reset
- Right-click the desktop. Try `khaifetch` in the terminal.

## Run locally

Open `index.html`. That's it.

---

Built by [Khai Jian](https://github.com/KJT1203) · vibecoded with Claude Fable 5 as its final session
