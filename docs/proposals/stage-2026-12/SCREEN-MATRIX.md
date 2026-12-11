# 屏幕矩阵（「场灯」）

> 由 `tools/design-fidelity/stage/screens.json` 生成，请勿手改。
> 生成命令：`node tools/design-fidelity/stage/matrix.mjs`
> 设计真值：`docs/proposals/stage-2026-12/prototype/`（版本 2026-12-11）

## 读法

- 每个状态在采集器里有一个稳定 id：`screen/state`；参考图文件名是 `screen__state__width.png`（width = 1280 / 1200）。
- 标 `—` 的状态在该屏不适用（例如队列页没有「未登录」态）；实现时不得自行补一个。
- 实现路由以 `src/routes.tsx` 落地时为准；舞台的三种灯光是壳层状态，不是路由（见下表「舞台变体」）。
- **没有行 = 不允许实现。** 新增界面先加 `screens` / `variants` / `overlays`，再实现。

## 屏幕 × 状态

| 屏幕 | 实现路由 | 默认 | 空 | 加载 | 错误 | 未登录 | 登录失效 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| discover | / | `discover/default` | `discover/empty` | `discover/loading` | `discover/error` | `discover/guest` | — |
| chart | /chart | `chart/default` | `chart/empty` | `chart/loading` | `chart/error` | `chart/guest` | — |
| library | /library | `library/default` | `library/empty` | `library/loading` | `library/error` | `library/guest` | `library/expired` |
| playlist | /collection/:id?type= | `playlist/default` | `playlist/empty` | `playlist/loading` | `playlist/error` | `playlist/guest` | `playlist/expired` |
| track | /track/:bvid | `track/default` | `track/empty` | `track/loading` | `track/error` | `track/guest` | — |
| local | /local-music | `local/default` | `local/empty` | `local/loading` | `local/error` | — | — |
| downloads | /download-list | `downloads/default` | `downloads/empty` | `downloads/loading` | `downloads/error` | — | — |
| search | /search | `search/default` | `search/empty` | `search/loading` | `search/error` | `search/guest` | — |
| queue | /queue | `queue/default` | `queue/empty` | — | — | — | — |
| follow | /follow | `follow/default` | `follow/empty` | `follow/loading` | `follow/error` | `follow/guest` | `follow/expired` |
| creator | /user/:id | `creator/default` | `creator/empty` | `creator/loading` | `creator/error` | `creator/guest` | — |
| history | /history | `history/default` | `history/empty` | `history/loading` | `history/error` | `history/guest` | `history/expired` |
| settings | /settings | `settings/default` | — | `settings/loading` | `settings/error` | `settings/guest` | — |
| mini | /mini-player | `mini/default` | `mini/empty` | — | — | — | — |
| tray | /tray-menu | `tray/default` | `tray/empty` | — | — | — | — |
| notfound | * | `notfound/default` | — | — | — | — | — |

## 舞台变体（壳层状态）

| id | 屏幕 | 设置 |
| --- | --- | --- |
| library/followed | library | LILI.S.libTab='followed' |
| playlist/season | playlist | LILI.S.plId='p4' |
| track/parts | track | LILI.S.trId='t7' |
| search/video | search | LILI.S.sTab='video' |
| search/user | search | LILI.S.sTab='user' |
| queue/local | queue | LILI.S.qTab='local' |
| follow/updates | follow | LILI.S.fTab='updates' |
| settings/general | settings | LILI.S.setTab='general' |
| settings/playback | settings | LILI.S.setTab='playback' |
| settings/download | settings | LILI.S.setTab='download' |
| settings/shortcut | settings | LILI.S.setTab='shortcut' |
| settings/advanced | settings | LILI.S.setTab='advanced' |
| settings/about | settings | LILI.S.setTab='about' |
| stage/dark-lyrics | discover | LILI.S.lights='dark';LILI.S.panel='lyrics' |
| stage/dark-queue | discover | LILI.S.lights='dark';LILI.S.panel='queue' |
| stage/dark-parts | discover | LILI.S.queue=['t7','t2','t3'];LILI.S.pos=0;LILI.S.time=40;LILI.S.part=0;LILI.S.lights='dark';LILI.S.panel='parts' |
| stage/work | discover | LILI.S.lights='work' |
| creator/blocked | creator | LILI.S.blocked=true |
| settings/shortcut-recording | settings | LILI.S.setTab='shortcut';LILI.S.keyEdit='播放/暂停' |
| settings/shortcut-conflict | settings | LILI.S.setTab='shortcut';LILI.S.keyEdit='播放/暂停';LILI.S.keyConflict=true |
| settings/advanced-applied | settings | LILI.S.setTab='advanced';LILI.S.proxyApplied=true |
| stage/dark-video | discover | LILI.S.lights='dark';LILI.S.panel='lyrics';LILI.S.video=true |
| stage/dark-video-panel | discover | LILI.S.lights='dark';LILI.S.panel='lyrics';LILI.S.video=true;LILI.S.videoPanel=true |
| playlist/stress | playlist | LILI.S.plId='pStress' |
| search/stress | search | LILI.S.sQ='夏';LILI.S.sTab='video' |
| queue/stress | queue | LILI.S.queue=Array.from({length:120},(_,i)=>['t1','t2','t3','t6','t8','t10'][i%6]) |

## 弹层

| id | 屏幕 | 操作 |
| --- | --- | --- |
| overlay/login-qr | library | .state [data-act="login"] |
| overlay/login-sms | library | .state [data-act="login"] → #overlay [data-act="loginTab"][data-key="sms"] |
| overlay/fav-picker | discover | .row[data-id="t2"] .row-actions [data-act="fav"] |
| overlay/download-select | playlist | [data-act="plMore"] → #overlay .menu-item[data-act="plBatch"] |
| overlay/playlist-edit | playlist | [data-act="plMore"] → #overlay .menu-item[data-act="plEdit"] |
| overlay/confirm-delete | history | .row [data-act="histDel"] |
| overlay/group-set | follow | [data-act="creatorMenu"] → #overlay .menu-item[data-act="groupSet"] |
| overlay/update | discover | [data-act="update"] |
| overlay/download-select-parts | playlist | [data-act="plMore"] → #overlay .menu-item[data-act="plBatch"] |
| overlay/update-progress | discover | [data-act="update"] → #overlay [data-act="updateGo"] |
| overlay/update-done | discover | [data-act="update"] → #overlay [data-act="updateGo"] → #overlay [data-act="updateDone"] |
| overlay/track-menu | discover | .row[data-id="t2"] .row-actions [data-act="menu"] |

## 采集与比对

```bash
# 参考图（原型 → out/ref-a），同时生成矩阵
pnpm capture:stage

# 确定性自检：连采两轮，|Δ|≤2 且超阈像素为 0
pnpm verify:stage
```

参考图是生成物（约 37 MB / 212 张），不入库；真值永远是原型与 `screens.json`。
实现侧比对在 S1 接入：同一 fixture、同一宽度下截真实应用，与 `out/ref-a` 逐图比较。
