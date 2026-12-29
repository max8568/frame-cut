# 匯出格式 Implementation Plan

> **For agentic workers:** Execute with superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 匯出時可選影片（MP4、MOV、WebM）或聲音（MP3、WAV、M4A）。

**Architecture:** `X-FrameCut` 要求標頭新增 `format` 和 `bitrate`。`export_args` 依格式組出影片或純聲音的 FFmpeg 參數，下載時依副檔名決定檔案類型。網頁用現有的 `aria-pressed` 按鈕樣式做選項。

**Tech Stack:** Python 3.10 標準函式庫、FFmpeg、原生 JavaScript。不新增套件。

**Spec:** `docs/superpowers/specs/2026-12-29-export-format-design.md`

## Global Constraints

- 沒有 `format` 時輸出 MP4，編碼參數與現在完全相同。
- `format` 只接受 mp4、mov、webm、mp3、wav、m4a。`bitrate` 只接受 128、192、320，預設 192。
- 無音軌訊息：「這支影片沒有聲音，無法匯出聲音檔。」
- 使用者沒有要求 commit，各項工作完成後不 commit。

## Review Focus

1. 保留的片段落在音軌結束之後：該段應為靜音，總長度不變（Task 1 測試）。
2. 5.1(side) 音軌：WebM 和聲音格式混成立體聲（Task 1 測試）。
3. 沒有 `format` 的舊網頁：仍下載 MP4（Task 1 測試）。
4. 檔名已有其他副檔名：切換格式後只留一個正確的副檔名（Task 2 瀏覽器檢查）。
5. 匯出失敗後再試：選項重新出現，顯示伺服器的原因（Task 2 瀏覽器檢查）。

---

### Task 1: 伺服器支援六種格式

**Files:** Modify `app/server.py`；Test `tests/test_export.py`、`tests/test_server.py`

**Interfaces:**
- Produces: `export_args(source, edit, output) -> (args, duration)`，`edit` 可含 `format: str`、`bitrate: int`
- Produces: `class ExportError(ValueError)`，訊息可直接顯示在網頁上
- Produces: `POST /export` 的錯誤行 `{"error": 訊息}`，`GET /result/...` 的 `Content-Type` 對應格式

- [x] 寫測試：六種格式的編碼與長度、5.1 混音、音軌較短、無音軌、不合法的格式與音質、HTTP 匯出與下載
- [x] 執行並確認新測試失敗，現有 5 項通過
- [x] 實作
- [x] 執行 `python -m unittest`，全部通過

### Task 2: 匯出對話框

**Files:** Modify `app/web/index.html`、`app/web/editor.js`、`app/web/style.css`、`README.md`

**Interfaces:**
- Consumes: Task 1 的 `format`、`bitrate` 欄位和 `error` 訊息

- [x] 對話框加入影片／聲音、格式、音質三組按鈕，說明文字移到檔名下方
- [x] 切換時更新副檔名、說明文字和頁尾
- [x] 顯示伺服器回傳的錯誤訊息
- [x] 更新 README
- [x] 在瀏覽器匯出一次影片、一次聲音，並檢查無聲影片的錯誤訊息
