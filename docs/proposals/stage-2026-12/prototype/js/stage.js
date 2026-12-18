/* lili「场灯」原型 · 舞台（常驻播放区）：封面 / 控制 / 歌词 / 队列 / 分P，及其三种灯光 */
(function () {
  const L = (window.LILI = window.LILI || {});
  const ic = L.ic;
  const esc = L.esc;

  const MODES = [
    ["order", "顺序播放"],
    ["loop", "列表循环"],
    ["shuffle", "随机播放"],
    ["one", "单曲循环"],
  ];
  L.MODES = MODES;
  L.modeIcon = m => ({ order: "order", loop: "loop", shuffle: "shuffle", one: "one" })[m] || "order";
  L.modeName = m => (MODES.find(x => x[0] === m) || MODES[0])[1];

  L.cur = () => (L.S.queue.length ? L.anyTrack(L.S.queue[L.S.pos]) : null);
  L.ups = () => L.S.queue.length > L.S.pos + 1;

  /* 舞台光的色相：取自当前封面 */
  L.applyTint = t => {
    // 取不到封面主色（无封面 / 取色失败）时回退到低饱和中性光，不让舞台变色。
    if (!t || t.noTint || !Number.isFinite(t.h)) {
      document.documentElement.style.setProperty("--tint", "212 20% 55%");
      return;
    }
    document.documentElement.style.setProperty("--tint", `${t.h} 58% 54%`);
  };

  /* ── 舞台 ───────────────────────────────────────────── */
  L.renderStage = () => {
    const el = document.getElementById("stage");
    const S = L.S;
    const t = L.cur();
    L.applyTint(t);

    if (!t) {
      el.className = "stage is-idle";
      el.removeAttribute("data-mode");
      el.innerHTML = `
        <div class="stage-head"><span class="stage-status">舞台</span><span class="sp"></span>${L.ib("collapse", "lights", { data: ' data-to="work"', title: "收起舞台（工作灯）" })}</div>
        <div class="state" style="margin-top:72px">
          <div class="state-ic">${ic("disc")}</div>
          <h3 class="state-title">舞台还暗着</h3>
          <p class="state-desc">在左侧挑一首曲目开始播放，这里会显示封面、歌词和接下来的队列。</p>
          <div class="state-actions">${L.btn("去发现音乐", "go", { data: ' data-to="discover"', cls: "btn-lamp" })}</div>
        </div>`;
      L.renderStrip();
      return;
    }

    const mode = S.lights;
    const isDark = mode === "dark";
    const local = t.src === "local";
    const part = t.parts > 1 ? S.part : 0;
    el.className =
      "stage" + (isDark ? " show-" + S.panel : "") + (isDark && S.video && !S.videoPanel ? " video-on" : "");
    el.setAttribute("data-mode", mode);

    const title = t.parts > 1 && t.partTitles ? t.partTitles[Math.min(part, t.partTitles.length - 1)] : t.t;
    const pct = Math.min(1, S.time / t.d);
    const q = local ? "本地文件" : t.q === "lossless" ? "无损" : "标准音质";

    const lights = isDark
      ? `<span class="sp"></span>${S.video ? L.ib("lyrics", "videoPanel", { title: S.videoPanel ? "收起歌词与队列" : "展开歌词与队列", on: S.videoPanel }) : ""}${t.src === "local" ? "" : L.ib("video", "stageVideo", { title: S.video ? "显示封面" : "显示视频画面", on: S.video })}${L.ib("mini", "mini", { title: "迷你播放器" })}<span class="demo-sep"></span>${L.ib("collapse", "lights", { data: ' data-to="house"', title: "回到场灯（显示浏览区）" })}`
      : `<span class="stage-status">${S.playing ? "正在播放" : "已暂停"}</span><span class="sp"></span>${L.ib("expand", "lights", { data: ' data-to="dark"', title: "暗场（舞台独占整窗）" })}${L.ib("collapse", "lights", { data: ' data-to="work"', title: "收起舞台（工作灯）" })}`;

    const cover = S.video
      ? `<div class="stage-video"><div class="stage-video-note">视频画面 · ${esc(title)}</div></div>`
      : L.cover(t);
    const switcher =
      t.src === "local"
        ? ""
        : `<div class="stage-switch"><button aria-pressed="${!S.video}" data-act="stageVideo">封面</button><button aria-pressed="${S.video}" data-act="stageVideo">视频</button></div>`;

    const panelTabs = [
      ["lyrics", "歌词"],
      ...(t.parts > 1 ? [["parts", `分P · ${t.parts}`]] : []),
      ["queue", `队列 · ${S.queue.length}`],
    ];

    el.innerHTML = `
      <div class="stage-head">${lights}</div>
      <div class="stage-body">
        <div class="stage-cover">${cover}${switcher}</div>
        <div class="stage-info">
          <div class="stage-title" title="${esc(title)}">${esc(title)}</div>
          <div class="stage-by">
            ${local ? `<span>${ic("disc")}</span><span>本地文件 · ${t.fmt}</span>` : `<button class="link" data-act="go" data-to="creator" data-id="${t.cid}" title="查看创作者">${esc(t.c)}</button>`}
            ${L.tag(q, local ? "" : t.q === "lossless" ? "tag-lamp" : "")}
            ${t.parts > 1 ? `<button class="link stage-part num" data-act="panel" data-key="parts">第 ${part + 1}/${t.parts} 集</button>` : ""}
          </div>
        </div>
        <div class="stage-prog">
          <span class="num">${L.fmt(S.time)}</span>
          <div class="bar" data-act="seek" role="slider" aria-label="播放进度" aria-valuemin="0" aria-valuemax="${t.d}" aria-valuenow="${Math.round(S.time)}" tabindex="0"><i style="width:${pct * 100}%"></i><b style="left:${pct * 100}%"></b></div>
          <span class="num">${L.fmt(t.d)}</span>
        </div>
        <div class="stage-transport">
          ${L.ib(L.modeIcon(S.playMode), "mode", { title: L.modeName(S.playMode) + (S.playMode === "shuffle" ? (S.keepParts ? " · 保持分P顺序" : "") : ""), data: ' data-anchor="1"' })}
          <button class="tp" data-act="prev" aria-label="上一首">${ic("prev")}</button>
          <button class="tp tp-main" data-act="toggle" aria-label="${S.playing ? "暂停" : "播放"}">${ic(S.playing ? "pause" : "play")}</button>
          <button class="tp" data-act="skipNext" aria-label="下一首">${ic("next")}</button>
          <button class="tp" data-act="volume" data-anchor="1" aria-label="音量 ${S.muted ? "已静音" : S.vol + "%"}">${ic(S.muted || S.vol === 0 ? "mute" : "volume")}</button>
        </div>
        <div class="stage-tools">
          ${L.ib("lyrics", "panel", { data: ' data-key="lyrics"', title: "歌词", on: S.panel === "lyrics" })}
          ${local ? `<span style="width:32px"></span>` : L.ib("heart", "fav", { data: ` data-id="${t.id}"`, title: "收藏到收藏夹" })}
          ${local ? `<span style="width:32px"></span>` : L.ib("download", "dl", { data: ` data-id="${t.id}"`, title: "下载" })}
          ${L.ib("speed", "speed", { data: ' data-anchor="1"', title: "倍速 " + S.speed + "×" })}
          ${L.ib("more", "stageMore", { data: ` data-id="${t.id}"`, title: "更多" })}
        </div>
      </div>
      <div class="stage-panel">
        ${L.tabs(panelTabs, S.panel, "panel")}
        <div class="dark-cols">
          <button aria-pressed="${S.panel === "queue"}" data-act="panel" data-key="queue">队列</button>
          ${t.parts > 1 ? `<button aria-pressed="${S.panel === "parts"}" data-act="panel" data-key="parts">分P</button>` : ""}
        </div>
        <div class="panel-scroll ${S.panel === "lyrics" ? "" : "off"}" data-panel="lyrics">${L.lyricsPanel(t)}</div>
        ${t.parts > 1 ? `<div class="panel-scroll ${S.panel === "parts" ? "" : "off"}" data-panel="parts">${L.partsPanel(t)}</div>` : ""}
        <div class="panel-scroll ${S.panel === "queue" ? "" : "off"}" data-panel="queue">${L.queuePanel()}</div>
      </div>`;

    L.scrollLyric();
    L.renderStrip();
  };

  L.lyricsPanel = t => {
    const S = L.S;
    const lines = L.lyrics(t);
    const cur = L.lyricIndex(t, S.time);
    if (!lines.length) {
      const more = L.tracks.filter(x => x.cid === t.cid && x.id !== t.id).slice(0, 4);
      return (
        `<div class="panel-head"><span>没有歌词</span><span class="sp"></span></div>` +
        `<div class="lyric-note">${esc(t.t)} 暂时没有歌词，先看看简介和同一创作者的其它投稿。</div>` +
        `<p class="lyric-note" style="color:var(--paper-2)">${esc(t.desc || t.t + "，收录于 " + (t.date || "2026 年") + " 的录音。")}</p>` +
        (more.length
          ? `<div class="panel-head" style="margin-top:6px"><span>同一创作者的投稿</span></div>` +
            more
              .map(
                x =>
                  `<div class="qrow" data-act="play" data-id="${x.id}" tabindex="0" role="button">${L.cover(x)}<div style="min-width:0"><div class="qrow-t">${esc(x.t)}</div><div class="qrow-s">${L.fmt(x.d)}</div></div><span></span></div>`,
              )
              .join("")
          : "")
      );
    }
    return (
      `<div class="panel-head"><span>${S.lyricSrc}</span><span class="sp"></span></div>` +
      lines
        .map(
          (l, i) =>
            `<button class="lyric ${i === cur ? "on" : ""}" data-act="seekTo" data-time="${l.time}">${esc(l.text)}</button>`,
        )
        .join("")
    );
  };
  L.lyricIndex = (t, time) => {
    const lines = L.lyrics(t);
    let cur = -1;
    for (let i = 0; i < lines.length; i++) if (lines[i].time <= time) cur = i;
    return cur;
  };
  L.scrollLyric = () => {
    const sc = document.querySelector('#stage .panel-scroll[data-panel="lyrics"]');
    if (!sc) return;
    const on = sc.querySelector(".lyric.on");
    if (on) sc.scrollTop = on.offsetTop - sc.clientHeight / 2 + on.clientHeight / 2;
  };

  L.partsPanel = t => {
    const titles = t.partTitles || Array.from({ length: t.parts }, (_, i) => `${t.t} · ${i + 1}`);
    return (
      `<div class="panel-head"><span>${t.parts} 个分P</span><span class="sp"></span></div>
       <input class="field" id="partq" type="search" placeholder="搜索分集" value="${esc(L.S.partQ || "")}" aria-label="搜索分集" style="width:100%;height:30px;margin:0 0 6px" />` +
      titles
        .filter(x => !L.S.partQ || x.includes(L.S.partQ))
        .map(
          (x, i) =>
            `<div class="part-row ${i === L.S.part ? "is-current" : ""}" data-act="part" data-n="${i}" tabindex="0" role="button"><span class="n num">${i + 1}</span><span class="t">${esc(x)}</span><span class="d num">${L.fmt(Math.round(t.d / t.parts))}</span></div>`,
        )
        .join("")
    );
  };

  L.queuePanel = () => {
    const S = L.S;
    if (!S.queue.length) return `<div class="lyric-note">队列已清空。从音乐内容中添加歌曲。</div>`;
    const cur = L.cur();
    const up = S.queue.slice(S.pos + 1);
    const qrow = (id, i, current) => {
      const x = L.anyTrack(id);
      return `<div class="qrow ${current ? "is-current" : ""}" data-preview="${id}" tabindex="0">
        <button class="qrow-play" data-act="qplay" data-i="${i}" aria-label="播放 ${esc(x.t)}">${L.cover(x)}</button>
        <button class="qrow-main" data-act="qplay" data-i="${i}"><span class="qrow-t">${esc(x.t)}</span><span class="qrow-s">${x.src === "local" ? "本地文件" : esc(x.c)}</span></button>
        ${current ? "" : L.ib("next", "qnext", { data: ` data-i="${i}"`, title: "下一首播放" })}
        ${L.ib("close", "qremove", { data: ` data-i="${i}"`, title: "移除" })}
      </div>`;
    };
    return (
      `<div class="panel-head"><span>正在播放</span><span class="sp"></span></div>${qrow(S.queue[S.pos], S.pos, true)}` +
      `<div class="panel-head" style="margin-top:8px"><span>接下来播放 · ${up.length}</span><span class="sp"></span><button class="link" data-act="qclear">清空</button></div>` +
      (up.length
        ? up.map((id, k) => qrow(id, S.pos + 1 + k, false)).join("")
        : `<div class="lyric-note">队列里没有下一首了。</div>`)
    );
  };

  /* ── 工作灯：灯带 ───────────────────────────────────── */
  L.renderStrip = () => {
    const el = document.getElementById("strip");
    const S = L.S;
    const t = L.cur();
    const pct = t ? Math.min(1, S.time / t.d) : 0;
    el.innerHTML = `
      <div class="strip-prog"><i style="height:${pct * 100}%"></i></div>
      ${t ? `<button data-act="lights" data-to="house" title="展开舞台：${esc(t.t)}" aria-label="展开舞台">${L.cover(t, "strip-cover")}</button>` : `<span class="strip-cover sk"></span>`}
      <span class="sp"></span>
      ${L.ib("prev", "prev", { title: "上一首" })}
      <button class="tp tp-main" style="width:40px;height:40px" data-act="toggle" aria-label="${S.playing ? "暂停" : "播放"}">${ic(S.playing ? "pause" : "play")}</button>
      ${L.ib("next", "skipNext", { title: "下一首" })}
      <span class="sp"></span>
      ${L.ib("mini", "mini", { title: "迷你播放器" })}
      ${L.ib("expand", "lights", { data: ' data-to="house"', title: "展开舞台（场灯）" })}
      ${L.ib("window", "lights", { data: ' data-to="dark"', title: "暗场（舞台独占整窗）" })}`;
  };

  /* ── 迷你播放器（独立小窗） ─────────────────────────── */
  L.renderMini = () => {
    const S = L.S;
    const t = L.cur();
    L.applyTint(t);
    if (!t) {
      return `<div class="standalone"><div class="mini"><div class="sk" style="width:96px;height:96px"></div><div class="mini-main"><div class="mini-title">未在播放</div><div class="mini-by">从主窗口选择曲目</div></div></div>
        <div class="standalone-note">迷你播放器 · 独立小窗 360 × 132 · 关闭窗口即返回主界面</div></div>`;
    }
    const pct = Math.min(1, S.time / t.d);
    return `<div class="standalone"><div class="mini">
      ${L.cover(t)}
      <div class="mini-main">
        <div class="mini-title">${esc(t.t)}</div>
        <div class="mini-by">${t.src === "local" ? "本地文件" : esc(t.c)}</div>
        <div class="mini-prog"><span class="num">${L.fmt(S.time)}</span><div class="bar" data-act="seek"><i style="width:${pct * 100}%"></i><b style="left:${pct * 100}%"></b></div><span class="num">${L.fmt(t.d)}</span></div>
        <div class="mini-ctl">
          ${L.ib(L.modeIcon(S.playMode), "mode", { title: L.modeName(S.playMode) })}
          <button class="tp" data-act="prev" aria-label="上一首">${ic("prev")}</button>
          <button class="tp tp-main" data-act="toggle" aria-label="${S.playing ? "暂停" : "播放"}">${ic(S.playing ? "pause" : "play")}</button>
          <button class="tp" data-act="skipNext" aria-label="下一首">${ic("next")}</button>
          ${L.ib("expand", "closeStandalone", { title: "返回完整播放器" })}
        </div>
      </div>
    </div><div class="standalone-note">迷你播放器 · 独立小窗 360 × 132 · 与主窗口同步播放状态</div></div>`;
  };

  /* ── 托盘菜单 ───────────────────────────────────────── */
  L.renderTray = () => {
    const S = L.S;
    const t = L.cur();
    L.applyTint(t);
    const item = (icon, label, act, o) =>
      `<button class="tray-item ${o && o.sel ? "sel" : ""}" data-act="${act}"${o && o.data ? o.data : ""}${o && o.disabled ? " disabled" : ""}>${o && o.check ? `<span class="chk" style="width:16px">${o.check ? ic("check") : ""}</span>` : ic(icon)}<span>${label}</span>${o && o.k ? `<span class="k">${o.k}</span>` : ""}</button>`;
    return `<div class="standalone">
      <div class="menubar"><span>⌘</span><span>电池</span><span>Wi‑Fi</span><span>12:24</span><span class="tray-ic">${ic("music")}</span></div>
      <div class="tray" role="menu" aria-label="lili 托盘菜单">
        <div class="tray-now">
          ${t ? L.cover(t) : `<span class="sk" style="width:36px;height:36px;border-radius:6px"></span>`}
          <div style="min-width:0"><div class="t">${t ? esc(t.t) : "未在播放"}</div><div class="s">${t ? (t.src === "local" ? "本地文件" : esc(t.c)) : "lili"}</div></div>
        </div>
        <div class="menu-sep"></div>
        ${item(S.playing ? "pause" : "play", S.playing ? "暂停" : "播放", "toggle", { k: "⌘P", disabled: !t })}
        ${item("prev", "上一曲", "prev", { k: "⌘←", disabled: !t })}
        ${item("next", "下一曲", "next", { k: "⌘→", disabled: !t })}
        <div class="menu-sep"></div>
        ${item("plus", "增大音量", "volUp", { k: "⌘↑" })}
        ${item("minus", "减小音量", "volDown", { k: "⌘↓" })}
        ${item("mute", "静音", "mute", { check: true, sel: S.muted })}
        <div class="menu-sep"></div>
        ${item("heart", "收藏当前歌曲…", "fav", { data: t ? ` data-id="${t.id}"` : "", disabled: !t })}
        ${item("mini", "迷你播放器", "mini")}
        ${item("window", S.trayHidden ? "显示主界面" : "隐藏主界面", "trayHide")}
        <div class="menu-sep"></div>
        ${item("settings", "设置…", "go", { data: ' data-to="settings"' })}
        ${item("logout", "退出 lili", "quit")}
      </div>
      <div class="standalone-note">托盘菜单 · 独立小窗 · ↑↓ 移动 · Esc 关闭 · macOS 自绘，Windows / Linux 使用系统原生菜单</div>
    </div>`;
  };
})();
