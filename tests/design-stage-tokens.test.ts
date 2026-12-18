import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

import { STAGE_ICON_NAMES } from "@/ui/stage";

const read = (file: string) => readFileSync(path.resolve(process.cwd(), file), "utf8");

describe("stage 令牌合同", () => {
  test("令牌入口按 palette → geometry 顺序引入，且只作用于 stage 作用域", () => {
    const entry = read("src/ui/tokens/stage/index.css");
    expect(entry.indexOf('"./palette.css"')).toBeLessThan(entry.indexOf('"./geometry.css"'));

    const palette = read("src/ui/tokens/stage/palette.css");
    expect(palette).toContain(".lili-theme-stage");
    for (const token of [
      "--ink-0",
      "--ink-4",
      "--paper",
      "--paper-3",
      "--lamp",
      "--lamp-ink",
      "--cinnabar",
      "--jade",
      "--tint",
    ]) {
      expect(palette, token).toContain(`${token}:`);
    }

    const geometry = read("src/ui/tokens/stage/geometry.css");
    for (const token of [
      "--sans",
      "--serif",
      "--s1",
      "--s7",
      "--r-frame",
      "--r-ctl",
      "--r-row",
      "--r-pill",
      "--row-h",
      "--row-h-compact",
    ]) {
      expect(geometry, token).toContain(`${token}:`);
    }
  });

  test("基础组件样式不出现字面色值（只消费令牌）", () => {
    const css = read("src/ui/stage/stage.css").replace(
      /\b(?:rgba?|hsla?)\(\s*var\(--[\w-]+\)(?:\s*\/\s*[\d.]+%?)?\s*\)/g,
      "",
    );
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\s*\(/);
    expect(css).toContain("var(--ink-");
    expect(css).toContain("var(--paper");
  });

  test("图标移植齐全，且函数、行、封面组件都已导出", async () => {
    expect(STAGE_ICON_NAMES.length).toBeGreaterThanOrEqual(40);
    const entry = read("src/ui/stage/index.ts");
    for (const name of [
      "StageButton",
      "StageRows",
      "StageCover",
      "StageMenu",
      "StageModal",
      "StageState",
      "StageSkeleton",
    ]) {
      expect(entry, name).toContain(name);
    }
  });
});
