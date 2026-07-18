/* ================= KhaiOS — a web operating system ================= */
/* by Khai Jian (KJT1203) · vibecoded with Claude Fable 5 */

const $ = s => document.querySelector(s);
const BOOT_TIME = Date.now();

/* ================= settings ================= */
const SETTINGS_KEY = 'khaios-settings';
let settings = { wallpaper: 'wp-aurora', accent: '#4fd1a5' };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}); } catch {}
function applySettings() {
  document.body.className = settings.wallpaper;
  document.documentElement.style.setProperty('--accent', settings.accent);
}
function saveSettings() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); applySettings(); }
applySettings();

/* ================= virtual filesystem ================= */
/* ponytail: JSON tree in localStorage — IndexedDB when files outgrow ~5MB */
const FS_KEY = 'khaios-fs';
function seedFS() {
  return { type: 'dir', children: {
    'Documents': { type: 'dir', children: {
      'welcome.txt': { type: 'file', content:
`Welcome to KhaiOS 1.0 "Genesis"
================================

This whole operating system runs in your browser tab.
Everything you see — windows, terminal, this file — is
plain HTML, CSS and JavaScript. No frameworks.

Things to try:
  • Open the Terminal and type  help  (then try  khaifetch )
  • Edit this file in Notepad and hit Save — it persists
  • Right-click the desktop
  • Open Meridian, TCG Vault or Pixel Pad — those are real,
    separate projects running inside windows

Built by Khai Jian · github.com/KJT1203
` },
      'about-khaios.txt': { type: 'file', content:
`KhaiOS — pronounced "chaos"
---------------------------
A web desktop built as a portfolio capstone.

Stack:      vanilla HTML / CSS / JS, zero dependencies
Storage:    localStorage (your files survive refresh)
Windows:    custom window manager — drag, resize, minimize
Apps:       terminal, file explorer, notepad, settings,
            snake, plus real hosted projects in iframes
` } } },
    'Projects': { type: 'dir', children: {
      'readme.txt': { type: 'file', content:
`These are real projects — open them from the desktop:

  Meridian    time & money tracker      (live)
  TCG Vault   Pokémon / Weiss browser   (live)
  Pixel Pad   pixel art maker           (live)
  JARVIS      local voice assistant     (github.com/KJT1203/jarvis)
  Snooker     full-rules snooker w/ CPU (local)
  Brawl Club  SF-style fighter w/ CPU   (local)
` } } }
  } };
}
let FS;
try { FS = JSON.parse(localStorage.getItem(FS_KEY)); } catch {}
if (!FS || FS.type !== 'dir') FS = seedFS();
function saveFS() { localStorage.setItem(FS_KEY, JSON.stringify(FS)); }
saveFS();

// path helpers — paths are arrays of segments; [] is root
function resolvePath(cwd, str) {
  const parts = str.startsWith('/') ? [] : [...cwd];
  for (const seg of str.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts;
}
function getNode(path) {
  let n = FS;
  for (const seg of path) {
    if (n.type !== 'dir' || !n.children[seg]) return null;
    n = n.children[seg];
  }
  return n;
}
function getParent(path) { return path.length ? getNode(path.slice(0, -1)) : null; }
function pathStr(path) { return '/' + path.join('/'); }

/* ================= window manager ================= */
let zTop = 10;
const windows = {}; // id -> {el, taskBtn, minimized, onClose}

function focusWin(id) {
  const w = windows[id];
  if (!w) return;
  if (w.minimized) { w.minimized = false; w.el.style.display = 'flex'; }
  w.el.style.zIndex = ++zTop;
  for (const k in windows) {
    windows[k].el.classList.toggle('focus', k === id);
    windows[k].taskBtn.classList.toggle('active', k === id);
    windows[k].taskBtn.classList.toggle('minned', windows[k].minimized);
  }
}
function closeWin(id) {
  const w = windows[id];
  if (!w) return;
  if (w.onClose) w.onClose();
  w.el.remove(); w.taskBtn.remove();
  delete windows[id];
}
let spawnCount = 0;
function createWindow({ id, title, icon, w = 560, h = 400, nopad = false }) {
  if (windows[id]) { focusWin(id); return null; }
  const el = document.createElement('div');
  el.className = 'win';
  const vw = innerWidth, vh = innerHeight;
  w = Math.min(w, vw - 20); h = Math.min(h, vh - 90);
  const off = (spawnCount++ % 6) * 28;
  el.style.cssText = `width:${w}px;height:${h}px;left:${Math.max(10, (vw - w) / 2 + off - 70)}px;top:${Math.max(10, (vh - h) / 2 + off - 80)}px;`;
  el.innerHTML = `
    <div class="tbar">
      <div class="dots">
        <button class="dot close" title="Close"></button>
        <button class="dot min" title="Minimize"></button>
        <button class="dot max" title="Maximize"></button>
      </div>
      <div class="ttitle">${icon} ${title}</div>
    </div>
    <div class="wbody${nopad ? ' nopad' : ''}"></div>
    <div class="rsz"></div>`;
  $('#winlayer').appendChild(el);

  // taskbar button
  const tb = document.createElement('button');
  tb.className = 'taskbtn';
  tb.innerHTML = `<span class="ti">${icon}</span>${title}`;
  tb.onclick = () => {
    const win = windows[id];
    if (win.minimized || !win.el.classList.contains('focus')) focusWin(id);
    else { win.minimized = true; win.el.style.display = 'none'; tb.classList.add('minned'); tb.classList.remove('active'); }
  };
  $('#tasks').appendChild(tb);

  windows[id] = { el, taskBtn: tb, minimized: false, onClose: null };

  el.addEventListener('pointerdown', () => focusWin(id));
  el.querySelector('.dot.close').onclick = e => { e.stopPropagation(); closeWin(id); };
  el.querySelector('.dot.min').onclick = e => { e.stopPropagation(); tb.onclick(); };
  el.querySelector('.dot.max').onclick = e => {
    e.stopPropagation();
    const win = windows[id];
    if (el.classList.toggle('maxed')) {
      win.rect = { l: el.style.left, t: el.style.top, w: el.style.width, h: el.style.height };
      el.style.cssText += 'left:0;top:0;width:100vw;height:calc(100vh - 74px);';
    } else {
      el.style.left = win.rect.l; el.style.top = win.rect.t; el.style.width = win.rect.w; el.style.height = win.rect.h;
    }
  };

  // drag
  const tbar = el.querySelector('.tbar');
  tbar.addEventListener('pointerdown', e => {
    if (e.target.classList.contains('dot') || el.classList.contains('maxed')) return;
    const sx = e.clientX - el.offsetLeft, sy = e.clientY - el.offsetTop;
    const move = ev => {
      el.style.left = Math.min(innerWidth - 60, Math.max(-w + 80, ev.clientX - sx)) + 'px';
      el.style.top = Math.min(innerHeight - 60, Math.max(0, ev.clientY - sy)) + 'px';
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
  // resize
  el.querySelector('.rsz').addEventListener('pointerdown', e => {
    e.stopPropagation();
    const sw = el.offsetWidth - e.clientX, sh = el.offsetHeight - e.clientY;
    const move = ev => {
      el.style.width = Math.max(280, sw + ev.clientX) + 'px';
      el.style.height = Math.max(160, sh + ev.clientY) + 'px';
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });

  focusWin(id);
  return el.querySelector('.wbody');
}

/* ================= app registry ================= */
const APPS = [
  { id: 'about',    name: 'About Khai', icon: '👤', open: openAbout },
  { id: 'terminal', name: 'Terminal',   icon: '🖥️', open: openTerminal },
  { id: 'files',    name: 'Files',      icon: '📁', open: openFiles },
  { id: 'notepad',  name: 'Notepad',    icon: '📝', open: () => openNotepad(null) },
  { id: 'meridian', name: 'Meridian',   icon: '⏳', url: 'https://kjt1203.github.io/meridian/' },
  { id: 'tcg',      name: 'TCG Vault',  icon: '🃏', url: 'https://kjt1203.github.io/tcg-vault/' },
  { id: 'pixel',    name: 'Pixel Pad',  icon: '🎨', url: 'https://kjt1203.github.io/pixel-art-maker/' },
  { id: 'snake',    name: 'Snake',      icon: '🐍', open: openSnake },
  { id: 'settings', name: 'Settings',   icon: '⚙️', open: openSettings },
];
function launchApp(app) {
  if (app.url) {
    const body = createWindow({ id: app.id, title: app.name, icon: app.icon, w: 1060, h: 660, nopad: true });
    if (body) {
      const f = document.createElement('iframe');
      f.src = app.url;
      f.allow = 'clipboard-write';
      body.appendChild(f);
    }
  } else app.open();
}
function launchById(id) {
  const app = APPS.find(a => a.id === id);
  if (app) launchApp(app);
  return !!app;
}

/* ================= apps ================= */

/* ---- terminal ---- */
function openTerminal() {
  const body = createWindow({ id: 'terminal', title: 'Terminal — ksh', icon: '🖥️', w: 680, h: 440 });
  if (!body) return;
  body.innerHTML = `<div class="term"><div class="out"></div><div class="ln"><span class="prompt"></span><input spellcheck="false" autocomplete="off"></div></div>`;
  const term = body.querySelector('.term'), out = term.querySelector('.out'),
        input = term.querySelector('input'), promptEl = term.querySelector('.prompt');
  let cwd = [], history = [], hIdx = 0;

  const setPrompt = () => promptEl.textContent = `khai@khaios:${cwd.length ? '~/' + cwd.join('/') : '~'}$`;
  const print = (text, cls) => {
    const d = document.createElement('div');
    if (cls) d.className = cls;
    d.textContent = text;
    out.appendChild(d);
  };
  const printHTML = html => { const d = document.createElement('div'); d.innerHTML = html; out.appendChild(d); };

  const CMDS = {
    help: () => print(
`KhaiOS shell (ksh) — commands:
  ls              list directory          cat <file>     print file
  cd <dir>        change directory        mkdir <dir>    make directory
  touch <file>    create empty file       rm <name>      delete file/dir
  echo <t> > <f>  write text to file      pwd            print path
  open <app>      launch an app           apps           list app ids
  khaifetch       system info             clear          clear screen
  wallpaper       cycle wallpaper         date           current date
  whoami          who are you             reboot         replay boot
  exit            close terminal`),
    ls: () => {
      const n = getNode(cwd);
      const names = Object.keys(n.children);
      if (!names.length) return print('(empty)');
      const html = names.map(k => n.children[k].type === 'dir'
        ? `<span class="dir">${esc(k)}/</span>` : esc(k)).join('   ');
      printHTML(html);
    },
    cd: a => {
      if (!a) { cwd = []; return; }
      const p = resolvePath(cwd, a), n = getNode(p);
      if (!n) return print(`cd: no such directory: ${a}`, 'err');
      if (n.type !== 'dir') return print(`cd: not a directory: ${a}`, 'err');
      cwd = p;
    },
    cat: a => {
      if (!a) return print('cat: missing file name', 'err');
      const n = getNode(resolvePath(cwd, a));
      if (!n) return print(`cat: no such file: ${a}`, 'err');
      if (n.type !== 'file') return print(`cat: ${a} is a directory`, 'err');
      print(n.content);
    },
    mkdir: a => {
      if (!a) return print('mkdir: missing name', 'err');
      const p = resolvePath(cwd, a), parent = p.length ? getNode(p.slice(0, -1)) : null;
      if (!parent || parent.type !== 'dir') return print('mkdir: invalid path', 'err');
      const name = p[p.length - 1];
      if (parent.children[name]) return print(`mkdir: already exists: ${name}`, 'err');
      parent.children[name] = { type: 'dir', children: {} }; saveFS();
    },
    touch: a => {
      if (!a) return print('touch: missing name', 'err');
      const p = resolvePath(cwd, a), parent = p.length ? getNode(p.slice(0, -1)) : null;
      if (!parent || parent.type !== 'dir') return print('touch: invalid path', 'err');
      const name = p[p.length - 1];
      if (!parent.children[name]) { parent.children[name] = { type: 'file', content: '' }; saveFS(); }
    },
    rm: a => {
      if (!a) return print('rm: missing name', 'err');
      const p = resolvePath(cwd, a);
      if (!p.length) return print('rm: cannot remove root', 'err');
      const parent = getNode(p.slice(0, -1)), name = p[p.length - 1];
      if (!parent || !parent.children[name]) return print(`rm: no such file: ${a}`, 'err');
      delete parent.children[name]; saveFS();
    },
    pwd: () => print(pathStr(cwd)),
    echo: (a, raw) => {
      const gt = raw.indexOf('>');
      if (gt === -1) return print(a);
      const text = raw.slice(4, gt).trim(), target = raw.slice(gt + 1).trim();
      if (!target) return print('echo: missing target file', 'err');
      const p = resolvePath(cwd, target), parent = p.length ? getNode(p.slice(0, -1)) : null;
      if (!parent || parent.type !== 'dir') return print('echo: invalid path', 'err');
      parent.children[p[p.length - 1]] = { type: 'file', content: text }; saveFS();
    },
    open: a => {
      if (!a) return print('open: missing app id (try: apps)', 'err');
      if (!launchById(a)) print(`open: no app called '${a}'`, 'err');
    },
    apps: () => print(APPS.map(a => a.id).join('  ')),
    clear: () => out.innerHTML = '',
    date: () => print(new Date().toString()),
    whoami: () => print('khai — and this is your operating system.'),
    wallpaper: () => {
      const wps = ['wp-aurora', 'wp-sunset', 'wp-ocean', 'wp-mono'];
      settings.wallpaper = wps[(wps.indexOf(settings.wallpaper) + 1) % wps.length];
      saveSettings(); print('wallpaper → ' + settings.wallpaper.slice(3));
    },
    khaifetch: () => {
      const up = Math.floor((Date.now() - BOOT_TIME) / 1000);
      printHTML(`<span class="art">${esc(String.raw`
  _  ___          _  ___  ____
 | |/ / |__   __ (_)/ _ \/ ___|
 | ' /| '_ \ / _\` | | | \___ \
 | . \| | | | (_| | |_| |___) |
 |_|\_\_| |_|\__,_|\___/|____/`)}</span>

<b>khai</b>@<b>khaios</b>
─────────────
<b>OS</b>        KhaiOS 1.0 "Genesis"
<b>Kernel</b>    fable-5
<b>Shell</b>     ksh 1.0
<b>Uptime</b>    ${Math.floor(up / 60)}m ${up % 60}s
<b>Apps</b>      ${APPS.length} installed
<b>Display</b>   ${innerWidth}×${innerHeight}
<b>Theme</b>     ${settings.wallpaper.slice(3)} / ${settings.accent}
<b>Memory</b>    ${(JSON.stringify(FS).length / 1024).toFixed(1)} KB on disk`);
    },
    neofetch: () => CMDS.khaifetch(),
    reboot: () => location.reload(),
    exit: () => closeWin('terminal'),
  };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const run = raw => {
    const echoLn = document.createElement('div');
    echoLn.innerHTML = `<span class="prompt">${esc(promptEl.textContent)}</span> ${esc(raw)}`;
    out.appendChild(echoLn);
    const trimmed = raw.trim();
    if (trimmed) {
      history.push(trimmed); hIdx = history.length;
      const [cmd, ...rest] = trimmed.split(/\s+/);
      const fn = CMDS[cmd.toLowerCase()];
      if (fn) fn(rest.join(' '), trimmed);
      else print(`ksh: command not found: ${cmd} (try 'help')`, 'err');
    }
    setPrompt();
    term.scrollTop = term.scrollHeight;
  };

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { run(input.value); input.value = ''; }
    else if (e.key === 'ArrowUp') { if (hIdx > 0) input.value = history[--hIdx]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { input.value = hIdx < history.length - 1 ? history[++hIdx] : (hIdx = history.length, ''); e.preventDefault(); }
  });
  term.addEventListener('click', () => input.focus());

  setPrompt();
  print('KhaiOS 1.0 "Genesis" — type help to get started.\n');
  input.focus();
}

/* ---- files ---- */
function openFiles() {
  const body = createWindow({ id: 'files', title: 'Files', icon: '📁', w: 620, h: 420 });
  if (!body) return;
  body.innerHTML = `<div class="filesapp">
    <div class="ftoolbar">
      <button data-act="up">← Up</button>
      <div class="fpath"></div>
      <button data-act="nfile">+ File</button>
      <button data-act="nfolder">+ Folder</button>
      <button data-act="del">Delete</button>
    </div>
    <div class="fgrid"></div>
  </div>`;
  const grid = body.querySelector('.fgrid'), pathEl = body.querySelector('.fpath');
  let cwd = [], selected = null;

  const render = () => {
    pathEl.textContent = pathStr(cwd);
    grid.innerHTML = '';
    selected = null;
    const n = getNode(cwd) || (cwd = [], getNode([]));
    const names = Object.keys(n.children).sort((a, b) =>
      (n.children[b].type === 'dir') - (n.children[a].type === 'dir') || a.localeCompare(b));
    if (!names.length) grid.innerHTML = '<div class="fempty">This folder is empty</div>';
    for (const name of names) {
      const child = n.children[name];
      const item = document.createElement('div');
      item.className = 'fitem';
      item.innerHTML = `<div class="fic">${child.type === 'dir' ? '📁' : '📄'}</div><div class="fnm"></div>`;
      item.querySelector('.fnm').textContent = name;
      item.onclick = () => { grid.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); item.classList.add('sel'); selected = name; };
      item.ondblclick = () => {
        if (child.type === 'dir') { cwd = [...cwd, name]; render(); }
        else openNotepad([...cwd, name]);
      };
      grid.appendChild(item);
    }
  };
  body.querySelector('.ftoolbar').onclick = e => {
    const act = e.target.dataset.act;
    if (!act) return;
    const n = getNode(cwd);
    if (act === 'up') { cwd.pop(); render(); }
    if (act === 'nfolder') {
      const name = prompt('Folder name:');
      if (name && !n.children[name]) { n.children[name] = { type: 'dir', children: {} }; saveFS(); render(); }
    }
    if (act === 'nfile') {
      const name = prompt('File name:', 'new.txt');
      if (name && !n.children[name]) { n.children[name] = { type: 'file', content: '' }; saveFS(); render(); }
    }
    if (act === 'del' && selected) {
      if (confirm(`Delete "${selected}"?`)) { delete n.children[selected]; saveFS(); render(); }
    }
  };
  render();
}

/* ---- notepad ---- */
function openNotepad(path) {
  const existing = windows['notepad'];
  if (existing) closeWin('notepad'); // reuse the slot with the new file
  const body = createWindow({ id: 'notepad', title: 'Notepad', icon: '📝', w: 580, h: 430 });
  if (!body) return;
  body.innerHTML = `<div class="notepad">
    <textarea spellcheck="false" placeholder="Type something…"></textarea>
    <div class="npbar"><button data-act="save">Save</button><button data-act="saveas">Save As</button><span class="npstatus"></span></div>
  </div>`;
  const ta = body.querySelector('textarea'), status = body.querySelector('.npstatus');
  let current = path || null;

  const setStatus = t => status.textContent = t;
  const load = () => {
    if (!current) return setStatus('unsaved draft');
    const n = getNode(current);
    if (n && n.type === 'file') { ta.value = n.content; setStatus(pathStr(current)); }
    else { current = null; setStatus('unsaved draft'); }
  };
  const saveTo = p => {
    const parent = p.length ? getNode(p.slice(0, -1)) : null;
    if (!parent || parent.type !== 'dir') return setStatus('invalid path!');
    parent.children[p[p.length - 1]] = { type: 'file', content: ta.value };
    saveFS(); current = p; setStatus('saved → ' + pathStr(p));
  };
  body.querySelector('.npbar').onclick = e => {
    const act = e.target.dataset.act;
    if (act === 'save') {
      if (current) saveTo(current);
      else e.target.parentElement.querySelector('[data-act=saveas]').click();
    }
    if (act === 'saveas') {
      const str = prompt('Save as (full path):', '/Documents/untitled.txt');
      if (str) saveTo(resolvePath([], str));
    }
  };
  ta.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); body.querySelector('[data-act=save]').click(); }
  });
  load();
  ta.focus();
}

/* ---- about / portfolio ---- */
function openAbout() {
  const body = createWindow({ id: 'about', title: 'About Khai', icon: '👤', w: 720, h: 560 });
  if (!body) return;
  body.innerHTML = `<div class="about">
    <div class="hero">
      <div class="avatar">K</div>
      <div>
        <h1>Khai Jian</h1>
        <div class="role">Final-year Diploma in IT student · builds things for the web in plain HTML, CSS &amp; JS</div>
      </div>
    </div>
    <h2>Projects</h2>
    <div class="projgrid">
      <a class="projcard" href="https://kjt1203.github.io/meridian/" target="_blank" rel="noopener">
        <div class="pt">⏳ Meridian <span class="live">LIVE</span></div>
        <div class="pd">Time, measured beautifully — countdowns, progress bars, budgets &amp; accounts in one calm dashboard.</div>
      </a>
      <a class="projcard" href="https://kjt1203.github.io/tcg-vault/" target="_blank" rel="noopener">
        <div class="pt">🃏 TCG Vault <span class="live">LIVE</span></div>
        <div class="pd">Apple-style browser for Pokémon &amp; Weiss Schwarz cards — live search, filters, collection.</div>
      </a>
      <a class="projcard" href="https://kjt1203.github.io/pixel-art-maker/" target="_blank" rel="noopener">
        <div class="pt">🎨 Pixel Pad <span class="live">LIVE</span></div>
        <div class="pd">A tiny, fast pixel art maker — draw, fill, erase, export to PNG. Runs entirely in the browser.</div>
      </a>
      <a class="projcard" href="https://github.com/KJT1203/jarvis" target="_blank" rel="noopener">
        <div class="pt">🎙️ JARVIS</div>
        <div class="pd">Local voice assistant with an Ollama llama3.1 brain — speech in, speech out, fully offline.</div>
      </a>
      <a class="projcard" href="https://github.com/KJT1203/meridian-ui" target="_blank" rel="noopener">
        <div class="pt">🧩 Meridian UI</div>
        <div class="pd">The Meridian look extracted into a React component library — porcelain &amp; jade design system.</div>
      </a>
      <a class="projcard" href="https://github.com/KJT1203/khaios" target="_blank" rel="noopener">
        <div class="pt">💠 KhaiOS</div>
        <div class="pd">This operating system. Window manager, terminal, virtual filesystem — zero dependencies.</div>
      </a>
    </div>
    <h2>Also built</h2>
    <div class="projgrid">
      <div class="projcard"><div class="pt">🎱 Snooker</div><div class="pd">Full-rules snooker with a CPU opponent on canvas.</div></div>
      <div class="projcard"><div class="pt">🥊 Brawl Club</div><div class="pd">Street-Fighter-style brawler with CPU AI, plain JS.</div></div>
      <div class="projcard"><div class="pt">📊 PC Stats</div><div class="pd">Live CPU/GPU/RAM desktop dashboard via a Node bridge.</div></div>
    </div>
    <div class="aboutfoot">
      <a class="abtn primary" href="https://github.com/KJT1203" target="_blank" rel="noopener">GitHub — @KJT1203</a>
    </div>
  </div>`;
}

/* ---- settings ---- */
function openSettings() {
  const body = createWindow({ id: 'settings', title: 'Settings', icon: '⚙️', w: 480, h: 460 });
  if (!body) return;
  body.innerHTML = `<div class="settings">
    <h2>Wallpaper</h2>
    <div class="wprow">
      ${['wp-aurora', 'wp-sunset', 'wp-ocean', 'wp-mono'].map(w =>
        `<div class="wpthumb${settings.wallpaper === w ? ' sel' : ''}" data-wp="${w}" title="${w.slice(3)}"></div>`).join('')}
    </div>
    <h2>Accent</h2>
    <div class="accrow">
      ${['#4fd1a5', '#7c6cff', '#ff7eb6', '#ffb454', '#58a6ff'].map(c =>
        `<div class="accdot${settings.accent === c ? ' sel' : ''}" data-acc="${c}" style="background:${c}"></div>`).join('')}
    </div>
    <h2>System</h2>
    <button class="dangerbtn">Reset KhaiOS</button>
    <div class="sethint">Wipes your files and settings back to factory state.</div>
  </div>`;
  body.querySelectorAll('.wpthumb').forEach(el => el.onclick = () => {
    settings.wallpaper = el.dataset.wp; saveSettings();
    body.querySelectorAll('.wpthumb').forEach(x => x.classList.toggle('sel', x === el));
  });
  body.querySelectorAll('.accdot').forEach(el => el.onclick = () => {
    settings.accent = el.dataset.acc; saveSettings();
    body.querySelectorAll('.accdot').forEach(x => x.classList.toggle('sel', x === el));
  });
  body.querySelector('.dangerbtn').onclick = () => {
    if (confirm('Reset KhaiOS? All files and settings will be wiped.')) {
      localStorage.removeItem(FS_KEY); localStorage.removeItem(SETTINGS_KEY); location.reload();
    }
  };
}

/* ---- snake ---- */
function openSnake() {
  const body = createWindow({ id: 'snake', title: 'Snake', icon: '🐍', w: 420, h: 500 });
  if (!body) return;
  body.innerHTML = `<div class="snakewrap">
    <div class="snakehud">score <b class="sc">0</b> · best <b class="hs">0</b></div>
    <canvas width="360" height="360"></canvas>
    <div class="snakehud msg">arrows / WASD to move</div>
  </div>`;
  const cv = body.querySelector('canvas'), ctx = cv.getContext('2d'),
        scEl = body.querySelector('.sc'), hsEl = body.querySelector('.hs'), msg = body.querySelector('.msg');
  const N = 18, CELL = 360 / N;
  let snake, dir, nextDir, food, score, dead, timer;
  let best = +localStorage.getItem('khaios-snake-best') || 0;
  hsEl.textContent = best;

  const spawnFood = () => {
    do { food = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)]; }
    while (snake.some(s => s[0] === food[0] && s[1] === food[1]));
  };
  const reset = () => {
    snake = [[9, 9], [8, 9], [7, 9]]; dir = [1, 0]; nextDir = dir; score = 0; dead = false;
    scEl.textContent = 0; msg.textContent = 'arrows / WASD to move';
    spawnFood();
    clearInterval(timer); timer = setInterval(tick, 110);
  };
  const draw = () => {
    ctx.clearRect(0, 0, 360, 360);
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(food[0] * CELL + CELL / 2, food[1] * CELL + CELL / 2, CELL / 2.6, 0, 7); ctx.fill();
    snake.forEach(([x, y], i) => {
      ctx.fillStyle = i === 0 ? '#fff' : `rgba(255,255,255,${0.75 - i / snake.length * 0.5})`;
      ctx.beginPath(); ctx.roundRect(x * CELL + 1.5, y * CELL + 1.5, CELL - 3, CELL - 3, 4); ctx.fill();
    });
  };
  const tick = () => {
    dir = nextDir;
    const head = [snake[0][0] + dir[0], snake[0][1] + dir[1]];
    if (head[0] < 0 || head[1] < 0 || head[0] >= N || head[1] >= N ||
        snake.some(s => s[0] === head[0] && s[1] === head[1])) {
      dead = true; clearInterval(timer);
      msg.textContent = 'game over — press space';
      if (score > best) { best = score; localStorage.setItem('khaios-snake-best', best); hsEl.textContent = best; }
      return;
    }
    snake.unshift(head);
    if (head[0] === food[0] && head[1] === food[1]) { scEl.textContent = ++score; spawnFood(); }
    else snake.pop();
    draw();
  };
  const keys = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
  const onKey = e => {
    if (!windows['snake']) return;
    const k = keys[e.key] || keys[e.key.toLowerCase()];
    if (k) { if (k[0] !== -dir[0] || k[1] !== -dir[1]) nextDir = k; e.preventDefault(); }
    else if (e.key === ' ' && dead) { reset(); e.preventDefault(); }
  };
  document.addEventListener('keydown', onKey);
  windows['snake'].onClose = () => { clearInterval(timer); document.removeEventListener('keydown', onKey); };
  reset(); draw();
}

/* ================= desktop shell ================= */
function buildDesktop() {
  const icons = $('#icons');
  for (const app of APPS) {
    const d = document.createElement('div');
    d.className = 'dicon';
    d.innerHTML = `<div class="tile">${app.icon}</div><div class="lbl">${app.name}</div>`;
    d.onclick = () => { icons.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); d.classList.add('sel'); };
    d.ondblclick = () => launchApp(app);
    icons.appendChild(d);
  }
  const sm = $('#startmenu');
  sm.innerHTML = `<div class="smgrid">${APPS.map(a =>
    `<button class="smitem" data-id="${a.id}"><div class="tile">${a.icon}</div><div class="lbl">${a.name}</div></button>`).join('')}</div>
    <div class="smfoot"><span>KhaiOS 1.0 “Genesis”</span><a href="https://github.com/KJT1203/khaios" target="_blank" rel="noopener">source ↗</a></div>`;
  sm.querySelectorAll('.smitem').forEach(b => b.onclick = () => { launchById(b.dataset.id); sm.classList.add('hidden'); });

  $('#startbtn').onclick = e => { e.stopPropagation(); sm.classList.toggle('hidden'); };
  document.addEventListener('click', e => {
    if (!sm.classList.contains('hidden') && !sm.contains(e.target)) sm.classList.add('hidden');
    $('#ctxmenu').classList.add('hidden');
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { sm.classList.add('hidden'); $('#ctxmenu').classList.add('hidden'); } });

  // right-click desktop
  $('#desktop').addEventListener('contextmenu', e => {
    if (e.target.closest('.win') || e.target.closest('#taskbar')) return;
    e.preventDefault();
    const cm = $('#ctxmenu');
    cm.innerHTML = `
      <button class="ctxitem" data-do="terminal">Open Terminal</button>
      <button class="ctxitem" data-do="wall">Change Wallpaper</button>
      <button class="ctxitem" data-do="about">About KhaiOS</button>`;
    cm.style.left = Math.min(e.clientX, innerWidth - 200) + 'px';
    cm.style.top = Math.min(e.clientY, innerHeight - 140) + 'px';
    cm.classList.remove('hidden');
    cm.onclick = ev => {
      const act = ev.target.dataset.do;
      if (act === 'terminal') launchById('terminal');
      if (act === 'about') launchById('about');
      if (act === 'wall') {
        const wps = ['wp-aurora', 'wp-sunset', 'wp-ocean', 'wp-mono'];
        settings.wallpaper = wps[(wps.indexOf(settings.wallpaper) + 1) % wps.length];
        saveSettings();
      }
      cm.classList.add('hidden');
    };
  });

  // clock
  const tickClock = () => {
    const d = new Date();
    $('#clock').textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    $('#dateline').textContent = d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  };
  tickClock(); setInterval(tickClock, 1000);
}

/* ================= boot sequence ================= */
const BIOS_LINES = [
  ['KhaiOS BIOS v1.0.0 — © 2026 Khai Jian', 200],
  ['CPU: JavaScript (single core, surprisingly fast)', 160],
  ['Memory check: localStorage ......................... OK', 220],
  ['Mounting virtual filesystem ........................ OK', 180],
  ['Loading window manager ............................. OK', 160],
  ['Starting khai shell (ksh) .......................... OK', 180],
  ['Waking desktop environment ......................... OK', 240],
];
let bootDone = false;
function finishBoot() {
  if (bootDone) return;
  bootDone = true;
  $('#boot').classList.add('hidden');
  $('#desktop').classList.remove('hidden');
}
async function boot() {
  buildDesktop();
  $('#boot').addEventListener('click', finishBoot);
  const bios = $('#bios');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (const [line, delay] of BIOS_LINES) {
    if (bootDone) return;
    bios.innerHTML += line.replace(/OK$/, '<span class="ok">OK</span>') + '\n';
    await sleep(delay);
  }
  await sleep(300);
  if (bootDone) return;
  bios.classList.add('hidden');
  $('#bootlogo').classList.remove('hidden');
  await sleep(2100);
  finishBoot();
}
boot();
