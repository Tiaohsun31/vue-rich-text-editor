# 發布流程（Release Runbook）

本 repo 是套件的唯一原始碼來源，發布到 npm：`@tiaohsun/vue-rich-text-editor`。

---

## 一次性設定

1. `npm login`，並確認擁有 `@tiaohsun` scope。
2. `git config core.hooksPath .githooks`（`CLAUDE.md` → `AGENTS.md` 同步 hook）。

---

## 每次發新版

於 `main` 分支、工作區乾淨時執行。

### 1. 驗證

```bash
pnpm lint
pnpm test
pnpm exec vue-tsc -p tsconfig.build.json --noEmit
```

UI 或瀏覽器行為有改動時，另外在 playground（`pnpm dev`）實機確認。

### 2. 更新 CHANGELOG 並改版號

先把 `CHANGELOG.md` 的 `## [Unreleased]` 改成 `## [X.Y.Z] - YYYY-MM-DD` 並 commit，再依語意化版本改版號（`npm` 不允許重發同版號）：

```bash
# 擇一（patch / minor / major）；會建立 commit 與 vX.Y.Z tag
npm version patch -m "release: v%s"
```

### 3. 發布到 npm

```bash
pnpm publish
```

- `prepack` 會自動 `pnpm build`（vite 打包 + vue-tsc 產 `.d.ts` + 複製 css）。
- `publishConfig` 會在發布時把 `exports` / `main` / `types` 切到 `dist/`（本地開發仍指 `src/`）。
- scoped 公開套件的 `--access public` 已設在 `publishConfig.access`。

### 4. 推上 GitHub

```bash
git push --follow-tags
```

### 5. 建立 GitHub Release

以 tag 建立 Release，內文用 CHANGELOG 對應版本的段落：

```bash
gh release create vX.Y.Z --title vX.Y.Z --notes-file <該版 CHANGELOG 段落>
```

Git tag 與 GitHub Release 從 v0.6.0 開始；更早的版本只發布在 npm（當時在 eShop monorepo 內開發）。

---

## 驗收檢查

- npm 頁面：README 的「繁體中文 / LICENSE / THIRD_PARTY_NOTICES」連結能跳到 GitHub（用絕對 URL，不再 404）、右側出現 Repository 連結。
- 安裝測試：在一個乾淨專案 `npm i @tiaohsun/vue-rich-text-editor vue @tiptap/core @tiptap/pm @tiptap/vue-3`，`import { RichTextEditor } from '@tiaohsun/vue-rich-text-editor'` 型別與執行正常。

---

## 備註

- `dist/` 為產生物，已被 git 忽略（發布時由 `prepack` 重建）。
- `@tiptap/*` 與 `vue` 為 **peerDependencies**（避免消費端出現重複的 ProseMirror/Tiptap 實例）。
- Tiptap 透過 npm 依賴、build externalize，**未內嵌**，故無需在 `THIRD_PARTY_NOTICES.md` 列出；Lucide 因內嵌 SVG path 才需列。
- 0.5.0 以前的版本在 eShop monorepo 內開發，以 `git subtree` 同步到本 repo；本 repo 的歷史即為當時的同步結果。
