/* lili「场灯」原型 · 通用组件构造器（全部返回 HTML 字符串） */
(function () {
  const L = (window.LILI = window.LILI || {});
  const ic = L.ic;

  L.fmt = s => {
    s = Math.max(0, Math.round(s || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  };
  L.num = n => {
    if (n >= 100000000) return (n / 100000000).toFixed(1) + " 亿";
    if (n >= 10000) return (n / 10000).toFixed(1) + " 万";
    return String(n);
  };
  L.esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  L.cover = (t, cls, style) => {
    const h = Number.isFinite(t.h) ? t.h : 210;
    const h2 = Number.isFinite(t.h2) ? t.h2 : (h + 44) % 360;
    if (t.noCover) {
      return `<div class="cover cover-empty ${cls || ""}" style="${style || ""}" role="img" aria-label="${L.esc(t.t)}：无封面"><span>无封面</span></div>`;
    }
    return `<div class="cover ${cls || ""}" data-shape="${(t.seed || 0) % 4}" style="--h:${h};--h2:${h2};${style || ""}" role="img" aria-label="${L.esc(t.t)} 封面"></div>`;
  };

  L.avatar = (name, hue, cls, style) =>
    `<span class="avatar ${cls || ""}" style="--h:${hue};${style || ""}">${L.esc(name.slice(0, 1))}</span>`;

  L.btn = (label, act, o) => {
    o = o || {};
    return `<button class="btn ${o.cls || ""}" data-act="${act}"${o.data || ""}${o.disabled ? " disabled" : ""}${o.title ? ` title="${o.title}" aria-label="${o.title}"` : ""}>${o.icon ? ic(o.icon) : ""}${label ? `<span>${label}</span>` : ""}</button>`;
  };
  L.ib = (icon, act, o) => {
    o = o || {};
    return `<button class="ib ${o.cls || ""}" data-act="${act}"${o.data || ""}${o.title ? ` title="${o.title}" aria-label="${o.title}"` : ""}${o.on ? ' aria-pressed="true"' : ""}>${ic(icon)}</button>`;
  };
  L.tag = (text, cls) => `<span class="tag ${cls || ""}">${text}</span>`;
  L.tabs = (items, active, act) =>
    `<div class="tabs" role="tablist">${items.map(([k, label, cnt]) => `<button class="tab" role="tab" aria-selected="${k === active}" data-act="${act || "tab"}" data-key="${k}"><span>${label}</span>${cnt != null ? `<span class="cnt num">${cnt}</span>` : ""}</button>`).join("")}</div>`;
  L.seg = (items, active, act, data) =>
    `<div class="seg" role="group">${items.map(([k, label]) => `<button aria-pressed="${k === active}" data-act="${act}" data-key="${k}"${data || ""}>${label}</button>`).join("")}</div>`;
  L.chip = (label, active, act, key, cnt) =>
    `<button class="chip" aria-pressed="${!!active}" data-act="${act}" data-key="${key}"><span>${label}</span>${cnt != null ? `<span class="cnt num">${cnt}</span>` : ""}</button>`;
  L.sw = (on, act, key) =>
    `<button class="switch" role="switch" aria-checked="${!!on}" data-act="${act}" data-key="${key}" aria-label="${key}"></button>`;
  L.select = (label, act, key) =>
    `<button class="select" data-act="${act}" data-key="${key}"><span>${label}</span>${ic("down")}</button>`;

  /* ── 状态块 ─────────────────────────────────────────── */
  L.state = (kind, c) => {
    c = c || {};
    if (kind === "loading") return L.skeleton(c);
    const icon = { empty: c.icon || "inbox", error: "alert", guest: "lock" }[kind] || "info";
    return `<div class="state" data-state="${kind}">
      <div class="state-ic">${ic(icon)}</div>
      <h3 class="state-title">${c.title || ""}</h3>
      <p class="state-desc">${c.desc || ""}</p>
      <div class="state-actions">${c.actions || ""}</div>
    </div>`;
  };
  L.skeleton = c => {
    if (c && c.kind === "tiles") {
      return `<div class="tiles" aria-busy="true" aria-label="加载中">${Array.from({ length: 10 }, () => `<div class="tile"><div class="sk" style="aspect-ratio:1;border-radius:var(--r-frame)"></div><div class="sk" style="height:12px;width:70%;margin-top:10px"></div><div class="sk" style="height:10px;width:40%;margin-top:8px"></div></div>`).join("")}</div>`;
    }
    if (c && c.kind === "hero") {
      return `<div class="sk" style="height:220px;border-radius:var(--r-frame)" aria-busy="true" aria-label="加载中"></div>
        <div class="sec"><div class="sk" style="height:14px;width:120px;margin-bottom:14px"></div>${L.skeleton({ n: 4 })}</div>`;
    }
    return `<div aria-busy="true" aria-label="加载中">${Array.from({ length: (c && c.n) || 8 }, () => `<div class="sk-row"><i class="sk" style="width:14px;height:10px"></i><i class="sk sq"></i><span class="two"><i class="sk"></i><i class="sk"></i></span><i class="sk" style="width:32px"></i></div>`).join("")}</div>`;
  };
  L.guestBar = (text, act) =>
    `<div class="guest-bar">${ic("lock")}<span>${text}</span>${L.btn("登录", act || "login", { cls: "btn-sm" })}</div>`;
  L.errActions = () => L.btn("重新加载", "retry", { cls: "btn-lamp", icon: "refresh" });

  /* ── 列表行 ─────────────────────────────────────────── */
  const rowActions = (t, o) => {
    if (o.actions === false) return "";
    const bad = !!(o.invalid || t.invalid);
    const local = t.src === "local";
    const md = o.menuData || "";
    if (bad)
      return `<div class="row-actions">${L.ib("more", "menu", { data: ` data-id="${t.id}" data-kind="invalid"${md}`, title: "更多" })}</div>`;
    const items = [];
    items.push(L.ib("next", "playNext", { data: ` data-id="${t.id}"`, title: "下一首播放" }));
    items.push(L.ib("queue", "enqueue", { data: ` data-id="${t.id}"`, title: "加入队列" }));
    if (!local && o.fav !== false)
      items.push(L.ib("heart", "fav", { data: ` data-id="${t.id}"`, title: "收藏到收藏夹" }));
    if (!local && o.dl !== false) items.push(L.ib("download", "dl", { data: ` data-id="${t.id}"`, title: "下载音频" }));
    items.push(
      L.ib("more", "menu", {
        data: ` data-id="${t.id}" data-kind="${local ? "local" : "online"}"${md}`,
        title: "更多",
      }),
    );
    return `<div class="row-actions">${items.join("")}</div>`;
  };

  L.row = (t, o) => {
    o = o || {};
    const bad = !!(o.invalid || t.invalid);
    const cur = !bad && o.currentId === t.id;
    const playing = cur && L.S && L.S.playing;
    const idx = o.idx != null ? o.idx : "";
    const cols = (o.cols || [])
      .map(c => `<div class="row-col ${c.cls || ""}" style="${c.w ? `width:${c.w}px` : ""}">${c.html}</div>`)
      .join("");
    const tags = (o.tags || []).join("");
    const sub = o.sub != null ? o.sub : `${L.esc(t.c)}${t.parts > 1 ? ` · ${t.parts} 个分P` : ""}`;
    const dur = o.dur != null ? o.dur : L.fmt(t.d);
    const lead =
      o.lead != null
        ? o.lead
        : cur
          ? `<span class="eq ${playing ? "" : "paused"}" aria-label="正在播放"><i></i><i></i><i></i></span>`
          : `<span class="row-idx num">${bad ? "—" : idx}</span>`;
    const playBtn = bad
      ? ""
      : `<button class="row-play" data-act="play" data-id="${t.id}" aria-label="${cur && playing ? "暂停" : "播放"} ${L.esc(t.t)}">${ic(cur && playing ? "pause" : "play")}</button>`;
    return `<div class="row ${cols ? "" : "no-cols "}${cur ? "is-current" : ""} ${bad ? "is-invalid" : ""}" data-id="${t.id}" data-preview="${t.id}" tabindex="0">
      <div class="row-lead">${lead}${playBtn}</div>
      ${o.cover === false ? "" : L.cover(t, "row-cover")}
      <div class="row-main">
        <div class="row-title"><span class="t">${L.esc(t.t)}</span><span class="by">${L.esc(t.c)}</span>${tags}</div>
        ${o.sub === false ? "" : `<div class="row-sub">${sub}</div>`}
      </div>
      ${cols}
      ${rowActions(t, o)}
      <div class="row-dur num">${dur}</div>
    </div>`;
  };

  L.rows = (list, o) => {
    o = o || {};
    const cls = o.compact ? "rows compact" : "rows";
    const h = o.head || [];
    const lead = h[0] || "#";
    const main = h[1] || "曲目";
    const cols = h.length > 2 ? h.slice(2, -1) : [];
    const dur = h.length > 2 ? h[h.length - 1] : "时长";
    const head = o.head
      ? `<div class="row-head ${cols.length ? "" : "no-cols"}"><span>${lead}</span>${o.cover === false ? "" : "<span></span>"}<span>${main}</span>${cols.map(x => `<span>${x}</span>`).join("")}<span></span><span>${dur}</span></div>`
      : "";
    // cols 可以是数组（每行相同），也可以是 (曲目, 序号) => 数组（每行不同）
    const rowCols = typeof o.cols === "function" ? o.cols : () => o.cols;
    return `<div class="${cls}">${head}${list.map((t, i) => L.row(t, Object.assign({}, o, { idx: i + 1, cols: rowCols(t, i) }))).join("")}</div>`;
  };

  L.tile = (t, o) => {
    o = o || {};
    const cur = o.currentId === t.id;
    const playing = cur && L.S && L.S.playing;
    return `<div class="tile ${cur ? "is-current" : ""}" data-preview="${t.id}" tabindex="0">
      <div class="tile-cover">${L.cover(t)}
        <button class="tile-play" data-act="play" data-id="${t.id}" aria-label="${cur && playing ? "暂停" : "播放"} ${L.esc(t.t)}">${ic(cur && playing ? "pause" : "play")}</button>
      </div>
      <div class="tile-title">${L.esc(t.t)}</div>
      <div class="tile-sub">${o.sub != null ? o.sub : L.esc(t.c)}</div>
    </div>`;
  };
  L.tiles = (list, o) => `<div class="tiles">${list.map(t => L.tile(t, o)).join("")}</div>`;

  /* ── 顶栏与页头 ─────────────────────────────────────── */
  L.topbar = o => {
    o = o || {};
    return `<header class="topbar">
      <button class="nav-btn" data-act="back" ${L.S && L.S.hist.length ? "" : "disabled"} aria-label="后退">${ic("back")}</button>
      <div class="search">
        ${ic("search")}
        <input class="search-in" id="q" type="search" autocomplete="off" placeholder="${o.placeholder || "搜索音乐视频或创作者"}" value="${L.esc(o.q || "")}" aria-label="搜索" />
        <kbd>⌘K</kbd>
        <div id="search-pop"></div>
      </div>
      <span class="sp"></span>
      ${L.S && L.S.updateAvail ? `<button class="chip" data-act="update" title="查看更新内容">${ic("up")}<span>有新版本</span></button>` : ""}
      ${o.extra || ""}
    </header>`;
  };
  L.pageHead = o => `<div class="page-head">
    <h1 class="page-title">${o.title}</h1>
    ${o.sub ? `<p class="page-sub">${o.sub}</p>` : ""}
    ${o.actions ? `<div class="page-actions">${o.actions}</div>` : ""}
  </div>`;

  /* ── 菜单 ───────────────────────────────────────────── */
  L.menu = (items, o) => {
    o = o || {};
    return `<div class="menu" role="menu" style="${o.style || ""}">${o.label ? `<div class="menu-label">${o.label}</div>` : ""}${items
      .map(it => {
        if (it[0] === "sep") return `<div class="menu-sep"></div>`;
        const [act, label, opt] = it;
        return `<button class="menu-item ${opt && opt.danger ? "danger" : ""}" role="menuitem" data-act="${act}"${opt && opt.data ? opt.data : ""}${opt && opt.disabled ? " disabled" : ""}>${opt && opt.checked ? `<span class="chk">${ic("check")}</span>` : opt && opt.icon ? ic(opt.icon) : ""}<span>${label}</span></button>`;
      })
      .join("")}</div>`;
  };

  L.modal =
    o => `<div class="modal-back" data-act="closeModalBack"><div class="modal" role="dialog" aria-modal="true" aria-label="${o.title}">
    <h2 class="modal-title">${o.title}</h2>
    ${o.desc ? `<p class="modal-desc">${o.desc}</p>` : ""}
    ${o.body || ""}
    <div class="modal-actions">${o.actions || ""}</div>
  </div></div>`;

  /* 通用文案：动作名在按钮、菜单、提示里保持一致 */
  L.toastText = {
    play: t => `正在播放「${t.t}」`,
    next: t => `「${t.t}」将在下一首播放`,
    enqueue: t => `「${t.t}」已加入队列`,
    fav: t => `选择收藏夹以收藏「${t.t}」`,
    dl: t => `已创建下载任务「${t.t}」`,
    dlvideo: t => `已创建视频下载任务「${t.t}」`,
    remove: t => `已从队列移除「${t.t}」`,
    clear: () => "队列已清空",
    copied: () => "已复制 BV 号",
    reveal: t => `已在文件夹中显示「${t.t}」`,
    delLocal: t => `已从应用删除「${t.t}」`,
    delHistory: t => `已删除「${t.t}」的历史记录`,
    clearHistory: () => "已清空 B 站历史",
    follow: c => `已关注 ${c.name}`,
    unfollow: c => `已取消关注 ${c.name}`,
    like: () => "已点赞",
    groupSaved: () => "分组已保存",
    groupCreated: n => `已创建分组「${n}」`,
    groupDeleted: n => `已删除分组「${n}」`,
    scan: () => "重新扫描完成",
    openDir: () => "已打开下载目录",
    pauseAll: () => "已暂停全部任务",
    retryAll: () => "已重试全部失败任务",
    clearDone: () => "已清除已完成任务",
    clearRec: () => "已清空下载记录",
    update: () => "正在检查更新…",
    exportCfg: () => "配置已导出",
    importCfg: () => "配置已导入",
    proxyApplied: () => "代理设置已应用",
    logout: () => "已退出登录",
    refreshData: () => "数据已刷新",
    favTo: (t, f) => `「${t.t}」已收藏到「${f}」`,
  };
})();
