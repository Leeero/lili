/* lili「场灯」原型 · 演示数据（虚构曲目与创作者，仅用于展示界面） */
(function () {
  const L = (window.LILI = window.LILI || {});

  const C = (id, name, sign, fans, level, extra) =>
    Object.assign(
      { id, name, sign, fans, level, followed: true, group: "乐队", hue: 30, verified: "", vip: false },
      extra || {},
    );

  L.creators = [
    C("c1", "林深琴房", "一个人的钢琴，和凌晨三点的录音。", 482000, 6, { verified: "音乐人", group: "乐队", hue: 28 }),
    C("c2", "北岛录音室", "独立乐队 · 每年一张现场专辑", 1260000, 6, { verified: "乐队", group: "乐队", hue: 205 }),
    C("c3", "白日梦乐队", "城市民谣 / 巡演日记", 318000, 5, { verified: "音乐人", group: "乐队", hue: 340 }),
    C("c4", "小满音乐", "写给季节更替的小歌", 96000, 4, { group: "唱作人", hue: 150 }),
    C("c5", "旧磁带收藏家", "把老录音翻出来，重新听见。", 54000, 4, { group: "现场", hue: 40, followed: false }),
    C("c6", "河口吉他社", "指弹 / 改编 / 教学", 205000, 5, { verified: "音乐人", group: "乐队", hue: 18 }),
    C("c7", "凌晨四点", "城市声音采样 + 合成器", 73000, 4, { group: "合成器", hue: 262, vip: true }),
    C("c8", "山谷回声", "在山里录的现场", 141000, 5, { group: "现场", hue: 96 }),
    C("c9", "阿澈的合成器", "硬件合成器即兴", 88000, 4, { group: "合成器", hue: 300, followed: false }),
    C("c10", "潮汐计划", "器乐 / 氛围 / 配乐", 267000, 5, { verified: "音乐人", group: "乐队", hue: 188 }),
  ];
  L.creator = id => L.creators.find(c => c.id === id) || L.creators[0];

  /* 演示用的稳定伪随机种子：按 id 逐字符累加，避免短 id 得到 NaN */
  const seedOf = id => {
    let s = 7;
    for (let i = 0; i < id.length; i++) s = (s * 31 + id.charCodeAt(i)) % 97;
    return s;
  };
  const T = (id, t, cid, d, p, h, extra) =>
    Object.assign(
      {
        id,
        t,
        cid,
        c: L.creator(cid).name,
        d,
        p,
        h,
        src: "online",
        q: "std",
        parts: 1,
        seed: seedOf(id),
        bv: "BV1" + id + "xK7",
      },
      extra || {},
    );

  L.tracks = [
    T("t1", "夏夜的风", "c1", 214, 1284000, 28, {
      q: "lossless",
      date: "2026-11-28",
      zone: "音乐 · 流行",
      res: "1080P",
      likes: 82000,
      coins: 31000,
      fav: 45000,
      dm: 6210,
      reply: 3120,
    }),
    T("t2", "纸飞机", "c2", 198, 2310000, 205, { q: "lossless", date: "2026-11-21" }),
    T("t3", "潮汐", "c3", 256, 864000, 340, { q: "lossless", date: "2026-11-15" }),
    T("t4", "七月来信", "c4", 203, 312000, 150, { date: "2026-11-09" }),
    T("t5", "旧磁带", "c5", 232, 97000, 40, { date: "2026-10-30" }),
    T("t6", "河口", "c6", 187, 540000, 18, { q: "lossless", date: "2026-10-26" }),
    T("t7", "凌晨四点的城市", "c7", 271, 228000, 262, {
      parts: 2,
      partTitles: ["凌晨四点的城市", "凌晨四点的城市（加长版）"],
      date: "2026-10-18",
    }),
    T("t8", "山谷回声", "c8", 245, 410000, 96, { q: "lossless", date: "2026-10-11" }),
    T("t9", "霓虹信号", "c9", 226, 173000, 300, { date: "2026-09-29" }),
    T("t10", "候鸟", "c10", 209, 655000, 188, { q: "lossless", date: "2026-09-20" }),
    T("t11", "雨后便利店", "c4", 195, 287000, 168),
    T("t12", "长镜头", "c2", 301, 1490000, 222, {
      parts: 3,
      partTitles: ["长镜头", "长镜头（现场）", "长镜头（伴奏）"],
      q: "lossless",
    }),
    T("t13", "白色噪音", "c7", 178, 121000, 240),
    T("t14", "慢船", "c10", 262, 508000, 196, { q: "lossless" }),
    T("t15", "第二个夏天", "c3", 221, 734000, 12),
    T("t16", "无人接听", "c9", 240, 99000, 286),
    T("t17", "阳台上的月亮", "c1", 204, 356000, 52, { q: "lossless" }),
    T("t18", "潮汐（现场版）", "c8", 289, 142000, 320, {
      parts: 2,
      partTitles: ["潮汐（现场版）", "潮汐（现场版 · 安可）"],
    }),
    T("t19", "练习曲 No.3", "c6", 165, 267000, 30),
    T("t20", "晚风与旧单车", "c4", 212, 448000, 176),
    T("t21", "夜航", "c10", 277, 619000, 214, { q: "lossless" }),
    T("t22", "蜂蜜与烟", "c3", 201, 205000, 8),
    T("t23", "纸上旅行", "c2", 236, 388000, 248),
    T("t24", "冬至", "c1", 248, 512000, 60),
    T("t25", "停电的夜晚", "c7", 190, 133000, 270),
    T("t26", "环形山", "c9", 268, 176000, 310, {
      parts: 4,
      partTitles: ["环形山", "环形山 II", "环形山 III", "环形山（尾声）"],
    }),
    T("t27", "晴天娃娃", "c5", 183, 88000, 44),
    T("t28", "最后一班渡轮", "c8", 293, 322000, 120, { q: "lossless" }),
    T("t29", "把整个夏天装进一台旧收音机里（Live at 海边天台 · 2026 重制版）", "c3", 512, 128400000, 330, {
      noCover: true,
      date: "2026-08-02",
    }),
    T("t30", "无题（未命名 demo）", "c7", 91, 1200, 262, { noCover: true, noTint: true, date: "2026-11-30" }),
    T("t31", "长夜漫游指南：从第一班末班车到清晨六点的便利店", "c1", 366, 98765432, 60, {
      parts: 5,
      partTitles: [
        "长夜漫游指南（一）",
        "长夜漫游指南（二）",
        "长夜漫游指南（三）",
        "长夜漫游指南（四）",
        "长夜漫游指南（五）",
      ],
      date: "2026-07-18",
    }),
  ];
  L.track = id => L.tracks.find(t => t.id === id) || L.tracks[0];

  /* 本地文件：同一套行结构，来源不同 */
  L.locals = [
    {
      id: "l1",
      t: "夏夜的风（现场录音）",
      d: 238,
      src: "local",
      fmt: "FLAC",
      size: "41.2 MB",
      created: "2026-11-02",
      dir: "~/Music/现场录音",
      h: 28,
      seed: 11,
      c: "本地文件",
    },
    {
      id: "l2",
      t: "潮汐 demo",
      d: 187,
      src: "local",
      fmt: "FLAC",
      size: "32.8 MB",
      created: "2026-10-19",
      dir: "~/Music/现场录音",
      h: 340,
      seed: 23,
      c: "本地文件",
    },
    {
      id: "l3",
      t: "河口 · 指弹版",
      d: 176,
      src: "local",
      fmt: "MP3",
      size: "6.1 MB",
      created: "2026-09-27",
      dir: "~/Music/吉他",
      h: 18,
      seed: 31,
      c: "本地文件",
    },
    {
      id: "l4",
      t: "练习曲 No.3",
      d: 165,
      src: "local",
      fmt: "MP3",
      size: "5.7 MB",
      created: "2026-09-27",
      dir: "~/Music/吉他",
      h: 30,
      seed: 47,
      c: "本地文件",
    },
    {
      id: "l5",
      t: "夜航（未发行）",
      d: 281,
      src: "local",
      fmt: "WAV",
      size: "48.6 MB",
      created: "2026-08-14",
      dir: "~/Music/未发行",
      h: 214,
      seed: 59,
      c: "本地文件",
    },
    {
      id: "l6",
      t: "环形山 III",
      d: 254,
      src: "local",
      fmt: "FLAC",
      size: "44.0 MB",
      created: "2026-07-30",
      dir: "~/Music/未发行",
      h: 310,
      seed: 67,
      c: "本地文件",
    },
    {
      id: "l7",
      t: "冬至（钢琴独奏）",
      d: 242,
      src: "local",
      fmt: "FLAC",
      size: "39.4 MB",
      created: "2026-06-21",
      dir: "~/Music/现场录音",
      h: 60,
      seed: 71,
      c: "本地文件",
    },
  ];
  L.localDirs = ["全部目录", "~/Music/现场录音", "~/Music/吉他", "~/Music/未发行"];
  L.anyTrack = id => L.tracks.find(t => t.id === id) || L.locals.find(t => t.id === id) || L.tracks[0];

  /* 播放列表：收藏夹 / 合集 / 系列 统一为同一种「节目单」 */
  const P = (id, title, n, kind, pub, desc, hue, extra) =>
    Object.assign({ id, title, n, kind, pub, desc, hue, owner: "我", tracks: [] }, extra || {});
  L.playlists = {
    created: [
      P("p1", "默认收藏夹", 48, "fav", "公开", "系统自动创建的收藏夹。", 210, {
        def: true,
        tracks: ["t1", "t2", "t3", "t6", "t8", "t10", "t12", "t14", "t17", "t21", "t24", "t28"],
      }),
      P("p2", "通勤循环", 23, "fav", "私密", "地铁上听完一遍刚好到站。", 28, {
        tracks: ["t1", "t4", "t6", "t11", "t15", "t17", "t19", "t20", "t22", "t24", "t27"],
      }),
      P("p3", "深夜写代码", 61, "fav", "公开", "无人声优先，节奏稳定。", 262, {
        tracks: ["t7", "t9", "t13", "t14", "t16", "t21", "t25", "t26"],
      }),
      P("p4", "吉他指弹精选", 32, "season", "公开", "河口吉他社的指弹合集，持续更新。", 18, {
        tracks: ["t6", "t19", "t3", "t15"],
      }),
      P("p5", "合成器入门", 12, "series", "公开", "从第一台硬件合成器讲起。", 300, {
        tracks: ["t9", "t13", "t16", "t25", "t26"],
      }),
      P("p6", "2026 现场合集", 9, "season", "私密", "今年看过的现场。", 96, { tracks: ["t8", "t18", "t28"] }),
    ],
    followed: [
      P("p7", "独立乐队巡礼", 36, "fav", "公开", "每周更新一支独立乐队的代表作。", 340, {
        owner: "白日梦乐队",
        tracks: ["t3", "t15", "t22", "t2", "t23"],
      }),
      P("p8", "城市民谣地图", 28, "fav", "公开", "按城市整理的民谣现场。", 176, {
        owner: "小满音乐",
        tracks: ["t4", "t11", "t20", "t27"],
      }),
      P("p9", "电影感配乐", 41, "season", "公开", "器乐与氛围，适合阅读时听。", 188, {
        owner: "潮汐计划",
        tracks: ["t10", "t14", "t21", "t24"],
      }),
      P("p10", "Lo-Fi 读书会", 19, "series", "公开", "慢节奏，周末更新。", 240, {
        owner: "凌晨四点",
        tracks: ["t7", "t13", "t25"],
      }),
    ],
  };
  /* 设计验收样本：长标题、无封面、超大播放量、多分P。只在参考图与压测里使用。 */
  L.stressPlaylist = {
    id: "pStress",
    title: "长标题与极端数据（设计验收样本）",
    n: 3,
    kind: "fav",
    pub: "公开",
    desc: "检查截断、无封面占位、超大播放量与多分P排版。",
    hue: 30,
    owner: "我",
    tracks: ["t29", "t30", "t31"],
  };
  L.playlist = id =>
    [...L.playlists.created, ...L.playlists.followed].find(p => p.id === id) ||
    (id === "pStress" ? L.stressPlaylist : L.playlists.created[0]);

  /* B 站历史（不是「最近常听」） */
  L.history = [
    { t: "t12", at: "今天 21:14", pct: 0.62, part: 2 },
    { t: "t1", at: "今天 18:40", pct: 1 },
    { t: "t7", at: "昨天 23:02", pct: 0.35, part: 1 },
    { t: "t26", at: "昨天 22:31", pct: 0.8, part: 3 },
    { t: "t18", at: "12 月 6 日", pct: 1 },
    { t: "t9", at: "12 月 5 日", pct: 0.48 },
    { t: "t3", at: "12 月 4 日", pct: 1 },
    { t: "t21", at: "12 月 2 日", pct: 0.2 },
    { t: "l1", at: "11 月 30 日", pct: 1 },
    { t: "t24", at: "11 月 28 日", pct: 0.9 },
  ];
  L.histRanges = ["全部时间", "今天", "昨天", "近一周", "近 30 天", "自定义"];

  /* 下载任务：九种状态 */
  L.downloads = [
    { id: "d1", t: "t12", type: "audio", q: "无损 Flac", state: "downloading", pct: 0.46 },
    { id: "d2", t: "t7", type: "audio", q: "Hi-Res", state: "downloading", pct: 0.12 },
    { id: "d3", t: "t26", type: "video", q: "1080P", state: "mergePaused", pct: 1 },
    {
      id: "d4",
      t: "t1",
      type: "audio",
      q: "无损 Flac",
      state: "completed",
      pct: 1,
      path: "~/Music/lili/夏夜的风.flac",
    },
    { id: "d5", t: "t8", type: "audio", q: "192K", state: "completed", pct: 1, path: "~/Music/lili/山谷回声.m4a" },
    {
      id: "d6",
      t: "t18",
      type: "video",
      q: "1080P",
      state: "completed",
      pct: 1,
      path: "~/Music/lili/潮汐（现场版）.mp4",
    },
    {
      id: "d7",
      t: "t9",
      type: "audio",
      q: "无损 Flac",
      state: "failed",
      pct: 0.7,
      err: "音频流地址已过期，重新解析后可重试。",
    },
    { id: "d8", t: "t21", type: "audio", q: "192K", state: "waiting", pct: 0 },
    { id: "d9", t: "t3", type: "audio", q: "无损 Flac", state: "converting", pct: 0.9 },
  ];
  L.dlState = {
    waiting: ["等待中", ""],
    downloading: ["下载中", "run"],
    downloadPaused: ["已暂停", ""],
    merging: ["合并中", "run"],
    mergePaused: ["合并已暂停", ""],
    converting: ["转换中", "run"],
    convertPaused: ["转换已暂停", ""],
    completed: ["已完成", "ok"],
    failed: ["失败", "bad"],
  };

  /* 关注分组 */
  L.groups = [
    { id: "g0", name: "全部关注", n: 8 },
    { id: "g1", name: "乐队", n: 4 },
    { id: "g2", name: "合成器", n: 2 },
    { id: "g3", name: "现场", n: 2 },
  ];

  /* 关注动态 */
  L.feed = [
    { id: "f1", c: "c2", at: "12 分钟前", text: "新现场录音上传了，耳机里听得到观众席的呼吸。", t: "t12" },
    { id: "f2", c: "c1", at: "2 小时前", text: "冬至的钢琴独奏版，弹给还没睡的人。", t: "t24" },
    { id: "f3", c: "c10", at: "昨天", text: "夜航的最终混音版本。", t: "t21" },
    { id: "f4", c: "c7", at: "昨天", text: "凌晨四点的城市，加长版补上了。", t: "t7" },
    { id: "f5", c: "c6", at: "12 月 6 日", text: "练习曲 No.3 的指弹谱整理好了。", t: "t19" },
    { id: "f6", c: "c8", at: "12 月 5 日", text: "山谷回声 · 冬夜现场。", t: "t8" },
  ];

  /* 歌词：演示用，按曲目种子取行 */
  const POOL = [
    "风从窗缝里进来",
    "把灯调暗一点",
    "街角的便利店还亮着",
    "我们没有说再见",
    "潮水退回昨天",
    "磁带转到尽头",
    "凌晨四点的城市",
    "只有路灯醒着",
    "把心事折成纸飞机",
    "落在你看不见的地方",
    "夏天又来了一次",
    "而我还在原地",
    "慢一点也没关系",
    "船会等到天亮",
    "月亮搬到了阳台",
    "雨停的时候",
    "所有声音都变轻",
    "像有人在远处弹琴",
    "最后一班渡轮",
    "载走了整条街的灯",
    "如果时间可以倒带",
    "我想再听一遍",
    "那一年夏夜的风",
    "和你说过的晚安",
  ];
  L.lyrics = t => {
    if (t.src === "local") return []; // 本地文件没有歌词来源
    const n = 14 + (t.seed % 5 || 2);
    const out = [];
    for (let i = 0; i < n; i++) {
      const idx = (t.seed * (i + 3) + i * 7) % POOL.length;
      out.push({ time: Math.round((t.d * (i + 1)) / (n + 1)), text: POOL[idx] });
    }
    return out;
  };

  /* 搜索建议与历史 */
  L.suggest = [
    "夏夜的风",
    "夏夜的风 现场",
    "潮汐",
    "潮汐 现场版",
    "凌晨四点的城市",
    "指弹 练习曲",
    "合成器 入门",
    "冬至 钢琴",
  ];
  L.searchHistory = ["夏夜的风", "指弹", "潮汐 现场版", "合成器"];
  L.hotWords = ["夏夜的风", "潮汐", "凌晨四点的城市", "指弹 练习曲", "环形山", "夜航"];

  /* 设置项（与现状一致：不含主题色、圆角、频谱等未接线项） */
  L.settings = {
    general: [
      {
        sec: "外观与显示",
        rows: [
          {
            k: "displayMode",
            title: "数据显示样式",
            desc: "选择媒体内容的显示样式",
            type: "seg",
            opts: [
              ["list", "列表"],
              ["grid", "网格"],
              ["compact", "紧凑"],
            ],
          },
          {
            k: "font",
            title: "字体",
            desc: "选择界面显示的字体",
            type: "select",
            opts: ["系统默认", "PingFang SC", "HarmonyOS Sans SC", "Noto Sans CJK SC"],
          },
        ],
      },
      {
        sec: "搜索与系统行为",
        rows: [
          { k: "searchHistory", title: "显示搜索历史", desc: "在搜索框中显示搜索历史记录", type: "switch", on: true },
          {
            k: "close",
            title: "窗口关闭",
            desc: "选择窗口关闭时的行为",
            type: "select",
            opts: ["隐藏到托盘", "直接退出"],
          },
          { k: "autoStart", title: "开机自启动", desc: "系统登录后自动启动应用", type: "switch", on: false },
        ],
      },
      {
        sec: "我的音乐显示",
        rows: [
          {
            k: "libShow",
            title: "在「我的音乐」中显示",
            desc: "取消勾选的播放列表不会出现在音乐库中",
            type: "checks",
            groups: [
              [
                "我创建的",
                [
                  ["默认收藏夹", true],
                  ["通勤循环", true],
                  ["深夜写代码", true],
                  ["吉他指弹精选", true],
                  ["合成器入门", false],
                  ["2026 现场合集", true],
                ],
              ],
              [
                "我追的",
                [
                  ["独立乐队巡礼", true],
                  ["城市民谣地图", true],
                  ["电影感配乐", true],
                  ["Lo-Fi 读书会", false],
                ],
              ],
            ],
          },
        ],
      },
    ],
    playback: [
      {
        sec: "播放偏好",
        rows: [
          {
            k: "quality",
            title: "音质偏好",
            desc: "优先获取的音频流清晰度",
            type: "select",
            opts: ["自动", "无损", "高品质", "中等", "低品质"],
          },
          {
            k: "report",
            title: "上报本机播放记录",
            desc: "将播放进度同步到 Bilibili 服务器",
            type: "switch",
            on: true,
          },
        ],
      },
      {
        sec: "自动暂停",
        rows: [
          {
            k: "lock",
            title: "锁屏或休眠时暂停",
            desc: "人离开电脑时自动静音，回来不会突然出声",
            type: "switch",
            on: true,
          },
          {
            k: "device",
            title: "耳机或音频输出设备断开时暂停",
            desc: "拔出耳机或蓝牙断开时停止播放",
            type: "switch",
            on: true,
          },
          {
            k: "resume",
            title: "解锁后自动继续播放",
            desc: "仅当刚才由系统暂停、且没有切换歌曲时生效",
            type: "switch",
            on: false,
          },
        ],
      },
    ],
    download: [
      {
        sec: "下载与本地工具",
        rows: [
          { k: "dlPath", title: "下载目录", desc: "音视频保存的位置", type: "path", val: "~/Music/lili" },
          {
            k: "ffmpeg",
            title: "FFmpeg 路径",
            desc: "手动指定 FFmpeg 可执行文件路径",
            type: "path",
            val: "/opt/homebrew/bin/ffmpeg（已自动检测）",
          },
        ],
      },
    ],
    shortcut: {
      rows: [
        ["播放/暂停", "⌘ P", "⌘ ⌥ P"],
        ["上一首", "⌘ ←", "⌘ ⌥ ←"],
        ["下一首", "⌘ →", "⌘ ⌥ →"],
        ["音量加", "⌘ ↑", "⌘ ⌥ ↑"],
        ["音量减", "⌘ ↓", "⌘ ⌥ ↓"],
        ["切换 mini/完整模式", "⌘ M", "⌘ ⌥ M"],
      ],
    },
    advanced: [
      {
        sec: "网络代理",
        rows: [
          {
            k: "proxyType",
            title: "代理类型",
            desc: "为应用访问在线服务配置代理连接",
            type: "seg",
            opts: [
              ["none", "不使用"],
              ["http", "HTTP"],
              ["s4", "SOCKS4"],
              ["s5", "SOCKS5"],
            ],
          },
          { k: "host", title: "主机", desc: "", type: "input", val: "127.0.0.1" },
          { k: "port", title: "端口", desc: "1–65535", type: "input", val: "7890" },
          { k: "user", title: "用户名（可选）", desc: "", type: "input", val: "" },
          { k: "pass", title: "密码（可选）", desc: "仅 HTTP / SOCKS5 生效", type: "input", val: "" },
        ],
      },
    ],
  };
  L.settingsTabs = [
    ["general", "常规"],
    ["playback", "播放"],
    ["download", "下载与本地"],
    ["shortcut", "快捷键"],
    ["advanced", "高级"],
    ["about", "关于"],
  ];
})();
