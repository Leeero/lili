import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import type { WebDynamicItem } from "@/service/web-dynamic";

import DynamicItem from "@/pages/dynamic-feed/item";
import UserCard from "@/pages/follow-list/user-card";

vi.mock("@/service/relation-modify", () => ({
  postRelationModify: vi.fn(async () => ({ code: 0 })),
  UserRelationAction: { Unfollow: 2 },
}));
vi.mock("@/service/web-dynamic-feed-thumb", () => ({ postDynamicFeedThumb: vi.fn(async () => ({ code: 0 })) }));
vi.mock("@/store/modal", () => ({
  useModalStore: Object.assign(() => ({ onOpenConfirmModal: vi.fn() }), {
    getState: () => ({ onOpenConfirmModal: vi.fn() }),
  }),
}));
vi.mock("@/store/play-list", () => ({
  usePlayList: Object.assign((selector: (state: unknown) => unknown) => selector({ list: [], playId: undefined }), {
    getState: () => ({ play: vi.fn(), addToNext: vi.fn(), getPlayItem: () => undefined }),
  }),
}));
vi.mock("@/store/music-fav", () => ({
  useMusicFavStore: { getState: () => ({ setIsThumb: vi.fn(), refreshIsFav: vi.fn() }) },
}));
vi.mock("@/store/user", () => ({
  useUser: (selector: (state: unknown) => unknown) => selector({ user: { isLogin: true, mid: 1 } }),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async (node: React.ReactNode) => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => root.render(<MemoryRouter initialEntries={["/follow"]}>{node}</MemoryRouter>));
  return container;
};

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

describe("S5 第二阶段：关注卡与动态卡", () => {
  test("关注卡使用创作者卡结构与舞台头像", async () => {
    const container = await render(
      <UserCard
        u={
          {
            mid: 7,
            uname: "林深琴房",
            face: "",
            sign: "写歌的人",
            special: 0,
            official_verify: { type: 0, desc: "" },
          } as never
        }
        groupLabel="默认分组"
        refresh={() => undefined}
        onSetGroup={() => undefined}
      />,
    );
    expect(container.querySelector(".creator-card")).toBeInTheDocument();
    expect(container.textContent).toContain("林深琴房");
    expect(container.textContent).toContain("写歌的人");
    expect(container.querySelector('[aria-label^="更多操作"]')).toBeInTheDocument();
  });

  test("动态卡展示作者、正文与音乐视频卡片", async () => {
    const item = {
      id_str: "1",
      type: "DYNAMIC_TYPE_AV",
      visible: true,
      basic: {
        comment_id_str: "1",
        comment_type: 1,
        like_icon: { action_url: "", end_url: "", id: 1, start_url: "" },
        rid_str: "BV1",
      },
      modules: {
        module_author: {
          mid: 7,
          name: "林深琴房",
          face: "",
          pub_time: "2 小时前",
          pub_ts: 1_760_000_000,
          pub_action: "投稿了视频",
          face_nft: false,
          following: null,
          jump_url: "",
        },
        module_dynamic: {
          desc: { text: "新歌上线" },
          major: {
            type: "MAJOR_TYPE_ARCHIVE",
            archive: { bvid: "BV1", title: "夏夜的风", cover: "cover.jpg", desc: "一首歌", duration_text: "3:34" },
          },
        },
        module_stat: { like: { status: false, count: 12 } },
      },
    } as unknown as WebDynamicItem;

    const container = await render(<DynamicItem item={item} />);
    expect(container.querySelector(".feed-item")).toBeInTheDocument();
    expect(container.textContent).toContain("林深琴房");
    expect(container.textContent).toContain("新歌上线");
    expect(container.textContent).toContain("夏夜的风");
    expect(container.querySelector(".feed-card")).toBeInTheDocument();
  });
});
