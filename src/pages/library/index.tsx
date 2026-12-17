import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import classNames from "classnames";

import type { LibrarySection, LibrarySectionKey } from "@/features/library/sections";
import type { FavoriteItem } from "@/store/favorite";

import { SessionExpiredError } from "@/common/utils/session";
import { favoriteTileKey } from "@/features/library/grouping";
import { buildLibrarySections, countLibraryItems, pickDefaultSelection } from "@/features/library/sections";
import { hueFromString } from "@/features/stage/hue";
import { useFavoritesStore } from "@/store/favorite";
import { openLoginModal } from "@/store/login-modal";
import { useSettings } from "@/store/settings";
import { useUser } from "@/store/user";
import { StageCover } from "@/ui/stage/cover";
import { StagePageHead, StageSkeleton, StageState } from "@/ui/stage/display";
import { StageIcon } from "@/ui/stage/icons";
import { StageButton } from "@/ui/stage/primitives";

import { LibraryPane } from "./pane";

/** 上次打开的播放列表键（`${source}:${id}`），下次进入直接落到它。 */
const LAST_SELECTION_KEY = "lili:library:last-selection";

const readLastSelection = () => {
  try {
    return window.localStorage.getItem(LAST_SELECTION_KEY) ?? undefined;
  } catch {
    return undefined;
  }
};

const writeLastSelection = (key: string) => {
  try {
    window.localStorage.setItem(LAST_SELECTION_KEY, key);
  } catch {
    /* localStorage 不可用时只是少了记忆，不影响使用 */
  }
};

const badgeOf = (item: FavoriteItem) =>
  item.source === "season" ? "合集" : item.source === "series" ? "系列" : "收藏夹";

const RailItem = ({ item, active, onSelect }: { item: FavoriteItem; active: boolean; onSelect: () => void }) => (
  <button
    type="button"
    className={classNames("lib-item", active && "is-active")}
    aria-current={active ? "true" : undefined}
    data-key={favoriteTileKey(item)}
    onClick={onSelect}
  >
    <StageCover
      src={item.cover}
      alt={item.title}
      hue={hueFromString(favoriteTileKey(item))}
      seed={hueFromString(favoriteTileKey(item)) % 4}
      className="lib-item-cover"
    />
    <span className="lib-item-copy">
      <span className="lib-item-title">{item.title}</span>
      <span className="lib-item-sub">
        {badgeOf(item)}
        {item.trackCount ? ` · ${item.trackCount} 首` : ""}
      </span>
    </span>
  </button>
);

const RailSection = ({
  section,
  activeKey,
  collapsed,
  onToggle,
  onSelect,
}: {
  section: LibrarySection;
  activeKey?: string;
  collapsed: boolean;
  onToggle: () => void;
  onSelect: (item: FavoriteItem, section: LibrarySectionKey) => void;
}) => {
  if (!section.items.length) return null;
  return (
    <div className="lib-sec" data-section={section.key}>
      {section.collapsible ? (
        <button type="button" className="lib-sec-head" aria-expanded={!collapsed} onClick={onToggle}>
          <StageIcon name={collapsed ? "down" : "up"} size={14} />
          <span>{section.title}</span>
          <span className="cnt num">{section.items.length}</span>
        </button>
      ) : (
        <div className="lib-sec-head is-static">
          <span>{section.title}</span>
          <span className="cnt num">{section.items.length}</span>
        </div>
      )}
      {!collapsed &&
        section.items.map(item => {
          const key = favoriteTileKey(item);
          return (
            <RailItem key={key} item={item} active={key === activeKey} onSelect={() => onSelect(item, section.key)} />
          );
        })}
    </div>
  );
};

const Library = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useUser(state => state.user);
  const createdFavorites = useFavoritesStore(state => state.createdFavorites);
  const collectedFavorites = useFavoritesStore(state => state.collectedFavorites);
  const seasonSeries = useFavoritesStore(state => state.seasonSeries);
  const updateCreatedFavorites = useFavoritesStore(state => state.updateCreatedFavorites);
  const updateCollectedFavorites = useFavoritesStore(state => state.updateCollectedFavorites);
  const updateSeasonSeries = useFavoritesStore(state => state.updateSeasonSeries);
  const hiddenLibraryKeys = useSettings(state => state.hiddenLibraryKeys);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [expired, setExpired] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({ season: true, series: true });

  const refresh = useCallback(async () => {
    if (!user?.mid) return;
    setLoading(true);
    setLoadError(false);
    setExpired(false);
    try {
      await Promise.all([
        updateCreatedFavorites(user.mid),
        updateCollectedFavorites(user.mid),
        updateSeasonSeries(user.mid),
      ]);
    } catch (error) {
      if (error instanceof SessionExpiredError) setExpired(true);
      else setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [updateCollectedFavorites, updateCreatedFavorites, updateSeasonSeries, user?.mid]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const sections = useMemo(
    () =>
      buildLibrarySections({
        createdFavorites,
        collectedFavorites,
        seasonSeries,
        hiddenKeys: hiddenLibraryKeys ?? [],
      }),
    [collectedFavorites, createdFavorites, hiddenLibraryKeys, seasonSeries],
  );

  /**
   * 被隐藏的条目数。
   *
   * 三个来源可能有同一条目（合集既在 `seasonSeries`，也可能被收进 `collectedFavorites`），
   * 直接减长度会凭空多算，所以先按条目键去重，再和左栏可见键求差。
   */
  const hiddenCount = useMemo(() => {
    const allKeys = new Set([...createdFavorites, ...collectedFavorites, ...seasonSeries].map(favoriteTileKey));
    const visibleKeys = new Set(sections.flatMap(section => section.items.map(favoriteTileKey)));
    return [...allKeys].filter(key => !visibleKeys.has(key)).length;
  }, [collectedFavorites, createdFavorites, sections, seasonSeries]);

  // 选中项：URL 优先（可深链 / 可分享），其次上次打开，最后第一个非空分组的第一项。
  const selectionParam = searchParams.get("folder");
  const selection = useMemo(() => {
    if (selectionParam) {
      const [source, id] = selectionParam.split(":");
      const hit = sections
        .flatMap(section => section.items.map(item => ({ section: section.key, item })))
        .find(entry => favoriteTileKey(entry.item) === `${source}:${id}`);
      if (hit) return hit;
    }
    return pickDefaultSelection(sections, readLastSelection());
  }, [sections, selectionParam]);

  const select = useCallback(
    (item: FavoriteItem, section: LibrarySectionKey) => {
      const key = favoriteTileKey(item);
      writeLastSelection(key);
      const next = new URLSearchParams(searchParams);
      next.set("folder", key);
      next.set("tab", section === "created" ? "created" : "followed");
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  if (!user?.isLogin) {
    return (
      <div className="stage-page">
        <StageState
          kind="guest"
          title="登录后查看我的音乐"
          desc="你创建的收藏夹、合集和系列会以播放列表的形式出现在这里。"
          actions={
            <StageButton variant="lamp" icon="login" onClick={openLoginModal}>
              登录
            </StageButton>
          }
        />
      </div>
    );
  }

  if (expired) {
    return (
      <div className="stage-page">
        <StageState
          kind="error"
          title="登录已失效"
          desc="B 站账户的登录状态已过期，收藏夹暂时无法读取。"
          actions={
            <>
              <StageButton variant="lamp" icon="login" onClick={openLoginModal}>
                重新登录
              </StageButton>
              <StageButton icon="refresh" onClick={() => void refresh()}>
                重新加载
              </StageButton>
            </>
          }
        />
      </div>
    );
  }

  const totalItems = countLibraryItems(sections);
  /** 「我的音乐显示」勾选列表所在页签，恢复被隐藏的播放列表只走这个入口。 */
  const openHiddenSettings = () => navigate("/settings?tab=general");

  return (
    <div className="stage-page lib-page">
      <StagePageHead
        title="我的音乐"
        sub={
          <>
            {totalItems} 个播放列表 ·{" "}
            <button type="button" className="link" disabled={loading} onClick={() => void refresh()}>
              {loading ? "刷新中…" : "刷新数据"}
            </button>
          </>
        }
      />

      {loading && !totalItems ? (
        <StageSkeleton rows={6} />
      ) : loadError ? (
        <StageState
          kind="error"
          title="音乐库加载失败"
          desc="没能读取你的收藏夹。登录状态可能已失效。"
          actions={
            <>
              <StageButton variant="lamp" icon="refresh" onClick={() => void refresh()}>
                重新加载
              </StageButton>
              <StageButton icon="login" onClick={openLoginModal}>
                重新登录
              </StageButton>
            </>
          }
        />
      ) : !totalItems ? (
        <StageState
          kind="empty"
          icon="library"
          title="还没有播放列表"
          desc="在 B 站创建收藏夹，这里会列出你创建的收藏夹、合集和系列。"
          actions={
            <>
              <StageButton variant="lamp" onClick={() => navigate("/")}>
                去发现音乐
              </StageButton>
              {hiddenCount > 0 && (
                <StageButton icon="settings" onClick={openHiddenSettings}>
                  恢复被隐藏的 {hiddenCount} 个播放列表
                </StageButton>
              )}
            </>
          }
        />
      ) : (
        <div className="lib-body">
          <aside className="lib-rail" aria-label="播放列表">
            {sections.map(section => (
              <RailSection
                key={section.key}
                section={section}
                activeKey={selection ? favoriteTileKey(selection.item) : undefined}
                collapsed={section.collapsible && (collapsed[section.key] ?? true)}
                onToggle={() => setCollapsed(state => ({ ...state, [section.key]: !(state[section.key] ?? true) }))}
                onSelect={select}
              />
            ))}
            {hiddenCount > 0 && (
              <p className="lib-hidden-note">
                已隐藏 {hiddenCount} 个播放列表 ·{" "}
                <button type="button" className="link" aria-label="恢复被隐藏的播放列表" onClick={openHiddenSettings}>
                  恢复
                </button>
              </p>
            )}
          </aside>

          <section className="lib-pane">
            {selection ? (
              <LibraryPane key={favoriteTileKey(selection.item)} item={selection.item} />
            ) : (
              <StageState kind="empty" icon="inbox" title="选一个播放列表" desc="在左栏选择一个播放列表" />
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default Library;
