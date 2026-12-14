# stage 壳层与舞台（S2）

> 设计真值：`docs/proposals/stage-2026-12/README.md` §1、§3、§5 与 `prototype/`。
> 页面内容在 S3–S5 逐屏迁移；本目录只负责壳层、舞台与灯光。

## 结构

```
src/layout/stage/
  shell.tsx        .win 网格（左轨 / 浏览区 / 舞台 / 灯带）
  rail.tsx         五目的地 + 更多 + 设置 + 账户
  topbar.tsx       返回 / 搜索 / 更新提示
  search.tsx       ⌘K、建议、历史、提交
  stage.tsx        舞台：封面 / 信息 / 进度 / 传输 / 工具 / 面板
  panels.tsx       歌词 / 分P / 队列
  strip.tsx        工作灯灯带
  stage-shell.css  壳层与舞台样式（颜色只消费 stage 令牌）
src/store/stage-ui.ts    lights / panel / video / videoPanel / partQuery
src/features/player/stage-track.ts  播放 store → 舞台只读视图
```

## 灯光契约

| `data-lights` | 网格 | 行为 |
| --- | --- | --- |
| `house` | `72px minmax(0,1fr) 360px` | 常驻舞台；土地上歌词 / 分P / 队列页签 |
| `work` | `72px minmax(0,1fr) 56px` | 舞台收起为灯带，带进度线与传输控件 |
| `dark` | `1fr` | 左轨与浏览区隐藏；封面左、歌词中、队列/分P右 |

暗场视频：`video && !videoPanel` 时舞台加 `video-on`，面板收起；右上角「歌词」按钮展开。

## 交互

- 行双击 / 播放由页面在 S3 接入；舞台传输直接调用 `play-list` store。
- 歌词点击跳转；分P 点击播放对应 `PlayData`；队列播放 / 下一首 / 移除 / 清空。
- 空格播放 / 暂停，⌘K 搜索；菜单 Esc 关闭。
- 舞台光 `--tint` / `--tint-rgb` 只在换歌时取一次；失败回退 212 / 20% / 55%。

## 验证（2026-12-14）

浏览器实测 1280×800 与 1200×800：

- 场灯 `72 / 848 / 360`、`72 / 768 / 360`；工作灯 `72 / 1072 / 56`；暗场 `1200` 单列。
- 房屋 → 暗场 → 场灯 → 工作灯 → 场灯往返，网格宽度回到原值，无纵向溢出。
- 歌词 / 分P / 队列切换、暗场 `show-parts` / `show-queue`、视频 `video-on` 与展开、菜单与清空确认均可用。
