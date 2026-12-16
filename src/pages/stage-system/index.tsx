import { useState, type ReactNode } from "react";

import {
  StageAvatar,
  StageButton,
  StageChip,
  StageCover,
  StageEq,
  StageField,
  StageGuestBar,
  StageIcon,
  StageIconButton,
  StageMenu,
  StageModal,
  StagePageHead,
  StageRows,
  StageSection,
  StageSegmented,
  StageSelect,
  StageSkeleton,
  StageState,
  StageSwitch,
  type StageTabItem,
  StageTabs,
  StageTag,
  StageTiles,
  StageToast,
  STAGE_ICON_NAMES,
  formatCount,
  normalizeTint,
  tintStyle,
  type StageTrack,
} from "@/ui/stage";

const TRACKS: StageTrack[] = [
  { id: "t1", title: "夏夜的风", creator: "林深琴房", hue: 210, seed: 0, duration: 242, parts: 2 },
  {
    id: "t2",
    title: "把整个夏天装进一台旧收音机里（Live at 海边天台 · 2026 重制版）",
    creator: "海边天台",
    hue: 32,
    seed: 2,
    duration: 330,
  },
  {
    id: "t3",
    title: "长夜漫游指南：从第一班末班车到清晨六点的便利店",
    creator: "夜航电台",
    hue: 285,
    seed: 1,
    duration: 60,
    parts: 5,
  },
  { id: "t4", title: "无题（未命名 demo）", creator: "纸上乐队", hue: 150, seed: 3, duration: 262, noCover: true },
  { id: "t5", title: "旧磁带里的雨", creator: "本地文件", hue: 190, seed: 0, duration: 198, src: "local" },
  { id: "t6", title: "失效条目示例", creator: "已删除的投稿", hue: 0, seed: 0, duration: 0, invalid: true },
];

const TAB_ITEMS: StageTabItem[] = [
  { key: "lyrics", label: "歌词" },
  { key: "parts", label: "分P", count: 2 },
  { key: "queue", label: "队列", count: 18 },
];

const GalleryBlock = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <StageSection title={title} sub={note}>
    <div style={{ padding: "18px", border: "1px solid var(--line)", borderRadius: 12, background: "var(--ink-1)" }}>
      {children}
    </div>
  </StageSection>
);

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, marginBottom: 16 }}>
    <span style={{ width: 92, color: "var(--paper-3)", fontSize: 12 }}>{label}</span>
    {children}
  </div>
);

const swatches = [
  ["--ink-0", "窗口底"],
  ["--ink-1", "浏览区"],
  ["--ink-2", "行悬停"],
  ["--ink-3", "控件"],
  ["--ink-4", "控件悬停"],
  ["--paper", "主文字"],
  ["--paper-2", "次要文字"],
  ["--paper-3", "弱化文字"],
  ["--lamp", "灯黄"],
  ["--cinnabar", "错误"],
  ["--jade", "成功"],
] as const;

const StageSystemPage = () => {
  const [tab, setTab] = useState("lyrics");
  const [seg, setSeg] = useState("list");
  const [chip, setChip] = useState("全部");
  const [checked, setChecked] = useState(true);
  const [currentId, setCurrentId] = useState("t1");
  const [playing, setPlaying] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [toastVisible, setToastVisible] = useState(true);

  const play = (track: StageTrack) => {
    setCurrentId(track.id);
    setPlaying(true);
  };

  return (
    <div className="lili-theme-stage" style={{ height: "100%", overflow: "auto", background: "var(--ink-0)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 40px 80px" }}>
        <StagePageHead
          title="stage 基础组件"
          sub="S1 令牌与基础件 · 逐件对照 docs/proposals/stage-2026-12/prototype"
          actions={
            <>
              <StageTag variant="lamp">v1.1</StageTag>
              <StageTag>1280 / 1200</StageTag>
            </>
          }
        />

        <GalleryBlock title="色板" note="字面色值只出现在 tokens/stage/palette.css">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(132px, 1fr))", gap: 12 }}>
            {swatches.map(([token, label]) => (
              <div key={token}>
                <div
                  style={{ height: 56, borderRadius: 8, border: "1px solid var(--line)", background: `var(${token})` }}
                />
                <div style={{ marginTop: 8, fontSize: 12 }}>{label}</div>
                <div className="num" style={{ color: "var(--paper-3)", fontSize: 11 }}>
                  {token}
                </div>
              </div>
            ))}
          </div>
        </GalleryBlock>

        <GalleryBlock title="排版" note="标题 / 歌词用宋体；正文用无衬线；时间与数字用等宽数字">
          <div style={{ font: "600 28px/1.25 var(--serif)" }}>纸白与灯黄</div>
          <div style={{ marginTop: 10, font: "600 20px/1.3 var(--serif)" }}>弹窗标题</div>
          <div style={{ marginTop: 10, font: "600 18px/1.4 var(--serif)" }}>区块标题</div>
          <p style={{ marginTop: 12, color: "var(--paper-2)" }}>正文 13px / 1.55，界面本身没有彩色。</p>
          <p className="num" style={{ marginTop: 8, color: "var(--paper-3)" }}>
            03:42 · 1.2 亿 · 12.8 万
          </p>
        </GalleryBlock>

        <GalleryBlock title="按钮" note="默认 / 灯黄 / 幽灵 / 危险；sm；图标按钮与选中态">
          <Row label="默认">
            <StageButton>播放全部</StageButton>
            <StageButton variant="lamp" icon="play">
              播放
            </StageButton>
            <StageButton variant="ghost">取消</StageButton>
            <StageButton variant="danger" icon="trash">
              删除
            </StageButton>
            <StageButton disabled>不可用</StageButton>
          </Row>
          <Row label="尺寸">
            <StageButton size="sm" icon="plus">
              新建播放列表
            </StageButton>
            <StageButton size="sm" variant="ghost">
              清除筛选
            </StageButton>
            <StageButton iconOnly aria-label="关闭" icon="close" />
          </Row>
          <Row label="图标按钮">
            <StageIconButton icon="heart" label="收藏" />
            <StageIconButton icon="download" label="下载" />
            <StageIconButton icon="more" label="更多" />
            <StageIconButton icon="lyrics" label="歌词（已选中）" pressed />
          </Row>
        </GalleryBlock>

        <GalleryBlock
          title="标签 / 页签 / 分段 / 药丸"
          note="页签用 aria-selected；药丸用 aria-pressed；开关用 role=switch"
        >
          <Row label="标签">
            <StageTag>标准音质</StageTag>
            <StageTag variant="lamp">无损</StageTag>
            <StageTag variant="bad">下载失败</StageTag>
            <StageTag variant="ok">已完成</StageTag>
            <StageTag variant="solid">已选择</StageTag>
          </Row>
          <StageTabs items={TAB_ITEMS} active={tab} onChange={setTab} label="舞台页签" />
          <Row label="分段">
            <StageSegmented
              items={[
                { key: "list", label: "列表" },
                { key: "grid", label: "瓦片" },
              ]}
              active={seg}
              onChange={setSeg}
              label="显示样式"
            />
          </Row>
          <Row label="药丸">
            {["全部", "音乐视频", "本地文件"].map(label => (
              <StageChip key={label} label={label} active={chip === label} onClick={() => setChip(label)} />
            ))}
            <StageChip label="已关注" count={12} />
          </Row>
        </GalleryBlock>

        <GalleryBlock title="输入与开关" note="输入框聚焦只换描边色；开关有 aria-checked">
          <Row label="输入框">
            <StageField placeholder="搜索音乐视频或创作者" style={{ width: 280 }} />
            <StageSelect label="最近收藏" />
          </Row>
          <Row label="开关">
            <StageSwitch label="随机时保持分P顺序" checked={checked} onChange={setChecked} />
            <span style={{ color: "var(--paper-2)" }}>随机时保持分P顺序</span>
          </Row>
        </GalleryBlock>

        <GalleryBlock title="封面与头像" note="真实封面缺失时生成确定性封套；无封面走斜纹占位">
          <Row label="封套">
            {TRACKS.slice(0, 4).map(track => (
              <div key={track.id} style={{ width: 112 }}>
                <StageCover
                  alt={track.title}
                  hue={track.hue}
                  hue2={track.hue2}
                  seed={track.seed}
                  noCover={track.noCover}
                />
              </div>
            ))}
          </Row>
          <Row label="头像">
            <StageAvatar name="林深琴房" hue={210} size={28} />
            <StageAvatar name="海边天台" hue={32} size={40} />
            <StageAvatar name="夜航电台" hue={285} size={56} />
          </Row>
        </GalleryBlock>

        <GalleryBlock title="列表行" note="当前行灯黄标题与三根灯柱；悬停出现动作带；失效条目置灰划线">
          <StageRows
            tracks={TRACKS.slice(0, 3)}
            currentId={currentId}
            playing={playing}
            head={["#", "曲目", "播放量", "时长"]}
            rowProps={{
              onPlay: play,
              columns: [{ node: formatCount(128_400_000), width: 92 }],
            }}
          />
          <div style={{ marginTop: 24 }}>
            <StageRows
              tracks={TRACKS.slice(3)}
              compact
              currentId={currentId}
              playing={playing}
              rowProps={{ onPlay: play }}
            />
          </div>
        </GalleryBlock>

        <GalleryBlock title="瓦片" note="封面 16:9 跟随源图（v1.3）；悬停压暗封面并浮出播放键">
          <StageTiles tracks={TRACKS.slice(0, 4)} currentId={currentId} playing={playing} onPlay={play} />
        </GalleryBlock>

        <GalleryBlock title="状态块" note="空 / 错误 / 未登录；错误态 role=alert；加载用同形骨架，不用转圈">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 0 }}>
            <StageState
              kind="empty"
              title="还没有收藏"
              desc="在曲目行上点收藏，喜欢的音乐就会出现在这里。"
              actions={<StageButton variant="lamp">去发现音乐</StageButton>}
            />
            <StageState
              kind="error"
              title="加载失败"
              desc="网络似乎断开了。"
              actions={<StageButton icon="refresh">重新加载</StageButton>}
            />
            <StageState
              kind="guest"
              title="登录后查看"
              desc="我的音乐来自你的 B 站账户。"
              actions={<StageButton variant="lamp">登录</StageButton>}
            />
          </div>
        </GalleryBlock>

        <GalleryBlock title="骨架屏">
          <StageSkeleton rows={4} />
          <div style={{ marginTop: 24 }}>
            <StageSkeleton kind="tiles" />
          </div>
        </GalleryBlock>

        <GalleryBlock title="页头 / 区块 / 未登录提示条">
          <StagePageHead
            title="我的音乐"
            sub="收藏夹、合集与系列"
            actions={
              <StageButton variant="lamp" icon="play">
                播放全部
              </StageButton>
            }
          />
          <StageGuestBar>登录后可以收藏、关注与同步播放历史。</StageGuestBar>
          <StageSection title="新碟推荐" sub="每周三更新">
            <StageTiles tracks={TRACKS.slice(0, 3)} currentId={currentId} playing={playing} onPlay={play} />
          </StageSection>
        </GalleryBlock>

        <GalleryBlock title="菜单 / 弹窗 / 提示条">
          <div style={{ position: "relative", minHeight: 300 }}>
            {!modalOpen && (
              <StageMenu
                label="更多"
                style={{ position: "relative", width: 280 }}
                items={[
                  { key: "next", label: "下一首播放", icon: "next" },
                  { key: "queue", label: "加入队列", icon: "queue" },
                  { key: "fav", label: "收藏到收藏夹…", icon: "heart" },
                  { type: "separator" },
                  { key: "dl", label: "下载音频", icon: "download" },
                  { key: "remove", label: "从队列移除", icon: "trash", danger: true },
                  { key: "disabled", label: "不可用项", disabled: true },
                  { key: "checked", label: "当前已选", checked: true },
                ]}
              />
            )}
            <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
              <StageButton onClick={() => setModalOpen(true)}>打开弹窗</StageButton>
              <StageButton variant="ghost" onClick={() => setToastVisible(v => !v)}>
                {toastVisible ? "隐藏提示" : "显示提示"}
              </StageButton>
            </div>
            {toastVisible && <StageToast>已在文件夹中显示「夏夜的风」</StageToast>}
            {modalOpen && (
              <StageModal
                title="从队列移除"
                desc="「夏夜的风」将从当前队列中移除，不会删除收藏或本地文件。"
                onClose={() => setModalOpen(false)}
                actions={
                  <>
                    <StageButton variant="ghost" onClick={() => setModalOpen(false)}>
                      取消
                    </StageButton>
                    <StageButton variant="danger" onClick={() => setModalOpen(false)}>
                      移除
                    </StageButton>
                  </>
                }
              />
            )}
          </div>
        </GalleryBlock>

        <GalleryBlock title="图标" note={`${STAGE_ICON_NAMES.length} 枚，1.6px 线稿，24 网格`}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))", gap: 12 }}>
            {STAGE_ICON_NAMES.map(name => (
              <div key={name} style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--paper-2)" }}>
                <StageIcon name={name} />
                <span className="num" style={{ fontSize: 11, color: "var(--paper-3)" }}>
                  {name}
                </span>
              </div>
            ))}
          </div>
        </GalleryBlock>

        <GalleryBlock title="舞台光" note="取色失败回退到色相 212 / 饱和度 20%；只写舞台，不染浏览区">
          <div style={{ display: "flex", gap: 16 }}>
            {[{ h: 32, s: 62, l: 54, label: "来自封面" }, normalizeTint(null)].map((tint, index) => (
              <div
                key={index}
                style={{
                  ...tintStyle(tint),
                  width: 240,
                  height: 120,
                  borderRadius: 10,
                  background:
                    "radial-gradient(90% 120% at 20% 10%, rgb(var(--tint-rgb) / 38%), transparent 62%), var(--ink-1)",
                }}
              />
            ))}
          </div>
          <div style={{ marginTop: 10, color: "var(--paper-3)", fontSize: 12 }}>
            左：封面取色（色相 32） · 右：回退值（色相 212 / 饱和度 20%）
          </div>
        </GalleryBlock>

        <GalleryBlock title="当前播放灯柱">
          <Row label="播放中">
            <StageEq />
            <span style={{ color: "var(--lamp)" }}>夏夜的风</span>
          </Row>
          <Row label="已暂停">
            <StageEq playing={false} />
            <span style={{ color: "var(--lamp)" }}>夏夜的风</span>
          </Row>
        </GalleryBlock>
      </div>
    </div>
  );
};

export default StageSystemPage;
