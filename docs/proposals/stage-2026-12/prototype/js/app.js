/* lili「场灯」原型 · 应用状态、路由、动作与事件 */
(function () {
  const L = (window.LILI = window.LILI || {});
  const ic = L.ic;
  const esc = L.esc;
  const $ = s => document.querySelector(s);

  /* ── 初始状态 ───────────────────────────────────────── */
  L.S = {
    screen: "discover",
    hist: [],
    state: "default",
    mode: "list",
    lights: "house",
    guest: false,
    /* 播放 */
    queue: ["t1", "t2", "t3", "t6", "l1", "t8", "t10"],
    pos: 0,
    playing: true,
    time: 47,
    playMode: "loop",
    keepParts: true,
    vol: 70,
    muted: false,
    speed: 1,
    panel: "lyrics",
    partQ: "",
    updateAvail: true,
    updatePhase: null,
    proxyApplied: false,
    keyConflict: false,
    blocked: false,
    videoPanel: false,
    locPick: false,
    part: 0,
    video: false,
    lyricSrc: "标准歌词",
    /* 页面 */
    libTab: "created",
    plId: "p2",
    plQ: "",
    plSort: "最近收藏",
    plDescOpen: false,
    plFav: false,
    trId: "t1",
    tdDescOpen: false,
    locDir: "全部目录",
    locQ: "",
    locSel: [],
    dlTab: "all",
    sQ: "夏夜的风",
    sTab: "all",
    sSort: "综合排序",
    sUserSort: "默认排序",
    sZone: "music",
    qTab: "all",
    fTab: "creators",
    fGroup: "g0",
    fQ: "",
    fAuthor: "",
    likes: {},
    crId: "c1",
    crTab: "posts",
    crQ: "",
    crSort: "最新发布",
    hRange: "全部时间",
    hQ: "",
    hFrom: "2026-11-01",
    hTo: "2026-12-09",
    hRemoved: [],
    setTab: "general",
    chartN: 20,
    keyEdit: null,
    trayHidden: false,
    cfg: {
      displayMode: "list",
      font: "系统默认",
      searchHistory: true,
      close: "隐藏到托盘",
      autoStart: false,
      quality: "自动",
      report: true,
      lock: true,
      device: true,
      resume: false,
      dlPath: "~/Music/lili",
      ffmpeg: "/opt/homebrew/bin/ffmpeg（已自动检测）",
      proxyType: "none",
      host: "127.0.0.1",
      port: "7890",
      user: "",
      pass: "",
      globalKeys: true,
      libShow: {},
    },
  };
  const S = L.S;

  /* 各页面支持的状态（演示条据此禁用不适用的选项） */
  const STATES = {
    discover: ["default", "empty", "loading", "error", "guest"],
    chart: ["default", "empty", "loading", "error", "guest"],
    library: ["default", "empty", "loading", "error", "guest", "expired"],
    playlist: ["default", "empty", "loading", "error", "guest", "expired"],
    track: ["default", "empty", "loading", "error", "guest"],
    local: ["default", "empty", "loading", "error"],
    downloads: ["default", "empty", "loading", "error"],
    search: ["default", "empty", "loading", "error", "guest"],
    queue: ["default", "empty"],
    follow: ["default", "empty", "loading", "error", "guest", "expired"],
    creator: ["default", "empty", "loading", "error", "guest"],
    history: ["default", "empty", "loading", "error", "guest", "expired"],
    settings: ["default", "loading", "error", "guest"],
    mini: ["default", "empty"],
    tray: ["default", "empty"],
    notfound: ["default"],
  };
  const NAV = [
    ["discover", "发现音乐", "compass"],
    ["chart", "音乐榜单", "chart"],
    null,
    ["library", "我的音乐", "library"],
    ["local", "本地音乐", "disc"],
    ["downloads", "下载管理", "download"],
  ];
  const MORE = [
    ["queue", "播放队列", "queue"],
    ["follow", "我的关注与动态", "users"],
    ["history", "B站历史", "clock"],
  ];

  /* ── 播放核心 ───────────────────────────────────────── */
  const tr = id => L.anyTrack(id);
  const lists = {
    fresh: () => L.tracks.slice(1, 13),
    rec: () => L.tracks.slice(13, 25),
    chart: () => L.tracks.slice(0, S.chartN),
    "lib-created": () => L.playlists.created.filter(p => S.cfg.libShow[p.title] !== false).flatMap(p => p.tracks),
    "lib-followed": () => L.playlists.followed.flatMap(p => p.tracks),
    local: () => L.locals.map(x => x.id),
    search: () =>
      L.tracks
        .filter(
          t =>
            t.t.includes("夏") ||
            t.t.includes("风") ||
            t.t.includes("潮") ||
            t.c.includes("林深") ||
            t.c.includes("北岛") ||
            t.t.includes("夜") ||
            t.t.includes("凌晨"),
        )
        .map(t => t.id),
    queue: () => S.queue.slice(),
  };
  const listOf = k => (lists[k] ? lists[k]() : k.startsWith("cr-") ? L.tracks.slice(0, 10).map(t => t.id) : []);

  function play(id) {
    const t = tr(id);
    if (L.cur() && L.cur().id === id) return toggle();
    let i = S.queue.indexOf(id);
    if (i < 0) {
      S.queue.splice(S.pos + 1, 0, id);
      i = S.pos + 1;
    }
    S.pos = i;
    S.time = 0;
    S.part = 0;
    S.playing = true;
    toast(L.toastText.play(t));
    render();
  }
  function toggle() {
    if (!S.queue.length) return;
    S.playing = !S.playing;
    render();
  }
  function insertAfterPos(id) {
    const i = S.queue.indexOf(id);
    if (i >= 0) S.queue.splice(i, 1);
    let at = S.pos + 1;
    if (i >= 0 && i < S.pos) at = S.pos;
    S.queue.splice(at, 0, id);
  }
  function playNext(id) {
    insertAfterPos(id);
    toast(L.toastText.next(tr(id)));
    render();
  }
  function enqueue(id) {
    if (!S.queue.includes(id)) S.queue.push(id);
    toast(L.toastText.enqueue(tr(id)));
    render();
  }
  function playAll(ids, shuffle) {
    if (!ids.length) return toast("这个列表里没有可播放的曲目");
    S.queue = ids.slice();
    S.pos = 0;
    S.time = 0;
    S.part = 0;
    S.playing = true;
    if (shuffle) S.playMode = "shuffle";
    toast(shuffle ? `随机播放 ${ids.length} 首` : `正在播放全部 ${ids.length} 首`);
    render();
  }
  function prev() {
    if (!S.queue.length) return;
    if (S.time > 3) return ((S.time = 0), render());
    S.pos = (S.pos - 1 + S.queue.length) % S.queue.length;
    S.time = 0;
    S.part = 0;
    render();
  }
  function skipNext() {
    if (!S.queue.length) return;
    if (S.playMode === "one") return ((S.time = 0), render());
    if (S.playMode === "shuffle" && S.queue.length > 1) {
      let n = S.pos;
      while (n === S.pos) n = Math.floor(Math.random() * S.queue.length);
      S.pos = n;
    } else if (S.playMode === "order" && S.pos === S.queue.length - 1) {
      S.playing = false;
      return render();
    } else S.pos = (S.pos + 1) % S.queue.length;
    S.time = 0;
    S.part = 0;
    render();
  }
  const needLogin = () => {
    if (!S.guest) return false;
    openLogin();
    return true;
  };

  /* ── 提示 / 菜单 / 弹窗 ─────────────────────────────── */
  let toastTimer = 0;
  function toast(text) {
    const win = $("#win");
    let el = $(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      win.appendChild(el);
    }
    el.textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), 2400);
  }
  L.toast = toast;

  let overlay = null; // { type:'menu'|'modal', html, anchor }
  function closeOverlay() {
    overlay = null;
    $("#overlay").innerHTML = "";
  }
  function openMenu(items, anchorEl, label) {
    const win = $("#win").getBoundingClientRect();
    let style = "left:24px;top:24px";
    if (anchorEl && typeof anchorEl.x === "number") {
      // 右键菜单：按指针位置开，不依赖锚点元素
      const left = Math.max(8, Math.min(anchorEl.x - win.left, win.width - 220));
      const top = Math.max(8, Math.min(anchorEl.y - win.top, win.height - 200));
      style = `left:${left}px;top:${top}px`;
    } else if (anchorEl) {
      const r = anchorEl.getBoundingClientRect();
      const left = Math.max(8, Math.min(r.left - win.left, win.width - 220));
      const top = r.bottom - win.top + 6;
      style =
        top + 150 > win.height ? `left:${left}px;bottom:${win.bottom - r.top + 6}px` : `left:${left}px;top:${top}px`;
    }
    overlay = { type: "menu", html: L.menu(items, { style, label }) };
    paintOverlay();
  }
  function openModal(o) {
    overlay = { type: "modal", html: L.modal(o) };
    paintOverlay();
    const f = $("#overlay .btn-lamp, #overlay .field, #overlay .modal");
    if (f) f.focus({ preventScroll: true });
  }
  function paintOverlay() {
    $("#overlay").innerHTML = overlay ? overlay.html : "";
  }
  function confirm(o) {
    openModal({
      title: o.title,
      desc: o.desc,
      actions:
        L.btn("取消", "closeModal", { cls: "btn-ghost" }) +
        L.btn(o.yes, o.act, { data: o.data || "", cls: o.danger ? "btn-danger" : "btn-lamp" }),
    });
  }

  /* ── 登录 ───────────────────────────────────────────── */
  let loginTab = "qr";
  function openLogin() {
    const qr = Array.from({ length: 121 }, (_, i) => {
      const r = Math.floor(i / 11),
        c = i % 11;
      const finder = (r < 3 && c < 3) || (r < 3 && c > 7) || (r > 7 && c < 3);
      return `<i class="${finder || (i * 7 + (i % 5) * 3) % 4 < 2 ? "on" : ""}"></i>`;
    }).join("");
    const tab = (k, l, i) =>
      `<button aria-pressed="${loginTab === k}" data-act="loginTab" data-key="${k}">${ic(i)}${l}</button>`;
    const body =
      `<div class="login-tabs" role="tablist">${tab("qr", "扫码登录", "qr")}${tab("sms", "短信登录", "phone")}${tab("pwd", "密码登录", "key")}</div>` +
      (loginTab === "qr"
        ? `<div class="qr" aria-label="登录二维码">${qr}</div><p class="modal-desc" style="text-align:center">${S.state === "error" ? "二维码已失效，请刷新后重新扫码。" : "请使用 B 站客户端扫描二维码。"}</p>`
        : loginTab === "sms"
          ? `<div class="form-row"><label>国家 / 地区</label><button class="select" data-act="noop"><span>中国 +86</span>${ic("down")}</button></div>
             <div class="form-row"><label>手机号</label><input class="field" inputmode="numeric" placeholder="请输入手机号" aria-label="手机号" /></div>
             <div class="form-row"><label>验证码</label><div style="display:flex;gap:8px"><input class="field" inputmode="numeric" placeholder="6 位验证码" aria-label="验证码" />${L.btn("发送验证码", "noop", { cls: "btn-ghost" })}</div></div>`
          : `<div class="form-row"><label>账号</label><input class="field" placeholder="手机号 / 邮箱" aria-label="账号" /></div>
             <div class="form-row"><label>密码</label><div style="display:flex;gap:8px"><input class="field" type="password" placeholder="请输入密码" aria-label="密码" />${L.ib("eye", "noop", { title: "显示密码" })}</div></div>`);
    openModal({
      title: "登录 B 站账户",
      desc: "登录后可以收藏曲目、管理播放列表、查看关注与历史。本地音乐和下载不需要登录。",
      body,
      actions:
        (loginTab === "qr" ? L.btn("刷新二维码", "login", { cls: "btn-ghost", icon: "refresh" }) : "") +
        L.btn("取消", "closeModal", { cls: "btn-ghost" }) +
        L.btn("登录", "loginDone", { cls: "btn-lamp" }),
    });
  }

  /* ── 菜单内容 ───────────────────────────────────────── */
  const D = (id, extra) => Object.assign({ data: ` data-id="${id}"` }, extra || {});
  function trackMenu(id, kind, anchor, own) {
    let items;
    if (kind === "invalid") items = [["openB", "在 B 站打开", D(id, { icon: "external" })]];
    else if (kind === "local")
      items = [
        ["play", "立即播放", D(id, { icon: "play" })],
        ["playNext", "下一首播放", D(id, { icon: "next" })],
        ["queue", "添加到播放列表", D(id, { icon: "queue" })],
        ["sep"],
        ["reveal", "在文件夹中显示", D(id, { icon: "folder" })],
        ["delLocal", "从应用删除文件", D(id, { icon: "trash", danger: true })],
      ];
    else if (own)
      items = [
        ["play", "播放", D(id, { icon: "play" })],
        ["playNext", "下一首播放", D(id, { icon: "next" })],
        ["queue", "添加到播放列表", D(id, { icon: "queue" })],
        ["sep"],
        ["fav", "移动或收藏…", D(id, { icon: "heart" })],
        ["unfav", "取消收藏", D(id, { icon: "trash", danger: true })],
        ["dl", "下载音频", D(id, { icon: "download" })],
        ["dlvideo", "下载视频", D(id, { icon: "video" })],
        ["sep"],
        ["openB", "在 B 站打开", D(id, { icon: "external" })],
      ];
    else
      items = [
        ["play", "播放", D(id, { icon: "play" })],
        ["playNext", "下一首播放", D(id, { icon: "next" })],
        ["queue", "添加到播放列表", D(id, { icon: "queue" })],
        ["sep"],
        ["fav", "收藏到收藏夹…", D(id, { icon: "heart" })],
        ["dl", "下载音频", D(id, { icon: "download" })],
        ["dlvideo", "下载视频", D(id, { icon: "video" })],
        ["sep"],
        ["detail", "查看详情", D(id, { icon: "info" })],
        ["openB", "在 B 站打开", D(id, { icon: "external" })],
      ];
    openMenu(items, anchor);
  }
  function stageMenu(id, anchor) {
    openMenu(
      [
        ["fav", "收藏到收藏夹…", D(id)],
        ["dl", "下载音频", D(id)],
        ["dlvideo", "下载视频", D(id)],
        ["dlcover", "下载封面", D(id)],
        ["sep"],
        ["like", "点赞", D(id)],
        ["triple", "一键三连", D(id)],
        ["sep"],
        ["detail", "查看详情", D(id)],
        ["openB", "在 B 站打开", D(id)],
      ],
      anchor,
    );
  }
  function modeMenu(anchor) {
    const items = L.MODES.map(([k, l]) => ["setPlayMode", l, { data: ` data-key="${k}"`, checked: S.playMode === k }]);
    items.push(["sep"]);
    items.push(["keepParts", "随机时保持分P顺序", { checked: S.keepParts }]);
    openMenu(items, anchor, "播放模式");
  }
  function volumePop(anchor) {
    overlay = {
      type: "menu",
      html: `<div class="menu" style="left:${anchor.getBoundingClientRect().left - $("#win").getBoundingClientRect().left - 60}px;top:${anchor.getBoundingClientRect().bottom - $("#win").getBoundingClientRect().top + 6}px"><div class="vol-pop">${L.ib(S.muted ? "mute" : "volume", "mute", { title: "静音" })}<input type="range" min="0" max="100" value="${S.muted ? 0 : S.vol}" id="vol" aria-label="音量" /><span class="num" id="volv" style="width:34px;text-align:right">${S.muted ? 0 : S.vol}%</span></div></div>`,
    };
    paintOverlay();
  }
  function speedMenu(anchor) {
    openMenu(
      [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(x => [
        "setSpeed",
        x + "×",
        { data: ` data-key="${x}"`, checked: S.speed === x },
      ]),
      anchor,
      "倍速",
    );
  }

  /* ── 动作表 ─────────────────────────────────────────── */
  /* 更新弹窗的四个阶段：ready / downloading / done / 关闭。 */
  function updateModal() {
    const phase = S.updatePhase || "ready";
    const body =
      phase === "downloading"
        ? `<div class="update-prog"><div class="bar"><i style="width:46%"></i></div><span class="num">46%</span></div><p class="modal-desc">正在后台下载，可以继续听歌。</p>`
        : phase === "done"
          ? `<p class="modal-desc">下载完成，重启 lili 后安装。</p>`
          : `<p class="modal-desc">本次更新：下载管理支持按类型筛选；修复了托盘菜单在多显示器下的位置问题。</p>`;
    const actions =
      phase === "downloading"
        ? L.btn("取消", "closeModal", { cls: "btn-ghost" }) + L.btn("模拟下载完成", "updateDone", { cls: "btn-lamp" })
        : phase === "done"
          ? L.btn("稍后", "closeModal", { cls: "btn-ghost" }) + L.btn("立即重启", "updateRestart", { cls: "btn-lamp" })
          : L.btn("稍后", "closeModal", { cls: "btn-ghost" }) +
            L.btn("下载并安装", "updateGo", { cls: "btn-lamp", icon: "download" });
    openModal({ title: "lili 2.0.6 可用", body, actions });
  }

  /* 更新弹窗的四个阶段：ready / downloading / done / 关闭。 */
  function updateModal() {
    const phase = S.updatePhase || "ready";
    const body =
      phase === "downloading"
        ? `<div class="update-prog"><div class="bar"><i style="width:46%"></i></div><span class="num">46%</span></div><p class="modal-desc">正在后台下载，可以继续听歌。</p>`
        : phase === "done"
          ? `<p class="modal-desc">下载完成，重启 lili 后安装。</p>`
          : `<p class="modal-desc">本次更新：下载管理支持按类型筛选；修复了托盘菜单在多显示器下的位置问题。</p>`;
    const actions =
      phase === "downloading"
        ? L.btn("取消", "closeModal", { cls: "btn-ghost" }) + L.btn("模拟下载完成", "updateDone", { cls: "btn-lamp" })
        : phase === "done"
          ? L.btn("稍后", "closeModal", { cls: "btn-ghost" }) + L.btn("立即重启", "updateRestart", { cls: "btn-lamp" })
          : L.btn("稍后", "closeModal", { cls: "btn-ghost" }) +
            L.btn("下载并安装", "updateGo", { cls: "btn-lamp", icon: "download" });
    openModal({ title: "lili 2.0.6 可用", body, actions });
  }

  /* 更新弹窗的四个阶段：ready / downloading / done / 关闭。 */
  function updateModal() {
    const phase = S.updatePhase || "ready";
    const body =
      phase === "downloading"
        ? `<div class="update-prog"><div class="bar"><i style="width:46%"></i></div><span class="num">46%</span></div><p class="modal-desc">正在后台下载，可以继续听歌。</p>`
        : phase === "done"
          ? `<p class="modal-desc">下载完成，重启 lili 后安装。</p>`
          : `<p class="modal-desc">本次更新：下载管理支持按类型筛选；修复了托盘菜单在多显示器下的位置问题。</p>`;
    const actions =
      phase === "downloading"
        ? L.btn("取消", "closeModal", { cls: "btn-ghost" }) + L.btn("模拟下载完成", "updateDone", { cls: "btn-lamp" })
        : phase === "done"
          ? L.btn("稍后", "closeModal", { cls: "btn-ghost" }) + L.btn("立即重启", "updateRestart", { cls: "btn-lamp" })
          : L.btn("稍后", "closeModal", { cls: "btn-ghost" }) +
            L.btn("下载并安装", "updateGo", { cls: "btn-lamp", icon: "download" });
    openModal({ title: "lili 2.0.6 可用", body, actions });
  }

  const A = {
    noop() {},
    back() {
      const p = S.hist.pop();
      if (p) {
        S.screen = p;
        render();
      }
    },
    go(el) {
      const to = el.dataset.to;
      const id = el.dataset.id;
      if (to === "playlist") S.plId = id;
      if (to === "creator") {
        S.crId = id;
        S.crTab = "posts";
        S.crQ = "";
      }
      if (to === "settings") S.setTab = "general";
      nav(to);
    },
    setMode(el) {
      S.mode = el.dataset.key;
      S.cfg.displayMode = S.mode;
      $("#demo-mode").value = S.mode;
      render();
    },
    /* 播放 */
    play(el) {
      play(el.dataset.id);
    },
    playNext(el) {
      playNext(el.dataset.id);
    },
    enqueue(el) {
      enqueue(el.dataset.id);
    },
    toggle,
    prev,
    skipNext,
    playAll(el) {
      playAll(listOf(el.dataset.list));
    },
    shuffleAll(el) {
      playAll(listOf(el.dataset.list), true);
    },
    mode(el) {
      modeMenu(el);
    },
    setPlayMode(el) {
      S.playMode = el.dataset.key;
      closeOverlay();
      toast(L.modeName(S.playMode));
      render();
    },
    keepParts() {
      S.keepParts = !S.keepParts;
      closeOverlay();
      toast(S.keepParts ? "随机播放时保持分P顺序：开" : "随机播放时保持分P顺序：关");
      render();
    },
    volume(el) {
      volumePop(el);
    },
    mute() {
      S.muted = !S.muted;
      closeOverlay();
      render();
    },
    volUp() {
      S.vol = Math.min(100, S.vol + 5);
      S.muted = false;
      closeOverlay();
      toast(`音量 ${S.vol}%`);
      render();
    },
    volDown() {
      S.vol = Math.max(0, S.vol - 5);
      closeOverlay();
      toast(`音量 ${S.vol}%`);
      render();
    },
    speed(el) {
      speedMenu(el);
    },
    setSpeed(el) {
      S.speed = +el.dataset.key;
      closeOverlay();
      toast(`倍速 ${S.speed}×`);
      render();
    },
    seek(el, e) {
      const t = L.cur();
      if (!t) return;
      const r = el.getBoundingClientRect();
      S.time = Math.max(0, Math.min(t.d, ((e.clientX - r.left) / r.width) * t.d));
      tick(true);
    },
    seekTo(el) {
      S.time = +el.dataset.time;
      S.playing = true;
      tick(true);
      render();
    },
    panel(el) {
      S.panel = el.dataset.key;
      render();
    },
    part(el) {
      const id = el.dataset.id || (L.cur() || {}).id;
      if (!id) return;
      const t = tr(id);
      if (!L.cur() || L.cur().id !== id) {
        play(id);
      }
      S.part = +el.dataset.n;
      S.time = 0;
      toast(`正在播放第 ${S.part + 1} 集「${(t.partTitles || [])[S.part] || t.t}」`);
      render();
    },
    stageVideo() {
      if (L.cur() && L.cur().src === "local") return;
      S.video = !S.video;
      render();
    },
    stageMore(el) {
      stageMenu(el.dataset.id, el);
    },
    lights(el) {
      S.lights = el.dataset.to;
      $("#demo-lights").value = S.lights;
      render();
    },
    mini() {
      nav("mini");
    },
    closeStandalone() {
      nav("discover", true);
    },
    /* 队列 */
    qplay(el) {
      S.pos = +el.dataset.i;
      S.time = 0;
      S.playing = true;
      render();
    },
    qremove(el) {
      const i = +el.dataset.i;
      const t = tr(S.queue[i]);
      S.queue.splice(i, 1);
      if (i < S.pos) S.pos--;
      else if (i === S.pos) {
        S.pos = Math.min(S.pos, S.queue.length - 1);
        S.time = 0;
      }
      toast(L.toastText.remove(t));
      render();
    },
    qnext(el) {
      const i = +el.dataset.i;
      if (i === S.pos) return;
      const [id] = S.queue.splice(i, 1);
      if (i < S.pos) S.pos--;
      S.queue.splice(S.pos + 1, 0, id);
      toast(L.toastText.next(tr(id)));
      render();
    },
    qdown(el) {
      const i = +el.dataset.i;
      if (i >= S.queue.length - 1) return;
      const [id] = S.queue.splice(i, 1);
      S.queue.splice(i + 1, 0, id);
      if (i === S.pos) S.pos++;
      else if (i + 1 === S.pos) S.pos--;
      render();
    },
    qclear() {
      confirm({
        title: "清空队列？",
        desc: "队列里的曲目会被全部移除，当前播放也会停止。",
        yes: "清空队列",
        act: "qclearYes",
        danger: true,
      });
    },
    qclearYes() {
      S.queue = [];
      S.pos = 0;
      S.time = 0;
      S.playing = false;
      closeOverlay();
      toast(L.toastText.clear());
      render();
    },
    /* 内容菜单 */
    menu(el) {
      trackMenu(el.dataset.id, el.dataset.kind, el, el.dataset.own === "1");
    },
    fav(el) {
      if (needLogin()) return;
      const id = el.dataset.id || (L.cur() || {}).id;
      if (!id) return;
      const t = tr(id);
      if (t.src === "local") return toast("本地文件不能收藏到 B 站收藏夹");
      openModal({
        title: "收藏到收藏夹",
        desc: `选择要放入「${esc(t.t)}」的收藏夹，可多选。`,
        body: `<div class="fav-pick" role="group">${L.playlists.created
          .filter(p => p.kind === "fav")
          .map(
            p =>
              `<button class="fav-item" role="checkbox" aria-checked="${p.def}" data-act="favPick" data-key="${p.id}"><span class="box">${ic("check")}</span>${L.plCover(p)}<span class="n">${esc(p.title)}</span><span class="sec-count num">${p.n}</span></button>`,
          )
          .join("")}</div>`,
        actions:
          L.btn("取消", "closeModal", { cls: "btn-ghost" }) +
          L.btn("收藏", "favDone", { data: ` data-id="${id}"`, cls: "btn-lamp" }),
      });
    },
    favPick(el) {
      el.setAttribute("aria-checked", el.getAttribute("aria-checked") !== "true");
    },
    favDone(el) {
      const t = tr(el.dataset.id);
      const picks = [...document.querySelectorAll('#overlay .fav-item[aria-checked="true"] .n')].map(
        n => n.textContent,
      );
      closeOverlay();
      toast(picks.length ? L.toastText.favTo(t, picks.join("、")) : `未选择收藏夹，「${t.t}」未收藏`);
    },
    unfav(el) {
      closeOverlay();
      toast(`已从收藏夹移除「${tr(el.dataset.id).t}」`);
    },
    dl(el) {
      const t = tr(el.dataset.id);
      L.downloads.unshift({
        id: "d" + Date.now(),
        t: t.id,
        type: "audio",
        q: t.q === "lossless" ? "无损 Flac" : "192K",
        state: "waiting",
        pct: 0,
      });
      toast(L.toastText.dl(t));
      render();
    },
    dlvideo(el) {
      toast(L.toastText.dlvideo(tr(el.dataset.id)));
    },
    dlcover(el) {
      toast(`已下载「${tr(el.dataset.id).t}」的封面`);
    },
    like() {
      closeOverlay();
      toast(L.toastText.like());
    },
    triple() {
      closeOverlay();
      toast("已完成一键三连");
    },
    detail(el) {
      S.trId = el.dataset.id;
      closeOverlay();
      nav("track");
    },
    openB(el) {
      const id = el.dataset.id || el.dataset.bvid;
      closeOverlay();
      toast(id ? `已在浏览器打开 ${tr(id).bv}` : "已在浏览器打开 B 站链接");
    },
    update() {
      S.updatePhase = "ready";
      updateModal();
    },
    updateGo() {
      S.updatePhase = "downloading";
      updateModal();
    },
    updateDone() {
      S.updatePhase = "done";
      updateModal();
    },
    updateRestart() {
      S.updatePhase = null;
      S.updateAvail = false;
      closeOverlay();
      toast("更新将在下次启动时安装");
      render();
    },
    videoPanel() {
      S.videoPanel = !S.videoPanel;
      render();
    },
    copyBv(el) {
      const t = tr(el.dataset.id);
      if (navigator.clipboard) navigator.clipboard.writeText(t.bv).catch(() => {});
      toast(L.toastText.copied() + " " + t.bv);
    },
    /* 发现 / 榜单 */
    chartMore() {
      S.chartN = Math.min(28, S.chartN + 8);
      render();
    },
    retry() {
      S.state = "loading";
      render();
      setTimeout(() => {
        S.state = "default";
        render();
      }, 900);
    },
    focusSearch() {
      const q = $("#q");
      if (q) q.focus();
    },
    /* 我的音乐 */
    libTab(el) {
      S.libTab = el.dataset.key;
      render();
    },
    refreshData() {
      toast(L.toastText.refreshData());
    },
    plPlay(el) {
      const p = L.playlist(el.dataset.id);
      playAll(p.tracks.slice());
    },
    plQueue(el) {
      const p = L.playlist(el.dataset.id);
      p.tracks.forEach(id => !S.queue.includes(id) && S.queue.push(id));
      toast(`「${p.title}」的 ${p.tracks.length} 首已加入队列`);
      render();
    },
    plFav(el) {
      if (needLogin()) return;
      S.plFav = !S.plFav;
      toast(S.plFav ? "已收藏这个播放列表" : "已取消收藏");
      render();
    },
    plMore(el) {
      const p = L.playlist(el.dataset.id);
      const own = p.kind === "fav" && ["p1", "p2", "p3"].includes(p.id);
      const items = [
        ["plBatch", "下载全部音频", D(p.id, { icon: "download" })],
        ["plBatchVideo", "下载全部视频", D(p.id, { icon: "video" })],
        ["sep"],
        ["plEdit", "编辑", D(p.id, { icon: "settings" })],
      ];
      if (own) items.push(["plClean", "清除失效内容", D(p.id, { icon: "trash" })]);
      if (own && !p.def) items.push(["plDelete", "删除", D(p.id, { icon: "trash", danger: true })]);
      openMenu(items, el);
    },
    plBatch(el) {
      const p = L.playlist(el.dataset.id);
      closeOverlay();
      const rows = p.tracks.map(id => tr(id));
      const item = t =>
        `<button class="fav-item" role="checkbox" aria-checked="true" data-act="favPick"><span class="box">${ic("check")}</span>${L.cover(t)}<span class="n">${esc(t.t)}</span><span class="sec-count">${t.parts > 1 ? `${t.parts} 个分P` : ""}</span></button>` +
        (t.parts > 1
          ? `<div class="fav-sub">${t.partTitles
              .map(
                (x, i) =>
                  `<button class="fav-sub-item" role="checkbox" aria-checked="true" data-act="favPick"><span class="box">${ic("check")}</span><span>第 ${i + 1} 集 · ${esc(x)}</span></button>`,
              )
              .join("")}</div>`
          : "");
      openModal({
        title: el.dataset.act === "plBatchVideo" ? "下载全部视频" : "批量下载音频",
        desc: `选择「${esc(p.title)}」中要下载的曲目；多分P曲目可逐集勾选。`,
        body: `<div class="fav-pick" role="group">${rows.map(item).join("")}</div>
          <div class="page-actions" style="margin-top:10px">${L.btn("全选", "batchAll", { cls: "btn-sm btn-ghost" })}${L.btn("反选", "batchInv", { cls: "btn-sm btn-ghost" })}</div>`,
        actions:
          L.btn("取消", "closeModal", { cls: "btn-ghost" }) +
          L.btn("下载", "batchGo", { data: ` data-id="${p.id}"`, cls: "btn-lamp", icon: "download" }),
      });
    },
    plBatchVideo(el) {
      A.plBatch(el);
    },
    batchAll() {
      document.querySelectorAll("#overlay .fav-item").forEach(x => x.setAttribute("aria-checked", "true"));
    },
    batchInv() {
      document
        .querySelectorAll("#overlay .fav-item")
        .forEach(x => x.setAttribute("aria-checked", x.getAttribute("aria-checked") !== "true"));
    },
    batchGo(el) {
      const n = document.querySelectorAll('#overlay .fav-item[aria-checked="true"]').length;
      closeOverlay();
      toast(n ? `已创建 ${n} 个下载任务` : "没有选择曲目");
    },
    plEdit(el) {
      const p = L.playlist(el.dataset.id);
      closeOverlay();
      openModal({
        title: "编辑收藏夹",
        body: `<div class="form-row"><label>封面</label><div style="display:flex;gap:12px;align-items:center"><div style="width:72px">${L.plCover(p)}</div>${L.btn("上传图片", "noop", { cls: "btn-sm", icon: "image" })}</div></div>
          <div class="form-row"><label>名称</label><input class="field" value="${esc(p.title)}" aria-label="名称" /></div>
          <div class="form-row"><label>简介</label><input class="field" value="${esc(p.desc)}" aria-label="简介" /></div>
          <div class="form-row" style="grid-template-columns:1fr auto;align-items:center"><label>公开收藏夹</label>${L.sw(p.pub === "公开", "noop", "pub")}</div>`,
        actions:
          L.btn("取消", "closeModal", { cls: "btn-ghost" }) +
          L.btn("保存", "plEditSave", { data: ` data-id="${p.id}"`, cls: "btn-lamp" }),
      });
    },
    plEditSave() {
      closeOverlay();
      toast("收藏夹已更新");
      render();
    },
    plClean() {
      closeOverlay();
      toast("已清除 1 个失效条目");
      render();
    },
    plDelete(el) {
      const p = L.playlist(el.dataset.id);
      closeOverlay();
      confirm({
        title: `删除「${esc(p.title)}」？`,
        desc: "删除后收藏夹里的曲目会一起移除，这个操作不能在 lili 里撤销。",
        yes: "删除收藏夹",
        act: "plDeleteYes",
        data: ` data-id="${p.id}"`,
        danger: true,
      });
    },
    plDeleteYes(el) {
      const p = L.playlist(el.dataset.id);
      L.playlists.created = L.playlists.created.filter(x => x.id !== p.id);
      closeOverlay();
      toast(`已删除「${p.title}」`);
      nav("library", true);
    },
    plDesc() {
      S.plDescOpen = !S.plDescOpen;
      render();
    },
    plSort(el) {
      const p = L.playlist(S.plId);
      const opts =
        p.kind === "fav"
          ? ["最近收藏", "最多播放", "最近投稿"]
          : p.kind === "season"
            ? ["最近投稿", "最多播放", "最多收藏"]
            : ["最近投稿", "最多播放"];
      openMenu(
        opts.map(o => ["plSortSet", o, { data: ` data-key="${o}"`, checked: S.plSort === o }]),
        el,
        "排序",
      );
    },
    plSortSet(el) {
      S.plSort = el.dataset.key;
      closeOverlay();
      render();
    },
    plClearQ() {
      S.plQ = "";
      render();
    },
    tdDesc() {
      S.tdDescOpen = !S.tdDescOpen;
      render();
    },
    /* 本地音乐 */
    locDir(el) {
      S.locDir = el.dataset.key;
      render();
    },
    locClearQ() {
      S.locQ = "";
      render();
    },
    scan() {
      toast(L.toastText.scan());
    },
    addDir() {
      openModal({
        title: "添加音乐目录",
        desc: "选择要扫描的文件夹。lili 会读取其中的音频文件并加入本地音乐。",
        body: `<div class="form-row"><label>目录</label><div style="display:flex;gap:8px"><span class="field" style="flex:1;display:inline-flex;align-items:center">~/Music/现场录音</span>${L.btn("选择", "noop", { cls: "btn-sm" })}</div></div>`,
        actions:
          L.btn("取消", "closeModal", { cls: "btn-ghost" }) + L.btn("添加并扫描", "addDirYes", { cls: "btn-lamp" }),
      });
    },
    addDirYes() {
      closeOverlay();
      toast("已添加目录并开始扫描");
      render();
    },
    reveal(el) {
      closeOverlay();
      toast(L.toastText.reveal(tr(el.dataset.id)));
    },
    delLocal(el) {
      const t = tr(el.dataset.id);
      closeOverlay();
      confirm({
        title: `删除「${esc(t.t)}」？`,
        desc: "这会删除磁盘上的真实文件，删除后无法恢复。",
        yes: "删除文件",
        act: "delLocalYes",
        data: ` data-id="${t.id}"`,
        danger: true,
      });
    },
    delLocalYes(el) {
      const i = L.locals.findIndex(x => x.id === el.dataset.id);
      const t = L.locals[i];
      L.locals.splice(i, 1);
      S.queue = S.queue.filter(id => id !== t.id);
      S.pos = Math.min(S.pos, Math.max(0, S.queue.length - 1));
      closeOverlay();
      toast(L.toastText.delLocal(t));
      render();
    },
    locPickMode() {
      S.locPick = !S.locPick;
      S.locSel = [];
      render();
    },
    locPick(el) {
      const id = el.dataset.id;
      if (S.locSel.includes(id)) S.locSel = S.locSel.filter(x => x !== id);
      else S.locSel.push(id);
      render();
    },
    locPickMode() {
      S.locPick = !S.locPick;
      S.locSel = [];
      render();
    },
    locPick(el) {
      const id = el.dataset.id;
      if (S.locSel.includes(id)) S.locSel = S.locSel.filter(x => x !== id);
      else S.locSel.push(id);
      render();
    },
    delLocalSel() {
      confirm({
        title: `删除选中的 ${S.locSel.length} 个文件？`,
        desc: "这会删除磁盘上的真实文件，删除后无法恢复。",
        yes: "删除文件",
        act: "delLocalSelYes",
        danger: true,
      });
    },
    delLocalSelYes() {
      L.locals = L.locals.filter(x => !S.locSel.includes(x.id));
      S.queue = S.queue.filter(id => !S.locSel.includes(id));
      S.locSel = [];
      S.locPick = false;
      closeOverlay();
      toast("已删除选中的文件");
      render();
    },
    /* 下载 */
    dlTab(el) {
      S.dlTab = el.dataset.key;
      render();
    },
    openDir() {
      toast(L.toastText.openDir());
    },
    dlPauseAll() {
      L.downloads.forEach(d => d.state === "downloading" && (d.state = "downloadPaused"));
      toast(L.toastText.pauseAll());
      render();
    },
    dlRetryAll() {
      L.downloads.forEach(d => d.state === "failed" && ((d.state = "waiting"), (d.err = "")));
      toast(L.toastText.retryAll());
      render();
    },
    dlClearDone() {
      L.downloads = L.downloads.filter(d => d.state !== "completed");
      toast(L.toastText.clearDone());
      render();
    },
    dlClearRec() {
      confirm({
        title: "清空下载记录？",
        desc: "记录清空后，已下载的文件仍保留在下载目录里。",
        yes: "清空记录",
        act: "dlClearRecYes",
        danger: true,
      });
    },
    dlClearRecYes() {
      L.downloads = [];
      closeOverlay();
      toast(L.toastText.clearRec());
      render();
    },
    dlLocate(el) {
      const d = L.downloads.find(x => x.id === el.dataset.id);
      toast(`已在文件夹中显示 ${d.path}`);
    },
    dlPause(el) {
      const d = L.downloads.find(x => x.id === el.dataset.id);
      d.state = "downloadPaused";
      toast(`已暂停「${tr(d.t).t}」`);
      render();
    },
    dlResume(el) {
      const d = L.downloads.find(x => x.id === el.dataset.id);
      d.state = d.state === "mergePaused" ? "merging" : d.state === "convertPaused" ? "converting" : "downloading";
      toast(`继续下载「${tr(d.t).t}」`);
      render();
    },
    dlRetry(el) {
      const d = L.downloads.find(x => x.id === el.dataset.id);
      d.state = "waiting";
      d.err = "";
      d.pct = 0;
      toast(`已重试「${tr(d.t).t}」`);
      render();
    },
    dlDelete(el) {
      const d = L.downloads.find(x => x.id === el.dataset.id);
      const running = !["completed", "failed"].includes(d.state);
      if (running)
        return confirm({
          title: "删除进行中的任务？",
          desc: `「${esc(tr(d.t).t)}」还没有下载完成，删除后已下载的部分会被丢弃。`,
          yes: "删除任务",
          act: "dlDeleteYes",
          data: ` data-id="${d.id}"`,
          danger: true,
        });
      L.downloads = L.downloads.filter(x => x.id !== d.id);
      toast("已删除任务");
      render();
    },
    dlDeleteYes(el) {
      L.downloads = L.downloads.filter(x => x.id !== el.dataset.id);
      closeOverlay();
      toast("已删除任务");
      render();
    },
    /* 搜索 */
    sTab(el) {
      S.sTab = el.dataset.key;
      render();
    },
    sDemo() {
      S.sQ = "夏夜的风";
      render();
    },
    sLocal() {
      S.locQ = S.sQ;
      nav("local");
    },
    sSort(el) {
      openMenu(
        ["综合排序", "最多播放", "最新发布", "最多弹幕", "最多收藏"].map(o => [
          "sSortSet",
          o,
          { data: ` data-key="${o}"`, checked: S.sSort === o },
        ]),
        el,
        "排序",
      );
    },
    sSortSet(el) {
      S.sSort = el.dataset.key;
      closeOverlay();
      render();
    },
    sUserSort(el) {
      openMenu(
        ["默认排序", "粉丝最多", "粉丝最少", "等级最高", "等级最低"].map(o => [
          "sUserSortSet",
          o,
          { data: ` data-key="${o}"`, checked: S.sUserSort === o },
        ]),
        el,
        "排序",
      );
    },
    sUserSortSet(el) {
      S.sUserSort = el.dataset.key;
      closeOverlay();
      render();
    },
    sZone(el) {
      S.sZone = el.dataset.key;
      render();
    },
    /* 关注 / 动态 */
    fTab(el) {
      S.fTab = el.dataset.key;
      render();
    },
    fGroup(el) {
      S.fGroup = el.dataset.key;
      render();
    },
    fAuthor(el) {
      S.fAuthor = el.dataset.key;
      render();
    },
    fClearQ() {
      S.fQ = "";
      render();
    },
    follow(el) {
      if (needLogin()) return;
      const c = L.creator(el.dataset.id);
      c.followed = !c.followed;
      toast(c.followed ? L.toastText.follow(c) : L.toastText.unfollow(c));
      render();
    },
    creatorMenu(el) {
      const c = L.creator(el.dataset.id);
      openMenu(
        [
          ["groupSet", "设置分组", D(c.id, { icon: "users" })],
          ["follow", c.followed ? "取消关注" : "关注", D(c.id, { icon: "user", danger: c.followed })],
          ["sep"],
          ["openB", "在 B 站打开", { icon: "external" }],
        ],
        el,
      );
    },
    groupSet(el) {
      const c = L.creator(el.dataset.id);
      closeOverlay();
      openModal({
        title: `设置分组 · ${esc(c.name)}`,
        desc: "选择这位创作者所属的分组，可多选。",
        body: `<div class="fav-pick" role="group">${L.groups
          .slice(1)
          .map(
            g =>
              `<button class="fav-item" role="checkbox" aria-checked="${c.group === g.name}" data-act="favPick"><span class="box">${ic("check")}</span><span class="n">${g.name}</span><span class="sec-count num">${g.n}</span></button>`,
          )
          .join("")}</div>`,
        actions: L.btn("取消", "closeModal", { cls: "btn-ghost" }) + L.btn("保存", "groupSave", { cls: "btn-lamp" }),
      });
    },
    groupSave() {
      closeOverlay();
      toast(L.toastText.groupSaved());
    },
    groupNew() {
      openModal({
        title: "创建分组",
        body: `<div class="form-row"><label>分组名称</label><input class="field" placeholder="例如：合成器" aria-label="分组名称" /></div>`,
        actions: L.btn("取消", "closeModal", { cls: "btn-ghost" }) + L.btn("创建", "groupNewYes", { cls: "btn-lamp" }),
      });
    },
    groupNewYes() {
      const v = ($("#overlay .field") || {}).value || "新分组";
      L.groups.push({ id: "g" + Date.now(), name: v, n: 0 });
      closeOverlay();
      toast(L.toastText.groupCreated(v));
      render();
    },
    groupMenu(el) {
      const g = L.groups.find(x => x.id === el.dataset.id);
      openMenu(
        [
          ["groupRename", "修改分组名称", D(g.id, { icon: "settings" })],
          ["groupDelete", "删除分组", D(g.id, { icon: "trash", danger: true })],
        ],
        el,
        g.name,
      );
    },
    groupRename(el) {
      const g = L.groups.find(x => x.id === el.dataset.id);
      closeOverlay();
      openModal({
        title: "修改分组名称",
        body: `<div class="form-row"><label>分组名称</label><input class="field" value="${esc(g.name)}" aria-label="分组名称" /></div>`,
        actions:
          L.btn("取消", "closeModal", { cls: "btn-ghost" }) +
          L.btn("保存", "groupRenameYes", { data: ` data-id="${g.id}"`, cls: "btn-lamp" }),
      });
    },
    groupRenameYes(el) {
      const g = L.groups.find(x => x.id === el.dataset.id);
      g.name = ($("#overlay .field") || {}).value || g.name;
      closeOverlay();
      toast("分组名称已修改");
      render();
    },
    groupDelete(el) {
      const g = L.groups.find(x => x.id === el.dataset.id);
      closeOverlay();
      confirm({
        title: `删除分组「${esc(g.name)}」？`,
        desc: "分组里的创作者不会被取消关注，只是回到未分组。",
        yes: "删除分组",
        act: "groupDeleteYes",
        data: ` data-id="${g.id}"`,
        danger: true,
      });
    },
    groupDeleteYes(el) {
      const i = L.groups.findIndex(x => x.id === el.dataset.id);
      const g = L.groups[i];
      L.groups.splice(i, 1);
      S.fGroup = "g0";
      closeOverlay();
      toast(L.toastText.groupDeleted(g.name));
      render();
    },
    /* 历史 */
    hRange(el) {
      S.hRange = el.dataset.key;
      render();
    },
    histClearDate() {
      S.hRange = "全部时间";
      render();
    },
    hClearQ() {
      S.hQ = "";
      render();
    },
    histDel(el) {
      const t = tr(el.dataset.id);
      confirm({
        title: `删除「${esc(t.t)}」的历史记录？`,
        desc: "这条记录会同时从 B 站历史中删除。",
        yes: "删除",
        act: "histDelYes",
        data: ` data-id="${t.id}"`,
        danger: true,
      });
    },
    histDelYes(el) {
      S.hRemoved.push(el.dataset.id);
      closeOverlay();
      toast(L.toastText.delHistory(tr(el.dataset.id)));
      render();
    },
    histClear() {
      confirm({
        title: "清空 B 站历史？",
        desc: "你在 B 站的全部观看历史都会被清空，这个操作不能在 lili 里撤销。",
        yes: "清空历史",
        act: "histClearYes",
        danger: true,
      });
    },
    histClearYes() {
      L.history.length = 0;
      closeOverlay();
      toast(L.toastText.clearHistory());
      render();
    },
    /* 设置 */
    setTab(el) {
      S.setTab = el.dataset.key;
      render();
    },
    cfg(el) {
      const k = el.dataset.key;
      S.cfg[k] = k === "proxyType" ? el.dataset.key : !S.cfg[k];
      if (k === "proxyType")
        S.cfg.proxyType =
          el.textContent === "不使用"
            ? "none"
            : el.textContent === "HTTP"
              ? "http"
              : el.textContent === "SOCKS4"
                ? "s4"
                : "s5";
      if (k === "displayMode") {
        S.mode = S.cfg.displayMode;
        $("#demo-mode").value = S.mode;
      }
      render();
    },
    cfgSelect(el) {
      const k = el.dataset.key;
      const opts = {
        font: ["系统默认", "PingFang SC", "HarmonyOS Sans SC", "Noto Sans CJK SC"],
        close: ["隐藏到托盘", "直接退出"],
        quality: ["自动", "无损", "高品质", "中等", "低品质"],
      }[k];
      openMenu(
        opts.map(o => ["cfgSet", o, { data: ` data-key="${k}" data-val="${o}"`, checked: S.cfg[k] === o }]),
        el,
        "选择",
      );
    },
    cfgSet(el) {
      S.cfg[el.dataset.key] = el.dataset.val;
      closeOverlay();
      render();
    },
    libShow(el) {
      const n = el.dataset.key;
      S.cfg.libShow[n] = S.cfg.libShow[n] === false;
      render();
    },
    pick(el) {
      toast("已打开系统目录选择器");
    },
    keyEdit(el) {
      const name = el.closest("tr").querySelector("td").textContent;
      S.keyEdit = S.keyEdit === name ? null : name;
      S.keyConflict = false;
      render();
    },
    keysReset() {
      toast("快捷键已恢复默认");
    },
    checkUpdate() {
      toast(L.toastText.update());
      setTimeout(() => toast("当前已是最新版本 2.0.5"), 1200);
    },
    exportCfg() {
      toast(L.toastText.exportCfg());
    },
    importCfg() {
      toast(L.toastText.importCfg());
    },
    proxyRevert() {
      S.proxyApplied = false;
      toast("已撤销未应用的修改");
      render();
    },
    proxyApply() {
      S.proxyApplied = true;
      toast(L.toastText.proxyApplied());
      render();
    },
    /* 账户 / 系统 */
    login: openLogin,
    loginTab(el) {
      loginTab = el.dataset.key;
      openLogin();
    },
    loginDone() {
      S.guest = false;
      S.state = "default";
      $("#demo-state").value = "default";
      closeOverlay();
      toast("登录成功");
      render();
    },
    logout() {
      closeOverlay();
      confirm({
        title: "退出登录？",
        desc: "退出后播放队列、设置和歌词缓存会保留，收藏夹和关注需要重新登录才能查看。",
        yes: "退出登录",
        act: "logoutYes",
        danger: true,
      });
    },
    logoutYes() {
      S.guest = true;
      closeOverlay();
      toast(L.toastText.logout());
      nav("discover", true);
    },
    account(el) {
      if (S.guest) return openLogin();
      openMenu(
        [
          ["go", "个人资料", { data: ' data-to="creator" data-id="c1"', icon: "user" }],
          ["refreshData", "刷新数据", { icon: "refresh" }],
          ["openB", "问题反馈", { icon: "external" }],
          ["sep"],
          ["logout", "退出登录", { icon: "logout", danger: true }],
        ],
        el,
        "lero · Lv5",
      );
    },
    more(el) {
      openMenu(
        MORE.map(([k, l, i]) => ["go", l, { data: ` data-to="${k}"`, icon: i }]),
        el,
        "更多",
      );
    },
    trayHide() {
      S.trayHidden = !S.trayHidden;
      toast(S.trayHidden ? "主界面已隐藏到托盘" : "主界面已显示");
      render();
    },
    quit() {
      confirm({
        title: "退出 lili？",
        desc: "播放会停止，队列和进度会在下次启动时恢复。",
        yes: "退出",
        act: "quitYes",
        danger: true,
      });
    },
    quitYes() {
      closeOverlay();
      toast("已退出 lili");
    },
    closeModal: closeOverlay,
    closeModalBack(e, el) {
      if (e.target === el) closeOverlay();
    },
  };
  A.like = function (el) {
    if (needLogin()) return;
    const id = el.dataset.id;
    S.likes[id] = !S.likes[id];
    toast(S.likes[id] ? "已点赞" : "已取消点赞");
    render();
  };
  A.plBatchVideo = A.plBatch;

  /* ── 路由 ───────────────────────────────────────────── */
  function nav(to, replace) {
    if (to === S.screen) return render();
    if (!replace) S.hist.push(S.screen);
    S.screen = to;
    if (to === "search" && !S.sQ) S.sQ = "夏夜的风";
    const ok = STATES[to] || ["default"];
    if (!ok.includes(S.state)) {
      S.state = "default";
      S.guest = false;
    }
    render();
  }
  L.nav = nav;

  /* ── 渲染 ───────────────────────────────────────────── */
  /* 页面 → 左轨入口。榜单、本地音乐、下载管理各自高亮自己的入口；搜索与创作者归到「发现音乐」。 */
  const RAIL_OF = {
    discover: "discover",
    chart: "chart",
    search: "discover",
    creator: "discover",
    library: "library",
    playlist: "library",
    local: "local",
    downloads: "downloads",
    follow: "more",
    history: "more",
    queue: "more",
    settings: "settings",
  };

  function renderRail() {
    const cur = RAIL_OF[S.screen] || "";
    const btn = ([k, l, i]) =>
      `<button class="rail-btn" data-act="go" data-to="${k}" ${cur === k ? 'aria-current="page"' : ""} title="${l}">${ic(i)}<span>${l}</span></button>`;
    const more = cur === "more";
    $("#rail").innerHTML = `
      <div class="rail-traffic" aria-hidden="true"><i></i><i></i><i></i></div>
      ${NAV.map(x => (x ? btn(x) : '<span class="rail-sep"></span>')).join("")}
      <span class="rail-sep"></span>
      <button class="rail-btn" data-act="more" aria-pressed="${more}" title="更多：播放队列、我的关注与动态、B站历史">${ic("more")}<span>更多</span></button>
      <span class="sp"></span>
      <button class="rail-btn" data-act="go" data-to="settings" ${cur === "settings" ? 'aria-current="page"' : ""} title="设置">${ic("settings")}<span>设置</span></button>
      <button class="rail-btn" data-act="account" title="${S.guest ? "登录" : "账户"}">${S.guest ? `<span class="avatar rail-avatar" style="--h:220;background:var(--ink-3);color:var(--paper-3)">${ic("login")}</span>` : L.avatar("lero", 28, "rail-avatar")}</button>`;
  }

  function render() {
    const sc = L.screens[S.screen];
    const win = $("#win");
    win.setAttribute("data-lights", S.lights);
    win.classList.toggle("is-work", S.lights === "work");
    win.dataset.screen = S.screen;
    renderRail();

    const scroll = $(".browse-scroll");
    const keep = scroll && scroll.dataset.screen === S.screen ? scroll.scrollTop : 0;
    const focusId = document.activeElement && document.activeElement.id;
    const sel = document.activeElement && document.activeElement.selectionStart;

    if (sc.standalone) {
      $("#browse").innerHTML = "";
      $("#stage").innerHTML = "";
      $("#strip").innerHTML = "";
      if (!overlay) $("#overlay").innerHTML = sc.render(S.state, S.mode);
    } else {
      if (overlay && overlay.type === "standalone") overlay = null;
      $("#overlay").innerHTML = overlay ? overlay.html : "";
      $("#browse").innerHTML = sc.render(S.state, S.mode);
      const s2 = $(".browse-scroll");
      if (s2) {
        s2.dataset.screen = S.screen;
        s2.scrollTop = keep;
      }
      L.renderStage();
    }
    if (focusId && focusId !== "q") {
      const f = document.getElementById(focusId);
      if (f && f !== document.activeElement) {
        f.focus({ preventScroll: true });
        if (sel != null && f.setSelectionRange) f.setSelectionRange(sel, sel);
      }
    }
    syncDemo();
  }
  L.render = render;

  function syncDemo() {
    const ok = STATES[S.screen] || ["default"];
    const sel = $("#demo-state");
    [...sel.options].forEach(o => (o.disabled = !ok.includes(o.value)));
    if (!ok.includes(S.state)) {
      S.state = "default";
      S.guest = false;
      sel.value = "default";
    }
    sel.value = S.state;
    $("#demo-screen").value = S.screen;
    $("#demo-mode").value = S.mode;
    $("#demo-lights").value = S.lights;
    document.body.classList.toggle("is-guest", S.guest);
  }

  /* ── 搜索框：建议与历史 ─────────────────────────────── */
  function searchPop(q) {
    const pop = $("#search-pop");
    if (!pop) return;
    const S2 = L.S;
    const typing = q.trim().length > 0;
    const sug = typing ? L.suggest.filter(s => s.includes(q.trim())).slice(0, 6) : [];
    const hist = !typing && S2.cfg.searchHistory ? L.searchHistory : [];
    let html = "";
    if (sug.length)
      html += `<div class="search-pop-h"><span>搜索建议</span></div>${sug.map(s => `<button class="search-pop-item" data-act="sWord" data-key="${esc(s)}">${ic("search")}<span>${esc(s)}</span></button>`).join("")}`;
    if (hist.length)
      html += `<div class="search-pop-h"><span>搜索历史</span><button class="link" data-act="sHistClear">清除全部</button></div>${hist.map(s => `<button class="search-pop-item" data-act="sWord" data-key="${esc(s)}">${ic("clock")}<span>${esc(s)}</span></button>`).join("")}`;
    if (typing && !sug.length) html += `<div class="search-pop-h"><span>按回车搜索「${esc(q.trim())}」</span></div>`;
    pop.innerHTML = html ? `<div class="search-pop">${html}</div>` : "";
  }
  function submitSearch(q) {
    q = q.trim();
    if (S.screen === "local") {
      S.locQ = q;
      return render();
    }
    if (S.screen === "playlist") {
      S.plQ = q;
      render();
      const f = $("#q");
      if (f) {
        f.focus();
        f.setSelectionRange(f.value.length, f.value.length);
      }
      return;
    }
    if (!q) return;
    S.sQ = q;
    S.sTab = "all";
    if (!L.searchHistory.includes(q)) L.searchHistory.unshift(q);
    L.searchHistory = L.searchHistory.slice(0, 10);
    nav("search");
  }
  A.sWord = el => {
    const q = $("#q");
    if (q) q.value = el.dataset.key;
    searchPop("");
    submitSearch(el.dataset.key);
  };
  A.sHistClear = () => {
    L.searchHistory.length = 0;
    searchPop("");
    toast("已清除搜索历史");
  };

  /* ── 事件 ───────────────────────────────────────────── */
  function onClick(e) {
    const el = e.target.closest("[data-act]");
    if (!el || el.disabled) return;
    const act = el.dataset.act;
    if (act === "seek") return A.seek(el, e);
    const fn = A[act];
    if (!fn) return;
    e.preventDefault();
    e.stopPropagation();
    fn(el, e);
  }

  function onDbl(e) {
    const row = e.target.closest("#browse [data-preview]");
    if (!row || e.target.closest("[data-act]")) return;
    play(row.dataset.preview);
  }

  function onInput(e) {
    const t = e.target;
    if (t.id === "q") return searchPop(t.value);
    if (t.id === "vol") {
      S.vol = +t.value;
      S.muted = S.vol === 0;
      const v = $("#volv");
      if (v) v.textContent = S.vol + "%";
      return;
    }
    const map = { fq: "fQ", hq: "hQ", crq: "crQ", partq: "partQ" };
    if (map[t.id]) {
      S[map[t.id]] = t.value;
      return render();
    }
    if (t.dataset.cfg) {
      S.cfg[t.dataset.cfg] = t.value;
    }
  }

  function onKey(e) {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if (e.key === "Escape") {
      if (overlay) return closeOverlay();
      if (typing) e.target.blur();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      const q = $("#q");
      if (q) q.focus();
      return;
    }
    if (typing) {
      if (e.key === "Enter" && e.target.id === "q") {
        searchPop("");
        e.target.blur();
        submitSearch(e.target.value);
      }
      return;
    }
    if (e.key.toLowerCase() === "h") document.body.classList.toggle("hide-demo");
    if (e.key === " ") {
      e.preventDefault();
      toggle();
    }
  }

  /* 进度计时：只更新进度条与歌词高亮，不整块重绘 */
  let lastLyric = -2;
  function tick(force) {
    const t = L.cur();
    if (!t) return;
    if (S.playing && !force) S.time += S.speed;
    if (S.time >= t.d) return skipNext();
    const pct = Math.min(1, S.time / t.d) * 100;
    document.querySelectorAll("#stage .stage-prog .bar i, .mini-prog .bar i").forEach(i => (i.style.width = pct + "%"));
    document.querySelectorAll("#stage .stage-prog .bar b, .mini-prog .bar b").forEach(i => (i.style.left = pct + "%"));
    const times = document.querySelectorAll("#stage .stage-prog .num, .mini-prog .num");
    if (times[0]) times[0].textContent = L.fmt(S.time);
    const sp = $(".strip-prog i");
    if (sp) sp.style.height = pct + "%";
    const idx = L.lyricIndex(t, S.time);
    if (idx !== lastLyric || force) {
      lastLyric = idx;
      const sc = document.querySelector('#stage .panel-scroll[data-panel="lyrics"]');
      if (sc) {
        sc.querySelectorAll(".lyric").forEach((n, i) => n.classList.toggle("on", i === idx));
        L.scrollLyric();
      }
    }
  }
  L.tick = tick;

  /* ── 启动 ───────────────────────────────────────────── */
  function boot() {
    const scr = $("#demo-screen");
    const groups = {};
    Object.entries(L.screens).forEach(([k, v]) => {
      (groups[v.group] = groups[v.group] || []).push([k, v.label]);
    });
    scr.innerHTML = Object.entries(groups)
      .map(
        ([g, items]) =>
          `<optgroup label="${g}">${items.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</optgroup>`,
      )
      .join("");

    scr.addEventListener("change", () => {
      overlay = null;
      nav(scr.value, true);
    });
    $("#demo-state").addEventListener("change", e => {
      S.state = e.target.value;
      S.guest = S.state === "guest";
      overlay = null;
      render();
    });
    $("#demo-mode").addEventListener("change", e => {
      S.mode = e.target.value;
      S.cfg.displayMode = S.mode;
      render();
    });
    $("#demo-lights").addEventListener("change", e => {
      S.lights = e.target.value;
      render();
    });
    $("#demo-size").addEventListener("change", e => {
      const v = e.target.value;
      document.documentElement.style.setProperty("--win-w", (v === "narrow" ? 860 : +v) + "px");
      fit();
    });
    function fit() {
      const f = $("#frame").getBoundingClientRect();
      const w = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--win-w"));
      const k = Math.min(1, (f.width - 32) / w, (f.height - 32) / 800);
      document.documentElement.style.setProperty("--fit", Math.max(0.3, k).toFixed(3));
    }
    window.addEventListener("resize", fit);
    fit();

    $("#win").addEventListener("click", onClick);
    $("#win").addEventListener("dblclick", onDbl);
    $("#win").addEventListener("input", onInput);
    $("#browse").addEventListener("contextmenu", e => {
      const row = e.target.closest("[data-preview]");
      if (!row) return;
      e.preventDefault();
      const kind = row.classList.contains("is-invalid")
        ? "invalid"
        : row.dataset.id.startsWith("l")
          ? "local"
          : "online";
      trackMenu(row.dataset.preview, kind, { x: e.clientX, y: e.clientY }, row.dataset.own === "1");
    });
    $("#win").addEventListener("focusin", e => {
      if (e.target.id === "q") searchPop(e.target.value);
    });
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", e => {
      if (overlay && overlay.type === "menu" && !e.target.closest(".menu") && !e.target.closest("[data-act]"))
        closeOverlay();
      if (!e.target.closest(".search")) {
        const pop = $("#search-pop");
        if (pop) pop.innerHTML = "";
      }
    });

    render();
    setInterval(() => S.playing && !L.screens[S.screen].standalone && tick(), 1000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
