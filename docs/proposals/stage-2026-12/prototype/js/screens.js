/* lili「场灯」原型 · 页面：发现音乐 / 榜单 / 我的音乐 / 播放列表详情 / 曲目详情 / 本地音乐 / 下载管理 / 搜索 */
(function () {
  const L = (window.LILI = window.LILI || {});
  const ic = L.ic;
  const esc = L.esc;
  L.screens = L.screens || {};

  const modeView = (m, list, o) =>
    m === "grid" ? L.tiles(list, o) : L.rows(list, Object.assign({ compact: m === "compact" }, o));
  L.modeView = modeView;
  const isGrid = m => m === "grid";
  const viewSwitch = (m, act) =>
    `<div class="seg" role="group" aria-label="显示样式">${[
      ["list", "列表", "list"],
      ["grid", "网格", "grid"],
      ["compact", "紧凑", "rows"],
    ]
      .map(
        ([k, l, i]) =>
          `<button aria-pressed="${m === k}" data-act="${act || "setMode"}" data-key="${k}" title="${l}">${L.ic(i)}</button>`,
      )
      .join("")}</div>`;
  L.viewSwitch = viewSwitch;

  /* ── 发现音乐 ───────────────────────────────────────── */
  const hero = () => L.tracks[0];
  const fresh = () => L.tracks.slice(1, 13);
  const rec = () => L.tracks.slice(13, 25);

  L.screens.discover = {
    label: "发现音乐",
    group: "发现",
    render(st, m) {
      const S = L.S;
      const top = L.topbar({ extra: L.tag("B站音乐", "tag-solid") });
      if (st === "loading") return top + `<div class="browse-scroll">${L.state("loading", { kind: "hero" })}</div>`;
      if (st === "error")
        return (
          top +
          `<div class="browse-scroll">${L.state("error", { title: "发现音乐加载失败", desc: "没能连上 B 站音乐中心，检查网络后重试。", actions: L.errActions() })}</div>`
        );
      if (st === "empty")
        return (
          top +
          `<div class="browse-scroll">${L.state("empty", { icon: "compass", title: "今天还没有新内容", desc: "音乐中心暂时没有返回推荐曲目。去榜单或搜索看看。", actions: L.btn("看音乐榜单", "go", { data: ' data-to="chart"', cls: "btn-lamp" }) + L.btn("搜索", "focusSearch") })}</div>`
        );

      const h = hero();
      const guest = st === "guest" ? L.guestBar("未登录也能浏览和播放。登录后可以收藏曲目、管理播放列表。") : "";
      return (
        top +
        `<div class="browse-scroll">
        ${guest}
        <section class="hero" style="--h:${h.h}" data-preview="${h.id}">
          ${L.cover(h)}
          <div>
            <div class="hero-tag">${L.tag("新碟推荐", "tag-lamp")}${L.tag("B站音乐")}</div>
            <h1 class="hero-title">${esc(h.t)}</h1>
            <p class="hero-by"><button class="link" data-act="go" data-to="creator" data-id="${h.cid}">${esc(h.c)}</button> · ${L.fmt(h.d)}</p>
            <div class="hero-actions">
              ${L.btn("播放", "play", { data: ` data-id="${h.id}"`, cls: "btn-lamp", icon: "play" })}
              ${L.btn("下一首播放", "playNext", { data: ` data-id="${h.id}"`, icon: "next" })}
              ${L.btn("加入队列", "enqueue", { data: ` data-id="${h.id}"`, icon: "queue" })}
            </div>
          </div>
        </section>

        <section class="sec">
          <div class="sec-head"><h2 class="sec-title">新歌</h2><span class="sec-count num">${fresh().length} 首</span>
            <div class="sec-actions">${L.btn("播放全部", "playAll", { data: ' data-list="fresh"', cls: "btn-sm btn-ghost", icon: "play" })}</div></div>
          ${modeView(m, fresh(), { currentId: (L.cur() || {}).id })}
        </section>

        <section class="sec">
          <div class="sec-head"><h2 class="sec-title">综合推荐</h2><span class="sec-count num">${rec().length} 首</span>
            <div class="sec-actions">${L.btn("播放全部", "playAll", { data: ' data-list="rec"', cls: "btn-sm btn-ghost", icon: "play" })}</div></div>
          ${modeView(m, rec(), { currentId: (L.cur() || {}).id })}
        </section>
      </div>`
      );
    },
  };

  /* ── 音乐榜单 ───────────────────────────────────────── */
  L.screens.chart = {
    label: "音乐榜单",
    group: "发现",
    render(st, m) {
      const S = L.S;
      const top = L.topbar();
      const head = L.pageHead({
        title: "音乐榜单",
        sub: "B 站音乐综合榜，按热度排序。榜单每日更新，名次来自 B 站。",
        actions:
          L.btn("播放全部 20 首", "playAll", { data: ' data-list="chart"', cls: "btn-lamp", icon: "play" }) +
          `<span class="sp"></span>` +
          viewSwitch(m),
      });
      if (st === "loading") return top + `<div class="browse-scroll">${head}${L.state("loading", { n: 8 })}</div>`;
      if (st === "error")
        return (
          top +
          `<div class="browse-scroll">${head}${L.state("error", { title: "榜单加载失败", desc: "没能取到综合榜数据。", actions: L.errActions() })}</div>`
        );
      if (st === "empty")
        return (
          top +
          `<div class="browse-scroll">${head}${L.state("empty", { icon: "chart", title: "榜单暂时是空的", desc: "B 站还没有返回排行数据。", actions: L.btn("重新加载", "retry", { cls: "btn-lamp", icon: "refresh" }) })}</div>`
        );
      if (st === "guest") {
        // 未登录：榜单可看可播，仅收藏动作需要登录
        return (
          top +
          `<div class="browse-scroll">${head}${L.guestBar("未登录可以浏览和播放榜单。收藏曲目需要先登录。")}${L.chartRows(m, 20)}</div>`
        );
      }
      const n = S.chartN;
      return (
        top +
        `<div class="browse-scroll">${head}${L.chartRows(m, n)}
        <div class="load-more">${n >= 28 ? `<span class="sec-count num">已显示全部 ${n} 首</span>` : L.btn("加载更多", "chartMore", { icon: "down" })}</div>
      </div>`
      );
    },
  };
  L.chartRows = (m, n) => {
    const list = L.tracks.slice(0, n);
    if (isGrid(m)) return L.tiles(list, { currentId: (L.cur() || {}).id, sub: L.num(list[0].p) + " 次播放" });
    // 名次与播放量：前 3 名用灯黄衬线数字
    const html = L.rows(list, {
      compact: m === "compact",
      currentId: (L.cur() || {}).id,
      head: ["名次", "曲目", "播放量", "时长"],
      cols: t => [{ html: `<span class="num">${L.num(t.p)}</span>`, cls: "opt", w: 72 }],
    });
    return html.replace(
      /<span class="row-idx num">(\d+)<\/span>/g,
      (s, d) => `<span class="rank ${+d <= 3 ? "top" : ""}">${d}</span>`,
    );
  };

  /* ── 我的音乐 ───────────────────────────────────────── */
  const KIND = { fav: "收藏夹", season: "合集", series: "系列" };
  L.plCover = p => {
    const t = L.anyTrack(p.tracks[0] || "t1");
    // 列表封面色相按列表自身散开，避免同一页的瓦片连成一片同色
    return L.cover(
      Object.assign({}, t, { h: p.hue, seed: (p.hue + p.n) % 4, t: p.title, h2: (p.hue * 3 + 150) % 360 }),
    );
  };
  L.plTile = (p, o) => {
    o = o || {};
    const S = L.S;
    return `<div class="tile" data-act="go" data-to="playlist" data-id="${p.id}" tabindex="0" role="button" aria-label="${esc(p.title)}，${p.n} 首">
      <div class="tile-cover">${L.plCover(p)}<button class="tile-play" data-act="plPlay" data-id="${p.id}" aria-label="播放 ${esc(p.title)}">${ic("play")}</button></div>
      <div class="tile-title">${esc(p.title)}</div>
      <div class="tile-sub">${o.owner ? esc(p.owner) + " · " : ""}${KIND[p.kind]} · ${p.n} 首</div>
    </div>`;
  };

  L.screens.library = {
    label: "我的音乐",
    group: "我的音乐",
    render(st, m) {
      const S = L.S;
      const top = L.topbar();
      if (st === "guest")
        return (
          top +
          `<div class="browse-scroll">${L.state("guest", { title: "登录后查看我的音乐", desc: "你创建的收藏夹、合集和系列会以播放列表的形式出现在这里。", actions: L.btn("登录", "login", { cls: "btn-lamp", icon: "login" }) })}</div>`
        );
      if (st === "expired")
        return (
          top +
          `<div class="browse-scroll">${L.state("error", { title: "登录已失效", desc: "B 站账户的登录状态已过期，收藏夹暂时无法读取。", actions: L.btn("重新登录", "login", { cls: "btn-lamp", icon: "login" }) + L.btn("重新加载", "retry") })}</div>`
        );
      if (st === "loading")
        return (
          top +
          `<div class="browse-scroll">${L.pageHead({ title: "我的音乐" })}${L.state("loading", { kind: "tiles" })}</div>`
        );
      if (st === "error")
        return (
          top +
          `<div class="browse-scroll">${L.pageHead({ title: "我的音乐" })}${L.state("error", { title: "音乐库加载失败", desc: "没能读取你的收藏夹。登录状态可能已失效。", actions: L.errActions() + L.btn("重新登录", "login") })}</div>`
        );

      const isHidden = p => S.cfg.libShow[p.title] === false;
      const nHidden = [...L.playlists.created, ...L.playlists.followed].filter(isHidden).length;
      const created = L.playlists.created.filter(p => !isHidden(p));
      const followed = L.playlists.followed.filter(p => !isHidden(p));
      const list = S.libTab === "created" ? created : followed;
      const other = S.libTab === "created" ? followed : created;
      const count = created.length + followed.length;

      const head = L.pageHead({
        title: "我的音乐",
        sub: `${count} 个播放列表 · 本地音乐与下载在左轨单独进入`,
        actions:
          L.btn("全部播放", "playAll", { data: ` data-list="lib-${S.libTab}"`, cls: "btn-lamp", icon: "play" }) +
          L.btn("随机播放", "shuffleAll", { data: ` data-list="lib-${S.libTab}"`, icon: "shuffle" }) +
          `<span class="sp"></span>` +
          L.btn("刷新数据", "refreshData", { cls: "btn-ghost btn-sm", icon: "refresh" }),
      });
      const tabs = L.tabs(
        [
          ["created", "我创建的", created.length],
          ["followed", "我追的", followed.length],
        ],
        S.libTab,
        "libTab",
      );

      if (st === "empty" || !list.length) {
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}${L.state("empty", {
            icon: "library",
            title: S.libTab === "created" ? "还没有创建播放列表" : "还没有追别人的播放列表",
            desc:
              S.libTab === "created"
                ? "在 B 站收藏曲目时会自动进入默认收藏夹。也可以在播放列表详情里新建。"
                : "在别人的收藏夹或合集页点「收藏」，它就会出现在这里。",
            actions:
              (other.length
                ? L.btn(`去看「${S.libTab === "created" ? "我追的" : "我创建的"}」`, "libTab", {
                    data: ` data-key="${S.libTab === "created" ? "followed" : "created"}"`,
                    cls: "btn-lamp",
                  })
                : "") + L.btn("去发现音乐", "go", { data: ' data-to="discover"' }),
          })}</div>`
        );
      }
      return (
        top +
        `<div class="browse-scroll">${head}${tabs}
        <div class="tiles">${list.map(p => L.plTile(p, { owner: S.libTab === "followed" })).join("")}</div>
        ${nHidden ? `<p class="sec-count" style="margin-top:20px">已隐藏 ${nHidden} 个播放列表 · 在「设置 → 常规 → 我的音乐显示」中恢复</p>` : ""}
      </div>`
      );
    },
  };

  /* ── 播放列表详情（收藏夹 / 合集 / 系列 共用） ───────── */
  L.screens.playlist = {
    label: "播放列表详情",
    group: "我的音乐",
    render(st, m) {
      const S = L.S;
      const p = L.playlist(S.plId);
      const top = L.topbar({ placeholder: "搜索收藏夹与合集", q: S.plQ });
      const head = `
        <div class="pl-head">
          <div class="pl-cover-wrap">${L.plCover(p)}${p.kind === "fav" && st !== "guest" ? `<button class="pl-cover-edit" data-act="plEdit" data-id="${p.id}">修改封面</button>` : ""}</div>
          <div>
            <h1 class="pl-title">${esc(p.title)}</h1>
            <div class="pl-meta">
              ${L.tag(KIND[p.kind])}${L.tag(p.pub)}${L.tag(`${p.tracks.length} 首`)}
              <span class="avatar" style="--h:${p.hue};width:20px;height:20px;font-size:11px">${esc(p.owner.slice(0, 1))}</span>
              <button class="link" data-act="go" data-to="creator" data-id="c1">${esc(p.owner)}</button>
            </div>
            <p class="pl-desc ${S.plDescOpen ? "open" : ""}">${esc(p.desc)} <button class="link" data-act="plDesc">${S.plDescOpen ? "收起" : "展开全文"}</button></p>
            <div class="page-actions">
              ${L.btn("播放全部", "plPlay", { data: ` data-id="${p.id}"`, cls: "btn-lamp", icon: "play" })}
              ${L.btn("添加到播放列表", "plQueue", { data: ` data-id="${p.id}"`, icon: "queue" })}
              ${p.kind === "series" || S.plId === "p1" ? "" : L.btn(S.plFav ? "已收藏" : "收藏", "plFav", { data: ` data-id="${p.id}"`, icon: "heart" })}
              ${L.btn("更多", "plMore", { data: ` data-id="${p.id}" data-anchor="1"`, icon: "more" })}
            </div>
          </div>
        </div>`;
      const tools = `<div class="inline-tools">
        ${S.plQ ? `<button class="chip" data-act="plClearQ" title="清除筛选">${ic("filter")}<span>筛选：${esc(S.plQ)}</span>${ic("close")}</button>` : ""}
        ${L.select(S.plSort, "plSort", "plSort")}
        <span class="sp"></span>
        ${L.btn("批量下载", "plBatch", { data: ` data-id="${p.id}"`, cls: "btn-sm", icon: "download" })}
        ${viewSwitch(m)}
      </div>`;

      if (st === "loading") return top + `<div class="browse-scroll">${L.state("loading", { n: 6 })}</div>`;
      if (st === "error")
        return (
          top +
          `<div class="browse-scroll">${head}${L.state("error", { title: "播放列表读取失败", desc: "这个列表可能已被删除或设为私密。", actions: L.errActions() })}</div>`
        );
      if (st === "guest")
        return (
          top +
          `<div class="browse-scroll">${L.state("guest", { title: "登录后查看这个播放列表", desc: "收藏夹、合集和系列来自你的 B 站账户。", actions: L.btn("登录", "login", { cls: "btn-lamp", icon: "login" }) })}</div>`
        );
      if (st === "expired")
        return (
          top +
          `<div class="browse-scroll">${L.state("error", { title: "登录已失效", desc: "这个播放列表来自你的 B 站账户，登录状态过期后无法读取。", actions: L.btn("重新登录", "login", { cls: "btn-lamp", icon: "login" }) + L.btn("重新加载", "retry") })}</div>`
        );

      let list = p.tracks.map(id => L.anyTrack(id));
      if (S.plSort === "最多播放") list = list.slice().sort((a, b) => (b.p || 0) - (a.p || 0));
      if (S.plSort === "最近投稿") list = list.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
      if (S.plQ) list = list.filter(t => t.t.includes(S.plQ) || t.c.includes(S.plQ));
      if (st === "empty" || !list.length) {
        return (
          top +
          `<div class="browse-scroll">${head}${tools}${L.state("empty", {
            icon: "library",
            title: S.plQ ? "没有匹配的曲目" : "这个播放列表是空的",
            desc: S.plQ ? `「${esc(S.plQ)}」在列表里没有结果。` : "在 B 站把曲目收藏到这个收藏夹，它们会出现在这里。",
            actions: S.plQ
              ? L.btn("清除搜索", "plClearQ", { cls: "btn-lamp" })
              : L.btn("去发现音乐", "go", { data: ' data-to="discover"', cls: "btn-lamp" }),
          })}</div>`
        );
      }
      // 自建收藏夹里可能有失效条目
      const invalid = p.kind === "fav" && !S.plQ ? [Object.assign({}, L.track("t5"), { invalid: true })] : [];
      const merged = list.concat(invalid);
      const own = p.kind === "fav" && ["p1", "p2", "p3"].includes(p.id);
      const o = { currentId: (L.cur() || {}).id, menuData: own ? ' data-own="1"' : "" };
      return (
        top +
        `<div class="browse-scroll">${head}${tools}
        ${isGrid(m) ? L.tiles(merged, o) : L.rows(merged, Object.assign({ compact: m === "compact", head: ["#", "曲目", "时长"] }, o))}
        ${invalid.length ? `<p class="sec-count" style="margin-top:14px">${invalid.length} 个条目已失效，只能在 B 站打开。「更多 → 清除失效内容」可一次清理。</p>` : ""}
      </div>`
      );
    },
  };

  /* ── 曲目详情 ───────────────────────────────────────── */
  L.screens.track = {
    label: "曲目详情",
    group: "发现",
    render(st, m) {
      const S = L.S;
      const t = L.track(S.trId);
      const top = L.topbar();
      if (st === "loading") return top + `<div class="browse-scroll">${L.state("loading", { n: 5 })}</div>`;
      if (st === "error")
        return (
          top +
          `<div class="browse-scroll">${L.state("error", { title: "曲目信息加载失败", desc: "这个曲目可能已被删除或设为不可见。", actions: L.errActions() + L.btn("在 B 站打开", "openB", { data: ` data-id="${t.id}"`, icon: "external" }) })}</div>`
        );
      if (st === "empty")
        return (
          top +
          `<div class="browse-scroll">${L.state("empty", { icon: "music", title: "找不到这个曲目", desc: "链接可能不完整。", actions: L.btn("去搜索", "focusSearch", { cls: "btn-lamp" }) })}</div>`
        );

      const cur = L.cur() && L.cur().id === t.id;
      const playing = cur && S.playing;
      const parts = t.parts > 1 ? t.partTitles : null;
      const guest = st === "guest" ? L.guestBar("未登录可以播放和下载。收藏需要先登录。") : "";
      return (
        top +
        `<div class="browse-scroll">
        ${guest}
        <div class="td-head">
          <div class="td-cover" data-preview="${t.id}">
            ${L.cover(t)}
            <button class="play" data-act="play" data-id="${t.id}" aria-label="${playing ? "暂停" : "播放"}">${ic(playing ? "pause" : "play")}</button>
            <span class="cover-dur num">${L.fmt(t.d)}</span>
          </div>
          <div>
            <h1 class="pl-title">${esc(t.t)}</h1>
            <div class="pl-meta">
              <span class="avatar" style="--h:${L.creator(t.cid).hue};width:22px;height:22px;font-size:11px">${esc(t.c.slice(0, 1))}</span>
              <button class="link" data-act="go" data-to="creator" data-id="${t.cid}">${esc(t.c)}</button>
              <span>·</span><span>${t.date || "2026-10-01"} 发布</span>${t.q === "lossless" ? L.tag("无损", "tag-lamp") : ""}
            </div>
            <div class="page-actions">
              ${L.btn(playing ? "暂停" : cur ? "继续播放" : "播放", "play", { data: ` data-id="${t.id}"`, cls: "btn-lamp", icon: playing ? "pause" : "play" })}
              ${L.btn("收藏", "fav", { data: ` data-id="${t.id}"`, icon: "heart" })}
              ${L.btn("下载音频", "dl", { data: ` data-id="${t.id}"`, icon: "download" })}
              ${L.btn("在 B 站打开", "openB", { data: ` data-id="${t.id}"`, icon: "external" })}
              ${L.btn("复制 BV 号", "copyBv", { data: ` data-id="${t.id}"`, cls: "btn-ghost btn-sm", icon: "copy" })}
            </div>
          </div>
        </div>

        <div class="stats">
          <div class="stat"><b class="num">${L.num(t.p)}</b><span>播放</span></div>
          <div class="stat"><b class="num">${L.num(t.dm || 1200)}</b><span>弹幕</span></div>
          <div class="stat"><b class="num">${L.num(t.fav || 3000)}</b><span>收藏</span></div>
          <div class="stat"><b class="num">${L.num(t.reply || 400)}</b><span>评论</span></div>
          <div class="stat"><b class="num">${L.num(t.likes || 5000)}</b><span>点赞</span></div>
          <div class="stat"><b class="num">${L.num(t.coins || 900)}</b><span>投币</span></div>
        </div>

        ${
          parts
            ? `<section class="sec"><div class="sec-head"><h2 class="sec-title">分P</h2><span class="sec-count num">${t.parts} 个</span>
          </div>
          <div class="parts">${parts.map((x, i) => `<div class="part-row ${cur && S.part === i ? "is-current" : ""}" data-act="part" data-n="${i}" data-id="${t.id}" tabindex="0" role="button"><span class="n num">${i + 1}</span><span class="t">${esc(x)}</span><span class="d num">${L.fmt(Math.round(t.d / t.parts))}</span></div>`).join("")}</div>
        </section>`
            : ""
        }

        <section class="sec"><div class="sec-head"><h2 class="sec-title">简介</h2></div>
          <p class="td-desc ${S.tdDescOpen ? "" : "fold"}">${esc(t.t)}，收录于 ${t.date || "2026 年"} 的录音。\n录音 / 混音：${esc(t.c)}\n如果你喜欢这首，可以在 B 站给原作者点赞支持。</p>
          <button class="link" data-act="tdDesc" style="margin-top:6px">${S.tdDescOpen ? "收起" : "展开全文"}</button>
        </section>

        <section class="sec"><div class="sec-head"><h2 class="sec-title">视频信息</h2></div>
          <dl class="kv">
            <dt>分区</dt><dd>${t.zone || "音乐 · 原创音乐"}</dd>
            <dt>发布时间</dt><dd class="num">${t.date || "2026-10-01"}</dd>
            <dt>时长</dt><dd class="num">${L.fmt(t.d)}</dd>
            <dt>分P 数</dt><dd class="num">${t.parts}</dd>
            <dt>分辨率</dt><dd>${t.res || "1080P"}</dd>
            <dt>版权</dt><dd>未经作者授权，禁止转载</dd>
            <dt>BV 号</dt><dd><button class="link num" data-act="copyBv" data-id="${t.id}">${t.bv}</button> ${L.ib("copy", "copyBv", { data: ` data-id="${t.id}"`, title: "复制 BV 号", cls: "btn-sm" })}</dd>
          </dl>
        </section>
      </div>`
      );
    },
  };

  /* ── 本地音乐 ───────────────────────────────────────── */
  L.screens.local = {
    label: "本地音乐",
    group: "我的音乐",
    render(st, m) {
      const S = L.S;
      const top = L.topbar({ placeholder: "搜索本地音乐（按标题过滤）", q: S.locQ });
      const head = L.pageHead({
        title: "本地音乐",
        sub: `${L.locals.length} 个文件 · 来自 ${L.localDirs.length - 1} 个目录 · 与在线曲目进入同一个播放队列`,
        actions:
          L.btn("全部播放", "playAll", { data: ' data-list="local"', cls: "btn-lamp", icon: "play" }) +
          L.btn("随机播放", "shuffleAll", { data: ' data-list="local"', icon: "shuffle" }) +
          L.btn("重新扫描", "scan", { icon: "refresh" }) +
          L.btn("添加目录", "addDir", { icon: "folder" }) +
          `<span class="sp"></span>` +
          L.btn(S.locPick ? "完成" : "选择", "locPickMode", { cls: "btn-sm" }) +
          L.btn(S.locSel.length ? `删除文件（${S.locSel.length}）` : "删除文件", "delLocalSel", {
            cls: "btn-danger btn-sm",
            icon: "trash",
            disabled: !S.locSel.length,
          }),
      });
      const tabs = L.tabs(
        L.localDirs.map((d, i) => [
          d,
          i === 0 ? "全部目录" : d.split("/").pop(),
          i === 0 ? L.locals.length : L.locals.filter(x => x.dir === d).length,
        ]),
        S.locDir,
        "locDir",
      );
      if (st === "loading")
        return top + `<div class="browse-scroll">${head}${tabs}${L.state("loading", { n: 7 })}</div>`;
      if (st === "error")
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}${L.state("error", { title: "扫描本地音乐失败", desc: "目录可能已被移动，或没有读取权限。", actions: L.errActions() + L.btn("添加目录", "addDir") })}</div>`
        );
      if (st === "empty")
        return (
          top +
          `<div class="browse-scroll">${head}${L.state("empty", { icon: "folder", title: "还没有添加音乐目录", desc: "添加一个存放音乐文件的文件夹，lili 会扫描其中的音频并加入这里。", actions: L.btn("添加目录", "addDir", { cls: "btn-lamp", icon: "folder" }) })}</div>`
        );

      let list = L.locals.slice();
      if (S.locDir !== "全部目录") list = list.filter(x => x.dir === S.locDir);
      if (S.locQ) list = list.filter(x => x.t.toLowerCase().includes(S.locQ.toLowerCase()));
      if (!list.length)
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}${L.state("empty", { icon: "search", title: "当前筛选下没有文件", desc: S.locQ ? `「${esc(S.locQ)}」没有匹配的文件。` : "这个目录里没有扫描到音频文件。", actions: L.btn("清除搜索", "locClearQ", { cls: "btn-lamp" }) + L.btn("重新扫描", "scan") })}</div>`
        );

      return (
        top +
        `<div class="browse-scroll">${head}${tabs}
        <div class="rows ${m === "compact" ? "compact" : ""}">
          ${list
            .map((x, i) =>
              L.row(x, {
                idx: i + 1,
                compact: m === "compact",
                currentId: (L.cur() || {}).id,
                lead: S.locPick
                  ? `<button class="pick ${S.locSel.includes(x.id) ? "on" : ""}" role="checkbox" aria-checked="${S.locSel.includes(x.id)}" data-act="locPick" data-id="${x.id}" aria-label="选择 ${esc(x.t)}">${ic("check")}</button>`
                  : null,
                sub: `${esc(x.dir)} · ${x.fmt} · ${x.size}`,
                cols: [{ html: `<span class="num">${x.created}</span>`, cls: "opt", w: 96 }],
              }),
            )
            .join("")}
        </div>
        <p class="sec-count" style="margin-top:14px">从应用删除文件会删除磁盘上的真实文件，且无法恢复。</p>
      </div>`
      );
    },
  };

  /* ── 下载管理 ───────────────────────────────────────── */
  L.screens.downloads = {
    label: "下载管理",
    group: "我的音乐",
    render(st, m) {
      const S = L.S;
      const top = L.topbar();
      const all = L.downloads;
      const list = S.dlTab === "all" ? all : all.filter(d => d.type === S.dlTab);
      const head = L.pageHead({
        title: "下载管理",
        sub: `共 ${all.length} 个任务 · 下载目录 ~/Music/lili`,
        actions:
          L.btn("打开下载目录", "openDir", { icon: "folder" }) +
          L.btn("暂停全部", "dlPauseAll", { icon: "pause" }) +
          L.btn("重试全部失败", "dlRetryAll", { icon: "refresh" }) +
          `<span class="sp"></span>` +
          L.btn("清空已完成", "dlClearDone", { cls: "btn-ghost btn-sm" }) +
          L.btn("清空记录", "dlClearRec", { cls: "btn-danger btn-sm", icon: "trash" }),
      });
      const tabs = L.tabs(
        [
          ["all", "全部", all.length],
          ["audio", "音频", all.filter(d => d.type === "audio").length],
          ["video", "视频", all.filter(d => d.type === "video").length],
        ],
        S.dlTab,
        "dlTab",
      );
      if (st === "loading")
        return top + `<div class="browse-scroll">${head}${tabs}${L.state("loading", { n: 6 })}</div>`;
      if (st === "error")
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}${L.state("error", { title: "下载任务读取失败", desc: "任务列表暂时无法读取，已在进行的下载不受影响。", actions: L.errActions() })}</div>`
        );
      if (st === "empty" || !list.length)
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}${L.state("empty", { icon: "download", title: S.dlTab === "all" ? "还没有下载任务" : `没有${S.dlTab === "audio" ? "音频" : "视频"}任务`, desc: "在任意曲目的菜单里选「下载音频」，或到播放列表里批量下载。", actions: L.btn("去发现音乐", "go", { data: ' data-to="discover"', cls: "btn-lamp" }) })}</div>`
        );

      const row = d => {
        const t = L.track(d.t);
        const [label, cls] = L.dlState[d.state];
        const acts = [];
        if (d.state === "completed")
          acts.push(L.ib("folder", "dlLocate", { data: ` data-id="${d.id}"`, title: "定位文件" }));
        if (d.state === "downloading")
          acts.push(L.ib("pause", "dlPause", { data: ` data-id="${d.id}"`, title: "暂停" }));
        if (["downloadPaused", "mergePaused", "convertPaused"].includes(d.state))
          acts.push(L.ib("play", "dlResume", { data: ` data-id="${d.id}"`, title: "继续" }));
        if (d.state === "failed") acts.push(L.ib("refresh", "dlRetry", { data: ` data-id="${d.id}"`, title: "重试" }));
        acts.push(L.ib("trash", "dlDelete", { data: ` data-id="${d.id}"`, title: "删除任务" }));
        return `<div class="dl-row" data-id="${d.id}" data-act="openB" data-bvid="${d.t}" tabindex="0" title="在 B 站打开">
          ${L.cover(t)}
          <div style="min-width:0"><div class="row-title"><span class="t">${esc(t.t)}</span>${L.tag(d.type === "audio" ? "音频" : "视频")}${L.tag(d.q, d.type === "audio" && /无损|Hi-Res/.test(d.q) ? "tag-lamp" : "")}</div>
            <div class="row-sub">${esc(t.c)}${d.path ? " · " + esc(d.path) : ""}</div></div>
          <div class="dl-prog"><div class="bar"><i style="width:${d.pct * 100}%"></i></div><span class="num" style="width:34px;text-align:right">${Math.round(d.pct * 100)}%</span></div>
          <div class="dl-state ${cls}"><i></i>${label}</div>
          <div class="row-dur num">${L.fmt(t.d)}</div>
          <div class="dl-acts">${acts.join("")}</div>
          ${d.err ? `<div class="dl-err">${esc(d.err)}</div>` : ""}
        </div>`;
      };
      return top + `<div class="browse-scroll">${head}${tabs}${list.map(row).join("")}</div>`;
    },
  };

  /* ── 搜索 ───────────────────────────────────────────── */
  const sList = () =>
    L.tracks.filter(
      t =>
        t.t.includes("夏") ||
        t.t.includes("风") ||
        t.t.includes("潮") ||
        t.c.includes("林深") ||
        t.c.includes("北岛") ||
        t.t.includes("夜") ||
        t.t.includes("凌晨"),
    );
  const sCreators = () => L.creators.slice(0, 4);
  L.screens.search = {
    label: "搜索",
    group: "发现",
    render(st, m) {
      const S = L.S;
      const top = L.topbar({ q: S.sQ });
      if (st === "empty" || !S.sQ) {
        return (
          top +
          `<div class="browse-scroll">${L.state("empty", { icon: "search", title: "搜索音乐视频或创作者", desc: "输入歌名、创作者或一段旋律的关键词。也可以在顶栏搜索框里直接输入。", actions: L.btn("试试「夏夜的风」", "sDemo", { cls: "btn-lamp" }) })}</div>`
        );
      }
      const head = L.pageHead({
        title: `「${esc(S.sQ)}」`,
        sub: `找到 ${sList().length} 个音乐视频、${sCreators().length} 位创作者 · 搜索范围是 B 站视频与用户，不是歌曲曲库`,
        actions: L.btn("在本地音乐中搜索", "sLocal", { icon: "disc" }),
      });
      const tabs = L.tabs(
        [
          ["all", "综合"],
          ["video", "音乐视频", sList().length],
          ["user", "创作者", sCreators().length],
        ],
        S.sTab,
        "sTab",
      );
      if (st === "loading")
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}${L.state("loading", { kind: S.sTab === "user" ? "tiles" : undefined, n: 8 })}</div>`
        );
      if (st === "error")
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}${L.state("error", { title: "搜索失败", desc: "搜索服务暂时没有响应。", actions: L.errActions() })}</div>`
        );
      if (st === "guest")
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}${L.guestBar("未登录可以搜索和播放。关注创作者、收藏曲目需要先登录。")}${L.searchBody(m)}</div>`
        );
      return top + `<div class="browse-scroll">${head}${tabs}${L.searchBody(m)}</div>`;
    },
  };
  L.searchBody = m => {
    const S = L.S;
    const list = sList();
    const cur = (L.cur() || {}).id;
    if (S.sTab === "user") {
      return `<div class="page-tools">${L.select(S.sUserSort, "sUserSort", "sUserSort")}</div>
        <div class="creator-grid">${sCreators()
          .map(c => L.creatorCard(c))
          .join("")}</div>`;
    }
    const tools = `<div class="page-tools">
      ${L.select(S.sSort, "sSort", "sSort")}
      ${L.chip("仅音乐分区", S.sZone === "music", "sZone", "music")}
      ${L.chip("全部分区", S.sZone === "all", "sZone", "all")}
      <span class="sp"></span>
      ${L.btn(`播放全部 ${list.length} 首`, "playAll", { data: ' data-list="search"', cls: "btn-sm", icon: "play" })}
      ${viewSwitch(m)}
    </div>`;
    if (S.sTab === "video") {
      if (!list.length)
        return (
          tools +
          L.state("empty", {
            icon: "search",
            title: "没有找到音乐视频",
            desc: "换个关键词，或者扩大到全部分区再搜一次。",
            actions:
              L.btn("在全部分区中搜索", "sZone", { data: ' data-key="all"', cls: "btn-lamp" }) +
              L.btn("在本地音乐中搜索", "sLocal"),
          })
        );
      return tools + modeView(m, list, { currentId: cur });
    }
    // 综合
    return `
      <section><div class="sec-head"><h2 class="sec-title">创作者</h2><span class="sec-count num">${sCreators().length}</span><div class="sec-actions">${L.btn("查看全部", "sTab", { data: ' data-key="user"', cls: "btn-sm btn-ghost" })}</div></div>
        <div class="creator-grid">${sCreators()
          .slice(0, 4)
          .map(c => L.creatorCard(c))
          .join("")}</div></section>
      <section class="sec"><div class="sec-head"><h2 class="sec-title">音乐视频</h2><span class="sec-count num">${list.length}</span><div class="sec-actions">${L.btn("查看全部", "sTab", { data: ' data-key="video"', cls: "btn-sm btn-ghost" })}</div></div>
        ${tools}${modeView(m, list.slice(0, 6), { currentId: cur })}</section>`;
  };
  L.creatorCard = (c, o) => {
    o = o || {};
    const S = L.S;
    return `<div class="creator-card">
      ${L.avatar(c.name, c.hue)}
      <div style="min-width:0"><div class="n"><button class="link" data-act="go" data-to="creator" data-id="${c.id}">${esc(c.name)}</button>${c.verified ? L.tag(c.verified) : ""}</div><div class="s">${L.num(c.fans)} 粉丝 · Lv${c.level}</div></div>
      <div class="acts">
        ${o.noFollow ? "" : L.btn(c.followed ? "已关注" : "关注", "follow", { data: ` data-id="${c.id}"`, cls: c.followed ? "btn-sm btn-ghost" : "btn-sm" })}
        ${o.menu ? L.ib("more", "creatorMenu", { data: ` data-id="${c.id}" data-anchor="1"`, title: "更多" }) : ""}
      </div>
    </div>`;
  };
})();
