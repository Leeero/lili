/* lili「场灯」原型 · 队列 / 关注与动态 / 创作者主页 / B 站历史 / 设置 / 独立小窗 */
(function () {
  const L = (window.LILI = window.LILI || {});
  const ic = L.ic;
  const esc = L.esc;
  const viewSwitch = L.viewSwitch;
  const modeView = L.modeView;
  L.screens = L.screens || {};

  /* ── 播放队列 ───────────────────────────────────────── */
  L.screens.queue = {
    label: "播放队列",
    group: "正在播放",
    render(st, m) {
      const S = L.S;
      const top = L.topbar();
      const all = S.queue.map(id => L.anyTrack(id));
      const list =
        S.qTab === "all" ? all : all.filter(t => (S.qTab === "online" ? t.src !== "local" : t.src === "local"));
      const head = L.pageHead({
        title: "播放队列",
        sub: `共 ${all.length} 首 · 在线曲目与本地文件在同一个队列里`,
        actions:
          L.btn("播放全部", "playAll", { data: ' data-list="queue"', cls: "btn-lamp", icon: "play" }) +
          L.ib(L.modeIcon(S.playMode), "mode", { data: ' data-anchor="1"', title: L.modeName(S.playMode) }) +
          L.btn(S.keepParts ? "随机时保持分P顺序 · 开" : "随机时保持分P顺序 · 关", "keepParts", {
            cls: "btn-ghost btn-sm",
          }) +
          `<span class="sp"></span>` +
          L.btn("清空队列", "qclear", { cls: "btn-danger btn-sm", icon: "trash", disabled: !all.length }),
      });
      const tabs = L.tabs(
        [
          ["all", "全部", all.length],
          ["online", "音乐视频", all.filter(t => t.src !== "local").length],
          ["local", "本地文件", all.filter(t => t.src === "local").length],
        ],
        S.qTab,
        "qTab",
      );
      if (!all.length || st === "empty")
        return (
          top +
          `<div class="browse-scroll">${head}${L.state("empty", { icon: "queue", title: "队列已清空", desc: "从音乐内容中添加歌曲，它们会按顺序在这里排队。", actions: L.btn("去发现音乐", "go", { data: ' data-to="discover"', cls: "btn-lamp" }) + L.btn("去本地音乐", "go", { data: ' data-to="local"' }) })}</div>`
        );
      if (!list.length)
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}${L.state("empty", { icon: "queue", title: `队列里没有${S.qTab === "online" ? "音乐视频" : "本地文件"}`, desc: "切换到「全部」查看其它来源的曲目。", actions: L.btn("查看全部", "qTab", { data: ' data-key="all"', cls: "btn-lamp" }) })}</div>`
        );

      const row = (t, i) => {
        const cur = i === S.pos;
        const playing = cur && S.playing;
        return `<div class="row ${cur ? "is-current" : ""}" data-preview="${t.id}" tabindex="0">
          <div class="row-lead">${cur ? `<span class="eq ${playing ? "" : "paused"}"><i></i><i></i><i></i></span>` : `<span class="row-idx num">${i + 1}</span>`}<button class="row-play" data-act="qplay" data-i="${i}" aria-label="播放 ${esc(t.t)}">${ic("play")}</button></div>
          ${L.cover(t, "row-cover")}
          <div class="row-main"><div class="row-title"><span class="t">${esc(t.t)}</span>${t.src === "local" ? L.tag("本地") : ""}${t.parts > 1 ? L.tag(`${t.parts} 个分P`) : ""}</div><div class="row-sub">${t.src === "local" ? esc(t.dir) : esc(t.c)}</div></div>
          <div class="row-actions">
            ${cur ? "" : L.ib("next", "qnext", { data: ` data-i="${i}"`, title: "下一首播放" })}
            ${cur || i === S.queue.length - 1 ? "" : L.ib("arrowdown", "qdown", { data: ` data-i="${i}"`, title: "下移一位" })}
            ${t.src === "local" ? "" : L.ib("heart", "fav", { data: ` data-id="${t.id}"`, title: "收藏到收藏夹" })}
            ${L.ib("close", "qremove", { data: ` data-i="${i}"`, title: "移除" })}
          </div>
          <div class="row-dur num">${L.fmt(t.d)}</div>
        </div>`;
      };
      return (
        top +
        `<div class="browse-scroll">${head}${tabs}
        <div class="rows ${m === "compact" ? "compact" : ""}">${list.map(t => row(t, S.queue.indexOf(t.id))).join("")}</div>
        <p class="sec-count" style="margin-top:14px">用「下移一位」调整顺序 · 当前曲目用灯柱标出</p>
      </div>`
      );
    },
  };

  /* ── 我的关注与动态 ─────────────────────────────────── */
  L.screens.follow = {
    label: "我的关注与动态",
    group: "发现",
    render(st, m) {
      const S = L.S;
      const top = L.topbar();
      if (st === "guest")
        return (
          top +
          `<div class="browse-scroll">${L.state("guest", { title: "登录后查看关注与动态", desc: "你关注的创作者和他们的最新投稿会出现在这里。", actions: L.btn("登录", "login", { cls: "btn-lamp", icon: "login" }) })}</div>`
        );
      if (st === "expired")
        return (
          top +
          `<div class="browse-scroll">${L.state("error", { title: "登录已失效", desc: "关注列表与动态需要有效的登录状态。", actions: L.btn("重新登录", "login", { cls: "btn-lamp", icon: "login" }) + L.btn("重新加载", "retry") })}</div>`
        );
      const head = L.pageHead({
        title: "我的关注",
        sub:
          S.fTab === "creators" ? `${L.groups[0].n} 位创作者 · 关注与分组来自 B 站` : "关注的创作者最新发布的音乐视频",
        actions: S.fTab === "creators" ? L.btn("创建分组", "groupNew", { icon: "plus" }) : "",
      });
      const tabs = L.tabs(
        [
          ["creators", "创作者", L.groups[0].n],
          ["updates", "最新动态"],
        ],
        S.fTab,
        "fTab",
      );
      if (st === "loading")
        return top + `<div class="browse-scroll">${head}${tabs}${L.state("loading", { kind: "tiles" })}</div>`;
      if (st === "error")
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}${L.state("error", { title: "关注列表加载失败", desc: "登录状态可能已失效。", actions: L.errActions() + L.btn("重新登录", "login") })}</div>`
        );

      if (S.fTab === "updates") {
        if (st === "empty")
          return (
            top +
            `<div class="browse-scroll">${head}${tabs}${L.state("empty", { icon: "bell", title: "暂无动态", desc: "你关注的创作者还没有发布新内容。", actions: L.btn("去看创作者", "fTab", { data: ' data-key="creators"', cls: "btn-lamp" }) })}</div>`
          );
        const list = S.fAuthor ? L.feed.filter(f => f.c === S.fAuthor) : L.feed;
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}
          <div class="author-bar" role="group" aria-label="按创作者筛选">
            ${L.chip("全部", !S.fAuthor, "fAuthor", "", "")}
            ${L.creators
              .slice(0, 8)
              .map(
                c =>
                  `<button class="chip" aria-pressed="${S.fAuthor === c.id}" data-act="fAuthor" data-key="${c.id}">${L.avatar(c.name, c.hue)}<span>${esc(c.name)}</span></button>`,
              )
              .join("")}
          </div>
          ${list.length ? `<div class="feed">${list.map(f => L.feedItem(f)).join("")}</div><div class="load-more"><span class="sec-count">已显示全部动态</span></div>` : L.state("empty", { icon: "bell", title: "这位创作者暂无动态", desc: "换一位创作者，或查看全部动态。", actions: L.btn("查看全部", "fAuthor", { data: ' data-key=""', cls: "btn-lamp" }) })}
        </div>`
        );
      }

      const g = S.fGroup;
      let list = L.creators.filter(c => c.followed);
      if (g !== "g0") list = list.filter(c => c.group === L.groups.find(x => x.id === g).name);
      if (S.fQ) list = list.filter(c => c.name.includes(S.fQ) || c.sign.includes(S.fQ));
      const tools = `<div class="page-tools">
        <div class="chips">${L.groups.map(x => L.chip(x.name, g === x.id, "fGroup", x.id, x.n)).join("")}</div>
        ${g !== "g0" ? L.ib("more", "groupMenu", { data: ` data-id="${g}" data-anchor="1"`, title: "分组管理" }) : ""}
        <span class="sp"></span>
        <div class="search" style="max-width:220px;margin:0">${ic("search")}<input class="search-in" id="fq" type="search" placeholder="${g === "g0" ? "搜索关注" : "仅「全部关注」可搜索"}" value="${esc(S.fQ)}" ${g === "g0" ? "" : "disabled"} aria-label="搜索关注" /></div>
      </div>`;
      if (st === "empty" || !list.length)
        return (
          top +
          `<div class="browse-scroll">${head}${tabs}${tools}${L.state("empty", { icon: "users", title: S.fQ ? "没有匹配的创作者" : g === "g0" ? "还没有关注任何人" : "这个分组还没有成员", desc: S.fQ ? `「${esc(S.fQ)}」没有结果。` : g === "g0" ? "在创作者主页点「关注」，他们会出现在这里。" : "在创作者卡片的更多菜单里选「设置分组」。", actions: S.fQ ? L.btn("清除搜索", "fClearQ", { cls: "btn-lamp" }) : g === "g0" ? L.btn("去搜索创作者", "focusSearch", { cls: "btn-lamp" }) : L.btn("设置分组", "groupSet", { data: ` data-id="${list[0] ? list[0].id : "c1"}"` }) })}</div>`
        );
      return (
        top +
        `<div class="browse-scroll">${head}${tabs}${tools}
        <div class="creator-grid">${list.map(c => L.creatorCard(c, { menu: true })).join("")}</div>
        <div class="load-more">${L.btn("加载更多", "noop", { icon: "down" })}</div>
      </div>`
      );
    },
  };
  L.feedItem = f => {
    const S = L.S;
    const c = L.creator(f.c);
    const t = L.track(f.t);
    const liked = S.likes[f.id];
    return `<article class="feed-item">
      ${L.avatar(c.name, c.hue)}
      <div style="min-width:0">
        <div class="feed-meta"><button class="link" data-act="go" data-to="creator" data-id="${c.id}">${esc(c.name)}</button><span class="time">${f.at}</span></div>
        <p class="feed-text">${esc(f.text)}</p>
        <div class="feed-track" data-preview="${t.id}">
          ${L.cover(t)}
          <div style="min-width:0"><div class="row-title"><span class="t">${esc(t.t)}</span></div><div class="row-sub">${L.fmt(t.d)}</div></div>
          <div class="acts">
            ${L.ib("play", "play", { data: ` data-id="${t.id}"`, title: "播放" })}
            ${L.ib("more", "menu", { data: ` data-id="${t.id}" data-kind="online"`, title: "更多" })}
          </div>
        </div>
        <div class="feed-foot">
          ${L.ib("thumb", "like", { data: ` data-id="${f.id}"`, title: liked ? "取消点赞" : "点赞", on: liked })}
          ${L.ib("next", "playNext", { data: ` data-id="${t.id}"`, title: "下一首播放" })}
          ${L.ib("download", "dl", { data: ` data-id="${t.id}"`, title: "下载音频" })}
        </div>
      </div>
    </article>`;
  };

  /* ── 创作者主页 ─────────────────────────────────────── */
  L.screens.creator = {
    label: "创作者主页",
    group: "发现",
    render(st, m) {
      const S = L.S;
      const c = L.creator(S.crId);
      const top = L.topbar();
      if (S.blocked)
        return (
          top +
          `<div class="browse-scroll"><div class="cr-head">${L.avatar(c.name, c.hue)}<div><h1 class="cr-name"><span>${esc(c.name)}</span>${L.tag("已拉黑", "tag-bad")}</h1><p class="cr-sign">已拉黑这位创作者，内容与页签不再显示。</p></div></div>
          <div class="state"><div class="state-ic">${ic("lock")}</div><h3 class="state-title">看不到这位创作者的内容</h3><p class="state-desc">取消拉黑需要在 B 站客户端操作，完成后回到这里刷新。</p><div class="state-actions">${L.btn("刷新数据", "refreshData", { cls: "btn-lamp" })}${L.btn("在 B 站打开", "openB", { data: ' data-id="t1"', icon: "external" })}</div></div></div>`
        );
      if (st === "loading") return top + `<div class="browse-scroll">${L.state("loading", { n: 6 })}</div>`;
      if (st === "error")
        return (
          top +
          `<div class="browse-scroll">${L.state("error", { title: "创作者信息加载失败", desc: "这个主页可能不存在或已被注销。", actions: L.errActions() })}</div>`
        );
      if (st === "empty")
        return (
          top +
          `<div class="browse-scroll">${L.state("empty", { icon: "user", title: "找不到这位创作者", desc: "链接可能不完整。", actions: L.btn("去搜索", "focusSearch", { cls: "btn-lamp" }) })}</div>`
        );

      const posts = L.tracks.filter(t => t.cid === c.id || (c.id === "c1" && ["t1", "t17", "t24"].includes(t.id)));
      const all = posts.length >= 4 ? posts : L.tracks.slice(0, 10);
      const cols = L.playlists.followed.concat(L.playlists.created.slice(3, 5));
      const feed = L.feed.filter(f => f.c === c.id);
      const head = `
        <div class="cr-banner" style="--h:${c.hue}" role="img" aria-label="${esc(c.name)} 的主页封面图"></div>
        <div class="cr-head">
          ${L.avatar(c.name, c.hue)}
          <div style="min-width:0;flex:1">
            <h1 class="cr-name"><span>${esc(c.name)}</span>${c.verified ? L.tag(c.verified) : ""}${c.vip ? L.tag("大会员") : ""}<span class="tag">Lv${c.level}</span></h1>
            <p class="cr-sign">${esc(c.sign)}</p>
            <div class="cr-stats"><span><b class="num">${L.num(c.fans)}</b> 粉丝</span><span><b class="num">${all.length}</b> 首投稿</span><span><b class="num">${cols.length}</b> 个播放列表</span></div>
          </div>
          <div class="page-actions" style="margin:0">
            ${st === "guest" ? L.btn("关注", "follow", { data: ` data-id="${c.id}"`, cls: "btn-lamp" }) : L.btn(c.followed ? "已关注" : "关注", "follow", { data: ` data-id="${c.id}"`, cls: c.followed ? "" : "btn-lamp" })}
            ${c.followed && st !== "guest" ? L.ib("more", "creatorMenu", { data: ` data-id="${c.id}" data-anchor="1"`, title: "更多" }) : ""}
          </div>
        </div>`;
      const tabs = L.tabs(
        [
          ["posts", "音乐内容", all.length],
          ["lists", "播放列表", cols.length],
          ["favs", "收藏"],
          ["feed", "动态", feed.length],
        ],
        S.crTab,
        "crTab",
      );
      const cur = (L.cur() || {}).id;
      let body = "";
      if (S.crTab === "posts") {
        body =
          `<div class="page-tools">
          <div class="search" style="max-width:220px;margin:0">${ic("search")}<input class="search-in" id="crq" type="search" placeholder="搜索投稿" value="${esc(S.crQ)}" aria-label="搜索投稿" /></div>
          ${L.select(S.crSort, "crSort", "crSort")}
          <span class="sp"></span>
          ${L.btn(`播放全部 ${all.length} 首`, "playAll", { data: ` data-list="cr-${c.id}"`, cls: "btn-sm", icon: "play" })}
          ${viewSwitch(m)}
        </div>` +
          (st === "empty"
            ? L.state("empty", { icon: "music", title: "还没有投稿", desc: "这位创作者还没有发布音乐内容。" })
            : L.modeView(
                m,
                all.filter(t => !S.crQ || t.t.includes(S.crQ)),
                { currentId: cur },
              ));
      } else if (S.crTab === "lists") {
        body =
          st === "empty"
            ? L.state("empty", { icon: "library", title: "暂无合集或系列", desc: "这位创作者还没有创建合集或系列。" })
            : `<div class="tiles">${cols.map(p => L.plTile(p, { owner: true })).join("")}</div>`;
      } else if (S.crTab === "favs") {
        body =
          st === "empty"
            ? L.state("empty", {
                icon: "library",
                title: "暂无公开收藏夹",
                desc: "这位创作者没有公开的收藏夹，或设置了隐私。",
              })
            : `<div class="tiles">${L.playlists.followed.map(p => L.plTile(p, { owner: true })).join("")}</div>`;
      } else {
        body = feed.length
          ? `<div class="feed">${feed.map(f => L.feedItem(f)).join("")}</div>`
          : L.state("empty", { icon: "bell", title: "暂无动态", desc: "这位创作者最近没有发布视频动态。" });
      }
      const guest = st === "guest" ? L.guestBar("未登录可以浏览和播放公开内容。关注、查看收藏需要登录。") : "";
      return top + `<div class="browse-scroll">${guest}${head}${tabs}${body}</div>`;
    },
  };

  /* ── B 站历史 ───────────────────────────────────────── */
  L.screens.history = {
    label: "B站历史",
    group: "发现",
    render(st, m) {
      const S = L.S;
      const top = L.topbar();
      if (st === "guest")
        return (
          top +
          `<div class="browse-scroll">${L.state("guest", { title: "登录后查看 B 站历史", desc: "这里显示的是你在 B 站的观看历史，不是 lili 的播放记录。", actions: L.btn("登录", "login", { cls: "btn-lamp", icon: "login" }) })}</div>`
        );
      const head = L.pageHead({
        title: "B站历史",
        sub: "你在 B 站的观看记录 · 删除或清空会同步影响 B 站账户",
        actions: L.btn("清空历史", "histClear", { cls: "btn-danger btn-sm", icon: "trash" }),
      });
      const tools = `<div class="page-tools">
        <div class="chips">${L.histRanges.map(r => L.chip(r, S.hRange === r, "hRange", r)).join("")}</div>
        ${S.hRange === "自定义" ? `<span class="chip" style="cursor:default">${ic("calendar")}<span class="num">${S.hFrom} 至 ${S.hTo}</span></span>${L.btn("清除日期", "histClearDate", { cls: "btn-sm btn-ghost" })}` : ""}
        <span class="sp"></span>
        <div class="search" style="max-width:220px;margin:0">${ic("search")}<input class="search-in" id="hq" type="search" placeholder="搜索标题或创作者" value="${esc(S.hQ)}" aria-label="搜索历史" /></div>
      </div>`;
      if (st === "expired")
        return (
          top +
          `<div class="browse-scroll">${head}${tools}${L.state("error", { title: "登录已失效", desc: "B 站历史需要有效的登录状态。", actions: L.btn("重新登录", "login", { cls: "btn-lamp", icon: "login" }) + L.btn("重新加载", "retry") })}</div>`
        );
      if (st === "loading")
        return top + `<div class="browse-scroll">${head}${tools}${L.state("loading", { n: 7 })}</div>`;
      if (st === "error")
        return (
          top +
          `<div class="browse-scroll">${head}${tools}${L.state("error", { title: "请先登录", desc: "B 站历史需要登录后才能读取。登录状态可能已失效。", actions: L.btn("重新登录", "login", { cls: "btn-lamp", icon: "login" }) + L.btn("重新加载", "retry") })}</div>`
        );
      let list = L.history.filter(h => !S.hRemoved.includes(h.t));
      if (S.hQ)
        list = list.filter(h => {
          const t = L.anyTrack(h.t);
          return t.t.includes(S.hQ) || t.c.includes(S.hQ);
        });
      if (st === "empty" || !list.length)
        return (
          top +
          `<div class="browse-scroll">${head}${tools}${L.state("empty", { icon: "clock", title: S.hQ ? "当前筛选下没有记录" : "暂无历史记录", desc: S.hQ ? `「${esc(S.hQ)}」没有结果。` : "你在 B 站看过的内容会出现在这里。", actions: S.hQ ? L.btn("清除搜索", "hClearQ", { cls: "btn-lamp" }) : L.btn("去发现音乐", "go", { data: ' data-to="discover"', cls: "btn-lamp" }) })}</div>`
        );
      const row = h => {
        const t = L.anyTrack(h.t);
        const cur = (L.cur() || {}).id === t.id;
        const grid =
          m === "compact" ? "36px minmax(0,1fr) 96px 84px auto 52px" : "36px 40px minmax(0,1fr) 96px 84px auto 52px";
        return `<div class="row ${cur ? "is-current" : ""}" data-preview="${t.id}" tabindex="0" style="grid-template-columns:${grid}">
          <div class="row-lead"><span class="row-idx num"></span><button class="row-play" data-act="play" data-id="${t.id}" aria-label="播放 ${esc(t.t)}">${ic("play")}</button></div>
          ${L.cover(t, "row-cover")}
          <div class="row-main"><div class="row-title"><span class="t">${esc(t.t)}</span>${h.part ? L.tag(`第 ${h.part} 集`) : ""}${t.src === "local" ? L.tag("本地") : ""}</div><div class="row-sub">${esc(t.c)}</div></div>
          <div class="row-col" style="width:96px"><div class="bar" style="height:10px"><i style="width:${h.pct * 100}%"></i></div></div>
          <div class="row-col num" style="width:84px">${h.at}</div>
          <div class="row-actions">
            ${L.ib("next", "playNext", { data: ` data-id="${t.id}"`, title: "下一首播放" })}
            ${L.ib("queue", "enqueue", { data: ` data-id="${t.id}"`, title: "加入队列" })}
            ${L.ib("download", "dl", { data: ` data-id="${t.id}"`, title: "下载音频" })}
            ${L.ib("trash", "histDel", { data: ` data-id="${h.t}"`, title: "删除这条历史" })}
          </div>
          <div class="row-dur num">${L.fmt(t.d)}</div>
        </div>`;
      };
      return (
        top +
        `<div class="browse-scroll">${head}${tools}
        <div class="row-head" style="grid-template-columns:${m === "compact" ? "36px minmax(0,1fr) 96px 84px auto 52px" : "36px 40px minmax(0,1fr) 96px 84px auto 52px"}"><span>#</span>${m === "compact" ? "" : "<span></span>"}<span>曲目</span><span>观看进度</span><span>观看时间</span><span></span><span>时长</span></div>
        <div class="rows ${m === "compact" ? "compact" : ""}">${list.map(row).join("")}</div>
        <div class="load-more">${L.btn("加载更多", "noop", { icon: "down" })}</div>
      </div>`
      );
    },
  };

  /* ── 设置 ───────────────────────────────────────────── */
  L.screens.settings = {
    label: "设置",
    group: "系统",
    render(st, m) {
      const S = L.S;
      const top = L.topbar({ extra: "" });
      const tab = S.setTab;
      const nav = `<nav class="set-nav" aria-label="设置分类">${L.settingsTabs.map(([k, l]) => `<button data-act="setTab" data-key="${k}" aria-current="${k === tab}">${l}</button>`).join("")}</nav>`;
      const rowHtml = r => {
        let ctl = "";
        if (r.type === "seg") ctl = L.seg(r.opts, S.cfg[r.k] || r.opts[0][0], "cfg", ` data-key="${r.k}"`);
        else if (r.type === "select") ctl = L.select(S.cfg[r.k] || r.opts[0], "cfgSelect", r.k);
        else if (r.type === "switch") ctl = L.sw(!!S.cfg[r.k], "cfg", r.k);
        else if (r.type === "path")
          ctl = `<span class="field num" style="display:inline-flex;align-items:center;width:260px;overflow:hidden;white-space:nowrap">${esc(S.cfg[r.k] || r.val)}</span>${L.btn("选择", "pick", { data: ` data-key="${r.k}"`, cls: "btn-sm" })}`;
        else if (r.type === "input")
          ctl = `<input class="field" style="width:220px" value="${esc(S.cfg[r.k] != null ? S.cfg[r.k] : r.val)}" data-cfg="${r.k}" aria-label="${r.title}" />`;
        else if (r.type === "checks")
          ctl = `<div class="check-group" style="grid-column:1/-1">${r.groups.map(([g, items]) => `<h4>${g}</h4>${items.map(([n, on]) => `<button class="check" role="checkbox" aria-checked="${S.cfg.libShow[n] !== false}" data-act="libShow" data-key="${n}"><span class="box">${ic("check")}</span><span>${esc(n)}</span></button>`).join("")}`).join("")}</div>`;
        if (r.type === "checks")
          return `<div class="set-row" style="grid-template-columns:1fr"><div><div class="t">${r.title}</div><div class="d">${r.desc}</div></div>${ctl}</div>`;
        return `<div class="set-row"><div><div class="t">${r.title}</div>${r.desc ? `<div class="d">${r.desc}</div>` : ""}</div><div class="ctl">${ctl}</div></div>`;
      };

      let body = "";
      if (st === "loading") body = L.state("loading", { n: 6 });
      else if (st === "error")
        body = L.state("error", {
          title: "设置读取失败",
          desc: "配置文件可能已损坏。可以导入备份的配置。",
          actions: L.errActions() + L.btn("导入配置", "importCfg"),
        });
      else if (tab === "about") {
        body = `<section class="set-sec"><h3>关于 lili</h3>
          <div class="set-row"><div><div class="about-ver">lili 2.0.5</div><div class="d">当前版本 · 检查更新时会访问 GitHub Releases</div></div><div class="ctl">${L.btn("检查更新", "checkUpdate", { icon: "refresh" })}</div></div>
          <div class="set-row"><div><div class="t">配置文件</div><div class="d">导出当前设置，或从 JSON 文件导入</div></div><div class="ctl">${L.btn("导出配置", "exportCfg", { icon: "download" })}${L.btn("导入配置", "importCfg", { icon: "up" })}</div></div>
        </section>
        <section class="set-sec"><h3>上游与授权</h3>
          <div class="set-row"><div><div class="t">上游仓库</div><div class="d">lili 基于 wood3n/biu 二次开发</div></div><div class="ctl">${L.btn("打开 GitHub", "openB", { cls: "btn-sm", icon: "external" })}</div></div>
          <div class="license">PolyForm Noncommercial License 1.0.0
仅限非商业用途。

Required Notice: Copyright (c) 2022–2025 wood3n</div>
        </section>`;
      } else if (tab === "shortcut") {
        body = `<section class="set-sec"><div style="display:flex;align-items:center;margin-bottom:6px"><h3 style="margin:0">快捷键</h3><span class="sp"></span>${L.btn("恢复默认", "keysReset", { cls: "btn-sm btn-ghost" })}</div>
          <table class="keys"><thead><tr><th>功能</th><th>应用内快捷键</th><th>全局快捷键</th><th></th></tr></thead><tbody>
          ${L.settings.shortcut.rows.map(r => `<tr><td>${r[0]}</td><td><span class="keycap">${r[1]}</span></td><td><span class="keycap">${r[2]}</span></td><td style="text-align:right"><button class="link edit" data-act="keyEdit">${S.keyEdit === r[0] ? "按下新的组合键…" : "修改"}</button></td></tr>`).join("")}
          </tbody></table>
          ${
            S.keyEdit
              ? `<div class="key-capture ${S.keyConflict ? "is-bad" : ""}"><div class="t">正在录制「${esc(S.keyEdit)}」的快捷键</div><div class="d">${S.keyConflict ? "该组合键已被「下一首」占用，请换一个组合键。" : "直接按下新的组合键；Esc 取消，冲突会在这里提示。"}</div></div>`
              : ""
          }
          <div class="set-row" style="border:0"><div><div class="t">启用全局快捷键</div><div class="d">关闭后，应用未在前台时快捷键不生效</div></div><div class="ctl">${L.sw(!!S.cfg.globalKeys, "cfg", "globalKeys")}</div></div>
          <p class="d" style="color:var(--paper-3);font-size:12px">搜索框聚焦：⌘K（固定，不在列表中）</p>
        </section>`;
      } else {
        body = L.settings[tab]
          .map(s => `<section class="set-sec"><h3>${s.sec}</h3>${s.rows.map(rowHtml).join("")}</section>`)
          .join("");
        if (tab === "download") body += `<p class="sec-count">本地音乐目录在「本地音乐」页面管理。</p>`;
        if (tab === "advanced")
          body += `${
            S.proxyApplied
              ? `<div class="set-note">已应用：当前通过 127.0.0.1:7890（HTTP）访问在线服务。修改配置后需要重新应用。</div>`
              : ""
          }<div class="page-actions">${L.btn("撤销修改", "proxyRevert", { cls: "btn-ghost", disabled: !S.proxyApplied })}${L.btn("应用代理设置", "proxyApply", { cls: "btn-lamp" })}</div>`;
        if (tab === "general" && st === "guest") body = L.guestBar("登录后才能同步「我的音乐显示」的勾选状态。") + body;
      }
      return (
        top +
        `<div class="browse-scroll">${L.pageHead({ title: "设置" })}<div class="set-wrap">${nav}<div>${body}</div></div></div>`
      );
    },
  };

  L.screens.notfound = {
    label: "404",
    group: "系统",
    render() {
      return (
        L.topbar() +
        `<div class="browse-scroll">${L.state("empty", { icon: "alert", title: "这个页面不存在", desc: "链接可能已失效，或者内容已被删除。", actions: L.btn("回到发现音乐", "go", { data: ' data-to="discover"', cls: "btn-lamp" }) + L.btn("搜索音乐", "focusSearch") })}</div>`
      );
    },
  };

  /* ── 迷你播放器 / 托盘菜单（独立小窗） ──────────────── */
  L.screens.mini = {
    label: "迷你播放器",
    group: "独立小窗",
    standalone: true,
    render(st) {
      if (st === "empty") return L.renderMini();
      return L.renderMini();
    },
  };
  L.screens.tray = {
    label: "托盘菜单",
    group: "独立小窗",
    standalone: true,
    render() {
      return L.renderTray();
    },
  };
})();
