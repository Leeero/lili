/**
 * 验收夹具数据 —— 直接读取原型 `prototype/js/data.js`，再映射成实现侧的接口 DTO。
 *
 * 为什么从原型读：像素 / 文本比对要求两边「同一份内容」。手抄一遍数据必然漂移，
 * 原型改动后夹具也不会跟着变。这里只做「原型模型 → 服务响应」的字段映射。
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const DATA_FILE = path.join(ROOT, "docs/proposals/stage-2026-12/prototype/js/data.js");

const context = { window: {} };
vm.runInNewContext(readFileSync(DATA_FILE, "utf8"), context, { filename: DATA_FILE });
export const L = context.window.LILI;

const rankItem = (track, index) => ({
  music_title: track.t,
  music_id: track.id,
  music_corner: "",
  cid: `cid-${track.id}`,
  jump_url: "",
  author: track.c,
  bvid: track.bv,
  album: "",
  aid: track.id,
  id: index + 1,
  cover: "",
  score: 0,
  related_archive: {
    aid: track.id,
    bvid: track.bv,
    cid: `cid-${track.id}`,
    cover: "",
    title: track.t,
    uid: 1,
    username: track.c,
    vt_display: "",
    vv_count: track.p,
    is_vt: 0,
    fname: "",
    duration: track.d,
  },
});

const musicItem = track => ({
  id: Number(track.id.replace(/\D/g, "")) || 1,
  music_id: track.id,
  music_title: track.t,
  music_corner: "",
  publish_time: track.date ?? "2026-11-20",
  jump_url: "",
  priority: 0,
  rank: 1,
  wish_listen: false,
  wish_count: 0,
  cover: "",
  author: track.c,
  album: "",
  aid: track.id,
  cid: `cid-${track.id}`,
  bvid: track.bv,
  total_vv: track.p,
  duration: track.d,
});

const bannerItem = track => ({
  music_id: track.id,
  archive_title: track.t,
  music_corner: "",
  publish_time: track.date ?? "2026-11-20",
  jump_url: "",
  cover: "",
  author: track.c,
  aid: track.id,
  cid: `cid-${track.id}`,
  bvid: track.bv,
});

export const navUser = (isLogin = true) => ({
  code: 0,
  message: "0",
  ttl: 1,
  data: {
    isLogin,
    email_verified: 1,
    face: "",
    level_info: { current_level: 6, current_min: 0, current_exp: 0, next_exp: "--" },
    mid: 9,
    mobile_verified: 1,
    money: 0,
    moral: 70,
    official: { role: 0, title: "", desc: "", type: -1 },
    officialVerify: { type: -1, desc: "" },
    pendant: { pid: 0, name: "", image: "", expire: 0 },
    scores: 0,
    uname: "验收用户",
    vipDueDate: 0,
    vipStatus: 0,
    vipType: 0,
    vip_pay_type: 0,
    vip_theme_type: 0,
    vip_label: { path: "", text: "", label_theme: "", text_color: "", bg_style: 0, bg_color: "", border_color: "" },
    vip_avatar_subscript: 0,
    vip_nickname_color: "",
    wallet: { mid: 0, bcoin_balance: 0, coupon_balance: 0, coupon_due_time: 0 },
    has_shop: false,
    shop_url: "",
    allowance_count: 0,
    answer_status: 0,
    is_senior_member: 0,
    wbi_img: { img_url: "", sub_url: "" },
    is_jury: false,
  },
});

export const discoverFixtures = ({ empty = false } = {}) => {
  const tracks = empty ? [] : L.tracks;
  return {
    banner: { code: 0, message: "0", ttl: 1, data: { list: tracks.length ? [bannerItem(tracks[0])] : [] } },
    newMusic: {
      code: 0,
      message: "0",
      ttl: 1,
      data: { list: tracks.slice(1, 13).map(musicItem) },
    },
    rank: {
      code: 0,
      message: "0",
      ttl: 1,
      data: { list: tracks.slice(13, 25).map(rankItem) },
    },
  };
};

export const chartFixtures = ({ empty = false } = {}) => ({
  rank: {
    code: 0,
    message: "0",
    ttl: 1,
    data: { list: empty ? [] : L.tracks.slice(0, 20).map(rankItem) },
  },
});

export const playListSeed = (tracks = L.tracks.slice(0, 7)) => {
  const list = tracks.map((track, index) => ({
    id: track.id,
    type: "audio",
    sid: 1000 + index,
    title: track.t,
    ownerName: track.c,
    duration: track.d,
    bvid: track.bv,
    cid: `cid-${track.id}`,
  }));
  return {
    state: {
      volume: 0.8,
      isMuted: false,
      playMode: 2,
      rate: 1,
      duration: tracks[0]?.d ?? 0,
      list,
      playId: list[0]?.id,
      shouldKeepPagesOrderInRandomPlayMode: true,
      isPlaying: true,
    },
    version: 0,
  };
};

const favoriteItem = (playlist, type, mid) => ({
  id: Number(playlist.id.replace(/\D/g, "")) || 1,
  fid: Number(playlist.id.replace(/\D/g, "")) || 1,
  mid,
  attr: playlist.pub === "私密" ? 1 : 0,
  title: playlist.title,
  cover: "",
  upper: { mid, name: "", face: "", vip_type: 0 },
  cover_type: 0,
  cnt_info: { collect: playlist.n, play: 0, thumb_up: 0, share: 0 },
  type,
  intro: playlist.desc,
  ctime: 0,
  mtime: 0,
  state: 0,
  fav_state: 0,
  like_state: 0,
  media_count: playlist.n,
});

const seasonMeta = playlist => ({
  season_id: Number(playlist.id.replace(/\D/g, "")) || 1,
  name: playlist.title,
  cover: "",
  mid: playlist.owner === "我" ? 9 : 10,
  total: playlist.n,
});

const seriesMeta = playlist => ({
  series_id: Number(playlist.id.replace(/\D/g, "")) || 1,
  name: playlist.title,
  cover: "",
  mid: playlist.owner === "我" ? 9 : 10,
  total: playlist.n,
});

export const libraryFixtures = ({ empty = false } = {}) => {
  const playlistList = playlistFixtures({ empty });
  const own = L.playlists.created;
  const followed = L.playlists.followed;
  const ownFav = own.filter(p => p.kind === "fav");
  const ownSeason = own.filter(p => p.kind === "season");
  const ownSeries = own.filter(p => p.kind === "series");
  const followedFav = followed.filter(p => p.kind === "fav");
  const followedSeason = followed.filter(p => p.kind === "season");
  const followedSeries = followed.filter(p => p.kind === "series");
  return {
    navnum: { code: 0, message: "0", ttl: 1, data: { favourite: { master: empty ? 0 : ownFav.length } } },
    created: {
      code: 0,
      message: "0",
      ttl: 1,
      data: {
        count: empty ? 0 : ownFav.length,
        list: empty ? [] : ownFav.map(p => favoriteItem(p, 11, 9)),
      },
    },
    collected: {
      code: 0,
      message: "0",
      ttl: 1,
      data: {
        count: empty ? 0 : followedFav.length + followedSeason.length + followedSeries.length,
        list: empty
          ? []
          : [
              ...followedFav.map(p => favoriteItem(p, 11, 10)),
              ...followedSeason.map(p => favoriteItem(p, 21, 10)),
              ...followedSeries.map(p => favoriteItem(p, 31, 10)),
            ],
      },
    },
    seasons: {
      code: 0,
      message: "0",
      ttl: 1,
      data: {
        items_lists: {
          page: { total: empty ? 0 : ownSeason.length + ownSeries.length },
          seasons_list: empty ? [] : ownSeason.map(p => ({ meta: seasonMeta(p) })),
          series_list: empty ? [] : ownSeries.map(p => ({ meta: seriesMeta(p) })),
        },
      },
    },
    // 我的音乐改成「左栏播放列表 + 右栏内容」后，进页就要拉所选收藏夹的
    // info 与媒体列表；夹具沿用播放列表详情那一份，保证右栏有内容可看。
    info: playlistList.info,
    list: playlistList.list,
  };
};

const mediaItem = (track, index) => ({
  id: Number(track.id.replace(/\D/g, "")) || index + 1,
  type: 2,
  title: track.t,
  cover: "",
  intro: "",
  page: 1,
  duration: track.d,
  upper: { mid: 1, name: track.c, face: "" },
  attr: 0,
  cnt_info: { collect: 0, play: track.p, danmaku: 0 },
  link: "",
  ctime: 0,
  pubtime: 0,
  fav_time: 1764000000 - index * 86400,
  bv_id: track.bv,
  bvid: track.bv,
  season: null,
});

export const playlistFixtures = ({ empty = false } = {}) => {
  const playlist = L.playlist("p2");
  const tracks = empty ? [] : playlist.tracks.map(id => L.track(id));
  const info = {
    id: 2,
    fid: 2,
    mid: 9,
    attr: 1,
    title: playlist.title,
    cover: "",
    upper: { mid: 9, name: "我", face: "", vip_type: 0 },
    cover_type: 0,
    cnt_info: { collect: playlist.n, play: 0, thumb_up: 0, share: 0 },
    type: 11,
    intro: playlist.desc,
    ctime: 0,
    mtime: 0,
    state: 0,
    fav_state: 0,
    like_state: 0,
    media_count: empty ? 0 : tracks.length,
  };
  return {
    info: { code: 0, message: "0", ttl: 1, data: info },
    list: {
      code: 0,
      message: "0",
      ttl: 1,
      data: { info, medias: tracks.map(mediaItem), has_more: false, ttl: 0 },
    },
  };
};

export const trackFixtures = (track = L.track("t1")) => ({
  view: {
    code: 0,
    message: "0",
    ttl: 1,
    data: {
      bvid: track.bv,
      aid: Number(track.id.replace(/\D/g, "")) || 1,
      videos: 1,
      tid: 0,
      tname: track.zone || "音乐 · 流行",
      copyright: 1,
      pic: "",
      title: track.t,
      pubdate: 1795737600,
      ctime: 1795737600,
      desc: `${track.t}，收录于 2026-11-28 的录音。\n录音 / 混音：${track.c}\n如果你喜欢这首，可以在 B 站给原作者点赞支持。`,
      desc_v2: null,
      state: 0,
      duration: track.d,
      rights: {
        bp: 0,
        elec: 0,
        download: 0,
        movie: 0,
        pay: 0,
        hd5: 0,
        no_reprint: 0,
        autoplay: 0,
        ugc_pay: 0,
        is_cooperation: 0,
        ugc_pay_preview: 0,
        no_background: 0,
        arc_pay: 0,
        pay_free_watch: 0,
      },
      owner: { mid: 1, name: track.c, face: "" },
      stat: {
        aid: 1,
        view: track.p,
        danmaku: track.dm ?? 0,
        reply: track.reply ?? 0,
        favorite: track.fav ?? 0,
        coin: track.coins ?? 0,
        share: 0,
        now_rank: 0,
        his_rank: 0,
        like: track.likes ?? 0,
        dislike: 0,
        evaluation: "",
        argue_msg: "",
      },
      dynamic: "",
      cid: 1001,
      dimension: { width: 1920, height: 1080, rotate: 0 },
      premiere: null,
      teenage_mode: 0,
      is_chargeable_season: false,
      is_story: false,
      no_cache: false,
      pages: [{ cid: 1001, page: 1, part: track.t, duration: track.d, first_frame: "" }],
      subtitle: { allow_submit: false, list: [] },
      staff: null,
      is_season_display: false,
      user_garb: {},
      honor_reply: {},
      like_icon: "",
      need_jump_bv: false,
    },
  },
});

const searchVideoItem = track => ({
  aid: Number(track.id.replace(/\D/g, "")) || 1,
  bvid: track.bv,
  title: track.t,
  author: track.c,
  pic: "",
  mid: 1,
  pubdate: 1764000000,
  play: track.p,
  video_review: track.dm ?? 0,
  favorites: track.fav ?? 0,
  review: track.reply ?? 0,
  duration: track.d,
});

const searchUserItem = (creator, index) => ({
  mid: 100 + index,
  uname: creator.name,
  usign: creator.sign,
  fans: creator.fans,
  videos: 12,
  level: creator.level,
  upic: "",
  official_verify: { type: creator.verified ? 0 : -1, desc: creator.verified || "" },
});

const searchPage = result => ({
  seid: 1,
  page: 1,
  pagesize: result.length,
  numResults: result.length,
  numPages: 1,
  result,
});

export const searchFixtures = ({ empty = false } = {}) => {
  const videos = empty ? [] : L.tracks.slice(0, 15).map(searchVideoItem);
  const users = empty ? [] : L.creators.slice(0, 4).map(searchUserItem);
  return {
    video: { code: 0, message: "0", ttl: 1, data: searchPage(videos) },
    user: { code: 0, message: "0", ttl: 1, data: searchPage(users) },
    relations: {
      code: 0,
      message: "0",
      ttl: 1,
      data: Object.fromEntries(L.creators.slice(0, 4).map((_, index) => [100 + index, { attribute: 2 }])),
    },
  };
};

const FOLLOW_GROUP = { c1: 1, c2: 1, c3: 1, c6: 1, c4: 2, c7: 2, c8: 3, c10: 3 };

const followItem = creator => ({
  mid: 100 + L.creators.indexOf(creator),
  attribute: 2,
  mtime: 1764000000,
  tag: [FOLLOW_GROUP[creator.id]].filter(Boolean),
  special: 0,
  uname: creator.name,
  face: "",
  sign: creator.sign,
  official_verify: { type: creator.verified ? 0 : -1, desc: creator.verified || "" },
  vip: {
    vipType: 0,
    vipDueDate: 0,
    dueRemark: "",
    accessStatus: 0,
    vipStatus: 0,
    vipStatusWarn: "",
    themeType: 0,
    label: { path: "", text: "", label_theme: "" },
  },
});

export const followFixtures = ({ empty = false } = {}) => {
  const creators = L.creators.filter(c => FOLLOW_GROUP[c.id]);
  const counts = [1, 2, 3].map(group => creators.filter(c => FOLLOW_GROUP[c.id] === group).length);
  return {
    tags: {
      code: 0,
      message: "0",
      ttl: 1,
      data: empty
        ? []
        : [
            { tagid: 0, name: "默认分组", count: creators.length, tip: "" },
            { tagid: 1, name: "乐队", count: counts[0], tip: "" },
            { tagid: 2, name: "合成器", count: counts[1], tip: "" },
            { tagid: 3, name: "现场", count: counts[2], tip: "" },
          ],
    },
    followings: {
      code: 0,
      message: "0",
      ttl: 1,
      data: { list: empty ? [] : creators.map(followItem), total: empty ? 0 : creators.length, re_version: 0 },
    },
  };
};

const historyItem = (entry, index) => {
  const track = L.anyTrack(entry.t);
  const offsets = [1800, 10800, 72000, 93600, 5 * 86400, 6 * 86400, 7 * 86400, 9 * 86400, 11 * 86400, 13 * 86400];
  const viewAt = Math.floor(Date.now() / 1000) - offsets[index % offsets.length];
  return {
    title: track.t,
    long_title: "",
    cover: "",
    covers: null,
    uri: "",
    history: {
      oid: Number(track.id.replace(/\D/g, "")) || index + 1,
      bvid: track.bv,
      page: entry.part ?? 1,
      cid: 1000 + index,
      part: entry.part ? `${track.t}（P${entry.part}）` : "",
      business: "archive",
      dt: 2,
    },
    videos: track.parts ?? 1,
    author_name: track.c,
    author_face: "",
    author_mid: 1,
    view_at: viewAt,
    progress: Math.round((track.d ?? 200) * (entry.pct ?? 0)),
    badge: "",
    show_title: entry.part ? `${track.t}（P${entry.part}）` : "",
    duration: track.d,
    tag_name: track.zone || "音乐",
    is_fav: 0,
    kid: 1,
    live_status: 0,
  };
};

export const historyFixtures = ({ empty = false } = {}) => ({
  list: {
    code: 0,
    message: "0",
    ttl: 1,
    data: {
      has_more: false,
      page: { pn: 1, total: 1 },
      list: empty ? [] : L.history.map(historyItem),
    },
  },
});

const arcItem = track => ({
  aid: Number(track.id.replace(/\D/g, "")) || 1,
  bvid: track.bv,
  title: track.t,
  description: "",
  pic: "",
  author: track.c,
  mid: 1,
  created: 1764000000,
  length: `${Math.floor(track.d / 60)}:${String(track.d % 60).padStart(2, "0")}`,
  play: track.p,
  video_review: track.dm ?? 0,
  favorites: track.fav ?? 0,
  comment: track.reply ?? 0,
  is_pay: 0,
  is_union_video: 0,
});

export const creatorFixtures = ({ empty = false, blocked = false } = {}) => {
  const creator = L.creator("c1");
  const posts = empty ? [] : ["t1", "t17", "t24", "t31"].map(id => L.track(id));
  return {
    info: {
      code: 0,
      message: "0",
      ttl: 1,
      data: {
        mid: 100,
        name: creator.name,
        sex: "保密",
        face: "",
        face_nft: 0,
        face_nft_type: 0,
        sign: creator.sign,
        level: creator.level,
        fans_badge: false,
        fans_medal: { show: false, wear: false, medal: null },
        official: {
          role: 0,
          title: creator.verified || "",
          desc: creator.verified || "",
          type: creator.verified ? 0 : -1,
        },
        vip: {
          type: 0,
          status: 0,
          due_date: 0,
          pay_type: 0,
          theme_type: 0,
          label: {
            path: "",
            text: "",
            label_theme: "",
            text_color: "",
            bg_style: 0,
            bg_color: "",
            border_color: "",
            use_img_label: false,
            img_label_uri_hans: "",
            img_label_uri_hant: "",
          },
          avatar_subscript: 0,
          nickname_color: "",
        },
        pendant: { pid: 0, name: "", image: "", expire: 0, image_enhance: "", image_enhance_frame: "" },
        nameplate: { nid: 0, name: "", image: "", image_small: "", level: "", condition: "" },
        is_followed: !blocked,
      },
    },
    relation: { code: 0, message: "0", ttl: 1, data: { relation: { attribute: blocked ? 128 : 2 } } },
    stat: { code: 0, message: "0", ttl: 1, data: { mid: 100, following: 12, follower: creator.fans } },
    setting: {
      code: 0,
      message: "0",
      ttl: 1,
      data: { privacy: { fav_video: true, coins_video: false, likes_video: false, bangumi: true, played_game: false } },
    },
    arcs: {
      code: 0,
      message: "0",
      ttl: 1,
      data: { list: { vlist: posts.map(arcItem) }, page: { pn: 1, ps: 30, count: posts.length } },
    },
  };
};

const MB = 1024 * 1024;

export const localMusicFixture = ({ empty = false, status } = {}) => ({
  localMusicStatus: status,
  localMusic: empty
    ? []
    : L.locals.map(item => ({
        id: item.id,
        path: `/Users/me/Music/${item.dir.split("/").at(-1)}/${item.t}.${item.fmt.toLowerCase()}`,
        dir: item.dir,
        title: item.t,
        size: Math.round(Number.parseFloat(item.size) * 1_000_000),
        format: item.fmt,
        duration: item.d,
        createdTime: new Date("2026-11-02").getTime() - L.locals.indexOf(item) * 86_400_000,
      })),
  store: {
    "app-settings": {
      appSettings: {
        localMusicDirs: empty ? [] : ["~/Music/现场录音", "~/Music/吉他", "~/Music/未发行"],
      },
    },
  },
});

export const downloadsFixture = ({ empty = false, status } = {}) => ({
  downloadsStatus: status,
  downloads: empty
    ? []
    : L.downloads.map((task, index) => {
        const track = L.anyTrack(task.t);
        return {
          id: task.id,
          outputFileType: task.type,
          title: track.t,
          cover: "",
          bvid: track.bv,
          cid: `cid-${track.id}`,
          sid: String(1000 + index),
          status: task.state,
          createdTime: 1764000000 - index * 3600,
          audioCodecs: task.q,
          videoResolution: task.type === "video" ? task.q : undefined,
          savePath: task.path,
          totalBytes: 40 * MB,
          downloadProgress: Math.round((task.pct ?? 0) * 100),
          mergeProgress: task.state === "mergePaused" ? 60 : undefined,
          convertProgress: task.state === "converting" ? Math.round((task.pct ?? 0) * 100) : undefined,
          error: task.err,
        };
      }),
});

export const trayFixture = ({ empty = false } = {}) => ({
  trayItems: empty
    ? [{ type: "normal", label: "未在播放", enabled: false, checked: false }]
    : [
        { type: "normal", label: "夏夜的风", enabled: false, checked: false },
        { type: "separator", label: "", enabled: false, checked: false },
        { type: "normal", label: "暂停", action: "toggle", enabled: true, checked: false },
        { type: "normal", label: "上一曲", action: "prev", enabled: true, checked: false },
        { type: "normal", label: "下一曲", action: "next", enabled: true, checked: false },
        { type: "separator", label: "", enabled: false, checked: false },
        { type: "checkbox", label: "静音", action: "mute", enabled: true, checked: false },
        { type: "normal", label: "迷你播放器", action: "mini", enabled: true, checked: false },
        { type: "normal", label: "隐藏主界面", action: "trayHide", enabled: true, checked: false },
        { type: "separator", label: "", enabled: false, checked: false },
        { type: "normal", label: "设置…", action: "go", enabled: true, checked: false },
        { type: "normal", label: "退出 lili", action: "quit", enabled: true, checked: false },
      ],
});

const expired = { code: -101, message: "账号未登录", ttl: 1, data: null };

export const libraryExpiredFixtures = () => ({
  navnum: expired,
  created: expired,
  collected: expired,
  seasons: expired,
});

export const playlistExpiredFixtures = () => ({ info: expired, list: expired });

export const followExpiredFixtures = () => ({
  tags: followFixtures().tags,
  followings: expired,
});

export const historyExpiredFixtures = () => ({ list: expired });
