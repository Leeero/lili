import { useCallback, useEffect, useRef, useState } from "react";

import { addToast } from "@heroui/react";
import { useDebounceFn } from "ahooks";
import moment from "moment";

import { postHistoryClear } from "@/service/history-clear";
import { postHistoryDelete } from "@/service/history-delete";
import { searchWebInterfaceHistory, type HistoryListItem } from "@/service/web-interface-history-search";
import { openLoginModal } from "@/store/login-modal";
import { useModalStore } from "@/store/modal";
import { usePlayList } from "@/store/play-list";
import { useUser } from "@/store/user";
import { StageCover } from "@/ui/stage/cover";
import { StagePageHead, StageSkeleton, StageState } from "@/ui/stage/display";
import { formatTime } from "@/ui/stage/format";
import { StageIcon } from "@/ui/stage/icons";
import { StageButton, StageChip, StageField, StageIconButton } from "@/ui/stage/primitives";

const PRESETS = ["全部时间", "今天", "昨天", "近一周", "近 30 天", "自定义"] as const;

const toPlayItem = (item: HistoryListItem) => ({
  type: "mv" as const,
  title: item.title,
  cover: item.cover,
  bvid: item.history.bvid,
  cid: item.history.cid === undefined ? undefined : String(item.history.cid),
  ownerName: item.author_name,
  ownerMid: item.author_mid,
});

/** 观看时间：今天 / 昨天显示到分钟，同年显示月日，跨年带年份（与原型一致）。 */
const formatHistoryTime = (timestamp: number) => {
  if (!timestamp) return "—";
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  const hm = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  if (days === 0) return `今天 ${hm}`;
  if (days === 1) return `昨天 ${hm}`;
  if (date.getFullYear() === now.getFullYear()) return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`;
};

const History = () => {
  const user = useUser(state => state.user);
  const currentBvid = usePlayList(state => state.list.find(item => item.id === state.playId)?.bvid);
  const isPlaying = usePlayList(state => state.isPlaying);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [list, setList] = useState<HistoryListItem[]>([]);
  const [loadError, setLoadError] = useState<null | string>(null);
  const [expired, setExpired] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<null | string>(null);
  const [hasMore, setHasMore] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [preset, setPreset] = useState<(typeof PRESETS)[number]>("全部时间");
  const [filtersActive, setFiltersActive] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const pageRef = useRef(1);
  const keywordRef = useRef("");
  const dateRangeRef = useRef<{ start?: number; end?: number } | null>(null);
  const loadingMoreRef = useRef(false);

  const fetchHistory = useCallback(async (): Promise<boolean> => {
    try {
      const res = await searchWebInterfaceHistory({
        pn: pageRef.current,
        keyword: keywordRef.current,
        business: "archive",
        ...(dateRangeRef.current?.start ? { add_time_start: Math.floor(dateRangeRef.current.start / 1000) } : {}),
        ...(dateRangeRef.current?.end ? { add_time_end: Math.floor(dateRangeRef.current.end / 1000) } : {}),
      });
      if (res.code !== 0) throw new Error(res.code === -101 ? "请先登录" : res.message || "获取历史记录失败");
      const next = res.data?.list || [];
      setLoadError(null);
      setLoadMoreError(null);
      setList(previous => (pageRef.current === 1 ? next : [...previous, ...next]));
      setHasMore(res.data.has_more);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "获取历史记录失败";
      if (pageRef.current === 1) {
        setList([]);
        setHasMore(false);
        setExpired(message === "请先登录");
        setLoadError(message);
      } else {
        setLoadMoreError(message);
      }
      return false;
    }
  }, []);

  const refreshList = useCallback(async () => {
    pageRef.current = 1;
    setLoadError(null);
    setExpired(false);
    setLoadMoreError(null);
    setLoading(true);
    try {
      await fetchHistory();
    } finally {
      setLoading(false);
    }
  }, [fetchHistory]);

  const loadNextPage = useCallback(async () => {
    if (loading || loadingMoreRef.current || !hasMore || loadMoreError) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    pageRef.current += 1;
    try {
      const ok = await fetchHistory();
      if (!ok) pageRef.current -= 1;
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [loading, hasMore, loadMoreError, fetchHistory]);

  const handleSearch = useCallback(
    async (nextKeyword: string) => {
      keywordRef.current = nextKeyword;
      pageRef.current = 1;
      setFiltersActive(Boolean(nextKeyword) || Boolean(dateRangeRef.current));
      setLoading(true);
      try {
        await fetchHistory();
      } finally {
        setLoading(false);
      }
    },
    [fetchHistory],
  );

  const { run: debouncedSearch } = useDebounceFn((value: string) => void handleSearch(value), { wait: 500 });

  const applyPreset = (next: (typeof PRESETS)[number]) => {
    setPreset(next);
    if (next === "自定义") {
      setCustomOpen(true);
      return;
    }
    setCustomOpen(false);
    if (next === "全部时间") {
      dateRangeRef.current = null;
    } else {
      const start =
        next === "今天"
          ? moment().startOf("day")
          : next === "昨天"
            ? moment().subtract(1, "days").startOf("day")
            : next === "近一周"
              ? moment().subtract(7, "days").startOf("day")
              : moment().subtract(30, "days").startOf("day");
      const end = next === "昨天" ? moment().subtract(1, "days").endOf("day") : moment().endOf("day");
      dateRangeRef.current = { start: start.valueOf(), end: end.valueOf() };
    }
    pageRef.current = 1;
    setFiltersActive(Boolean(keywordRef.current) || Boolean(dateRangeRef.current));
    void refreshList();
  };

  useEffect(() => {
    if (user?.isLogin) void refreshList();
  }, [refreshList, user?.isLogin]);

  const handleAction = useCallback(
    async (key: string, item: HistoryListItem) => {
      if (key === "play") {
        const same = Boolean(currentBvid && item.history.bvid && item.history.bvid === currentBvid);
        if (same) usePlayList.getState().togglePlay();
        else await usePlayList.getState().play(toPlayItem(item));
      }
      if (key === "next") usePlayList.getState().addToNext(toPlayItem(item));
      if (key === "queue") usePlayList.getState().addList([toPlayItem(item)]);
      if (key === "download") {
        await window.electron.addMediaDownloadTask({
          outputFileType: "audio",
          title: item.title,
          cover: item.cover,
          bvid: item.history.bvid,
          cid: item.history.cid,
        });
        addToast({ title: "已添加下载任务", color: "success" });
      }
      if (key === "delete") {
        useModalStore.getState().onOpenConfirmModal({
          title: `删除记录「${item.title}」`,
          confirmText: "删除",
          onConfirm: async () => {
            const res = await postHistoryDelete({ kid: `${item.history.business}_${item.kid}` });
            if (res.code === 0) setList(previous => previous.filter(record => record.kid !== item.kid));
            return res.code === 0;
          },
        });
      }
    },
    [currentBvid],
  );

  const handleClear = () => {
    useModalStore.getState().onOpenConfirmModal({
      title: "确认删除所有历史记录？",
      confirmText: "删除",
      onConfirm: async () => {
        const res = await postHistoryClear();
        if (res.code === 0) void refreshList();
        return res.code === 0;
      },
    });
  };

  if (!user?.isLogin) {
    return (
      <div className="stage-page">
        <StageState
          kind="guest"
          title="登录后查看 B 站历史"
          desc="这里显示的是你在 B 站的观看历史，不是 lili 的播放记录。"
          actions={
            <StageButton variant="lamp" icon="login" onClick={openLoginModal}>
              登录
            </StageButton>
          }
        />
      </div>
    );
  }

  return (
    <div className="stage-page">
      <StagePageHead
        title="B站历史"
        sub="你在 B 站的观看记录 · 删除或清空会同步影响 B 站账户"
        actions={
          <StageButton size="sm" variant="danger" icon="trash" disabled={!list.length} onClick={handleClear}>
            清空历史
          </StageButton>
        }
      />
      <div className="page-tools history-tools">
        <div className="chips">
          {PRESETS.map(item => (
            <StageChip key={item} label={item} active={preset === item} onClick={() => applyPreset(item)} />
          ))}
        </div>
        <span className="sp" />
        <StageField
          type="search"
          value={keyword}
          placeholder="搜索标题或创作者"
          aria-label="搜索历史"
          style={{ width: 220 }}
          onChange={event => {
            setKeyword(event.target.value);
            debouncedSearch(event.target.value);
          }}
        />
      </div>
      {customOpen && (
        <div className="page-tools history-custom">
          <StageField
            type="date"
            aria-label="开始日期"
            value={fromDate}
            onChange={event => {
              const value = event.target.value;
              setFromDate(value);
              if (value) {
                dateRangeRef.current = {
                  ...dateRangeRef.current,
                  start: moment(value).startOf("day").valueOf(),
                };
                if (dateRangeRef.current.end) void refreshList();
              }
            }}
          />
          <span className="num">至</span>
          <StageField
            type="date"
            aria-label="结束日期"
            value={toDate}
            onChange={event => {
              const value = event.target.value;
              setToDate(value);
              if (value) {
                dateRangeRef.current = {
                  ...dateRangeRef.current,
                  end: moment(value).endOf("day").valueOf(),
                };
                if (dateRangeRef.current.start) void refreshList();
              }
            }}
          />
          <StageButton
            size="sm"
            variant="ghost"
            onClick={() => {
              setCustomOpen(false);
              setFromDate("");
              setToDate("");
              dateRangeRef.current = null;
              setPreset("全部时间");
              void refreshList();
            }}
          >
            清除日期
          </StageButton>
        </div>
      )}

      {loading && !list.length ? (
        <StageSkeleton rows={7} />
      ) : loadError ? (
        <StageState
          kind="error"
          title={expired ? "登录已失效" : "请先登录"}
          desc={expired ? "B 站历史需要有效的登录状态。" : "B 站历史需要登录后才能读取。登录状态可能已失效。"}
          actions={
            <>
              <StageButton variant="lamp" icon="login" onClick={openLoginModal}>
                重新登录
              </StageButton>
              <StageButton icon="refresh" onClick={() => void refreshList()}>
                重新加载
              </StageButton>
            </>
          }
        />
      ) : !list.length ? (
        <StageState
          kind="empty"
          icon="clock"
          title={filtersActive ? "当前筛选下没有记录" : "暂无历史记录"}
          desc={filtersActive ? "换个关键词或时间范围试试。" : "你在 B 站看过的内容会出现在这里。"}
          actions={
            filtersActive ? (
              <StageButton
                variant="lamp"
                onClick={() => {
                  setKeyword("");
                  setPreset("全部时间");
                  dateRangeRef.current = null;
                  keywordRef.current = "";
                  void refreshList();
                }}
              >
                清除筛选
              </StageButton>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="row-head history-row-head">
            <span>#</span>
            <span />
            <span>曲目</span>
            <span>观看进度</span>
            <span>观看时间</span>
            <span />
            <span>时长</span>
          </div>
          <div className="rows">
            {list.map((item, index) => {
              const current = Boolean(currentBvid && item.history.bvid === currentBvid);
              const duration = item.duration ?? 0;
              const percent = duration > 0 ? Math.min(1, (item.progress ?? 0) / duration) : 0;
              return (
                <div className={`row history-row ${current ? "is-current" : ""}`} key={`${item.kid}-${index}`}>
                  <div className="row-lead">
                    <span className="row-idx" />
                    <button
                      type="button"
                      className="row-play"
                      aria-label={`播放 ${item.title}`}
                      onClick={() => void handleAction("play", item)}
                    >
                      <StageIcon name={current && isPlaying ? "pause" : "play"} size={14} />
                    </button>
                  </div>
                  <StageCover
                    src={item.cover}
                    alt={item.title}
                    hue={(item.title.length * 37) % 360}
                    className="row-cover"
                  />
                  <div className="row-main">
                    <div className="row-title">
                      <span className="t">{item.title}</span>
                      {item.videos && item.videos > 1 && <span className="tag">第 {item.history.page ?? 1} 集</span>}
                    </div>
                    <div className="row-sub">{item.author_name}</div>
                  </div>
                  <div className="row-col history-progress">
                    <div className="bar" style={{ height: 10 }}>
                      <i style={{ width: `${percent * 100}%` }} />
                    </div>
                  </div>
                  <div className="row-col num history-at">{formatHistoryTime(item.view_at)}</div>
                  <div className="row-actions">
                    <StageIconButton icon="next" label="下一首播放" onClick={() => void handleAction("next", item)} />
                    <StageIconButton icon="queue" label="加入队列" onClick={() => void handleAction("queue", item)} />
                    <StageIconButton
                      icon="download"
                      label="下载音频"
                      onClick={() => void handleAction("download", item)}
                    />
                    <StageIconButton
                      icon="trash"
                      label="删除这条历史"
                      onClick={() => void handleAction("delete", item)}
                    />
                  </div>
                  <div className="row-dur num">{formatTime(duration)}</div>
                </div>
              );
            })}
          </div>
          {loadMoreError && (
            <div className="load-more" role="alert">
              <span className="sec-count">加载更多失败</span>
              <StageButton size="sm" onClick={() => void loadNextPage()}>
                重试
              </StageButton>
            </div>
          )}
          {hasMore && !loadMoreError && (
            <div className="load-more">
              <StageButton disabled={loadingMore} onClick={() => void loadNextPage()}>
                {loadingMore ? "加载中…" : "加载更多"}
              </StageButton>
            </div>
          )}
          {!hasMore && (
            <p className="sec-count" style={{ marginTop: 20, textAlign: "center" }}>
              已显示全部 {list.length} 条
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default History;
