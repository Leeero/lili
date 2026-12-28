import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { useClickAway, useRequest } from "ahooks";

import { resolveSearchPlaceholder } from "@/layout/route-shell";
import {
  isSearchShortcut,
  isTypingTarget,
  normalizeSearchKeyword,
  shouldSubmitSearch,
} from "@/layout/stage/search-model";
import { getSearchSuggestMain } from "@/service/main-suggest";
import { useSearchHistory } from "@/store/search-history";
import { useSettings } from "@/store/settings";
import { useUser } from "@/store/user";
import { StageIcon } from "@/ui/stage/icons";

/**
 * 舞台顶栏搜索。
 *
 * 业务与旧顶栏一致：⌘K 聚焦、建议、历史、回车提交。外观走舞台原型
 * 「圆角 10 / 高 36 / 内嵌搜索图标 / 右侧键帽」，不使用 C+ 药丸输入。
 */
export const StageSearch = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useUser(state => state.user);
  const history = useSearchHistory(state => state.items);
  const addHistory = useSearchHistory(state => state.add);
  const deleteHistory = useSearchHistory(state => state.delete);
  const clearHistory = useSearchHistory(state => state.clear);
  const showHistory = useSettings(state => state.showSearchHistory);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);

  useClickAway(event => {
    // 删除 / 清除全部会让被点按钮在 click 冒泡到 document 前就随列表卸载。
    // ahooks 用 root.contains(event.target) 判内外，target 脱离 DOM 后会被
    // 误判成点了外部而收起下拉；此时输入框仍保持焦点（mousedown 已
    // preventDefault），再点输入框不会重新触发 focus，下拉就再也唤不出。
    // 改用事件派发时确定的 composedPath 判断是否仍来自搜索区域。
    const root = rootRef.current;
    if (root && event.composedPath().includes(root)) return;
    setOpen(false);
  }, rootRef);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isSearchShortcut(event) || isTypingTarget(event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
      setOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const { data: suggestions = [] } = useRequest(
    async () => {
      if (!shouldSubmitSearch(value)) return [];
      const res = await getSearchSuggestMain({ term: normalizeSearchKeyword(value), userid: user?.mid });
      return res?.result?.tag ?? [];
    },
    { debounceWait: 300, refreshDeps: [value] },
  );

  const submit = (raw: string) => {
    if (!shouldSubmitSearch(raw)) return;
    const keyword = normalizeSearchKeyword(raw);
    addHistory(keyword);
    setOpen(false);
    if (location.pathname === "/local-music" || location.pathname.startsWith("/collection/")) {
      const params = new URLSearchParams(location.search);
      params.set("key", keyword);
      navigate(`${location.pathname}?${params.toString()}`);
      return;
    }
    navigate("/search");
  };

  return (
    <div ref={rootRef} className="search window-no-drag" role="search">
      <StageIcon name="search" size={16} />
      <input
        ref={inputRef}
        id="stage-q"
        className="search-in window-no-drag"
        type="search"
        value={value}
        placeholder={resolveSearchPlaceholder(location.pathname)}
        autoComplete="off"
        aria-label="搜索音乐视频或创作者"
        onChange={event => setValue(event.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={event => {
          if (event.key === "Enter") {
            submit(event.currentTarget.value);
            inputRef.current?.blur();
          }
          if (event.key === "Escape") {
            setOpen(false);
            inputRef.current?.blur();
          }
        }}
      />
      <kbd>⌘K</kbd>
      {open && (
        <div className="search-pop" role="listbox" aria-label="搜索建议">
          {showHistory && history.length > 0 && (
            <>
              <div className="search-pop-h">
                <span>搜索历史</span>
                <button
                  type="button"
                  className="link"
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => {
                    clearHistory();
                    inputRef.current?.focus();
                  }}
                >
                  清除全部
                </button>
              </div>
              {history.slice(0, 6).map(item => (
                <div key={item.time} className="search-pop-item" role="option" aria-selected={false}>
                  <button
                    type="button"
                    className="search-pop-main"
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => {
                      setValue(item.value);
                      submit(item.value);
                      inputRef.current?.blur();
                      setOpen(false);
                    }}
                  >
                    <StageIcon name="clock" size={15} />
                    <span>{item.value}</span>
                  </button>
                  <button
                    type="button"
                    className="link search-pop-delete"
                    aria-label={`删除历史 ${item.value}`}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => deleteHistory(item)}
                  >
                    删除
                  </button>
                </div>
              ))}
            </>
          )}
          {suggestions.length > 0 && (
            <>
              <div className="search-pop-h">
                <span>搜索建议</span>
              </div>
              {suggestions.map(item => (
                <button
                  key={item.value}
                  type="button"
                  className="search-pop-item"
                  role="option"
                  aria-selected={false}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => {
                    setValue(item.value);
                    submit(item.value);
                    inputRef.current?.blur();
                    setOpen(false);
                  }}
                >
                  <StageIcon name="search" size={15} />
                  <span dangerouslySetInnerHTML={{ __html: item.name }} />
                </button>
              ))}
            </>
          )}
          {(!showHistory || history.length === 0) && suggestions.length === 0 && (
            <div className="search-pop-empty">输入标题、创作者或 BV 号</div>
          )}
        </div>
      )}
    </div>
  );
};
