# OpenDash Admin UI/UX & Design-System Polish — Batch 2 (`admin-ui-batch2-polish`)

**Status:** Approved
**Date:** 2026-12-05
**Author:** Nova / Elephant
**Approved By:** Owner (chat approval 2026-12-05)
**Approval Evidence:** Owner reviewed Batch 2 live & design-system audit (Categories & Tags, Contact, Content Types) and approved "sửa đợt 2" in chat on 2026-12-05.
**Goldfish Review:** Skipped (isolated Admin UI/UX polish with 0 Rust changes and 0 SQL migrations, approved directly by Owner per AGENTS.md 7-step EGM)
**SQL Migrations:** 0 (`0` net `sqlite_schema` objects)
**New Dependencies:** 0

---

## Overview

Đặc tả này chuẩn hóa toàn bộ giao diện, hành vi tương tác và mức độ tuân thủ **Admin Design System Style A** (`AdminPrimitives.tsx`, `@theme` tokens `--color-od-*` trong `styles.css`, input/select `h-9` và khoảng cách card nhất quán) cho **Đợt 2 (3 màn hình tiếp theo thuộc nhóm Content)**:
1. **Categories & Tags (`#/posts/categories`, `#/posts/tags`, `#/posts/categories/<id>/edit`)** (`TaxonomyPage`, `TermEditPage`, `TermSeoFields`, `RobotsFields`, `TermMetaFieldGroups`)
2. **Contact (`#/contact`, `#/contact/inbox`)** (`ContactPanel`, `ContactFieldRowEditor`, `ContactFormSheetPanel`, `ContactInboxPanel`, `ContactMessageDetails`)
3. **Content Types (`#/content-structure/content-types`)** (`ContentTypeSchemaSettings`, `ContentTypeForm`, `ContentTypeGeneralPanel`, `ContentTypeColumnsEditor`, `ContentTypeEntryBlockers`, `EditorLayoutConfigurator`)

Phạm vi hoàn toàn ở tầng Admin frontend (`cms/admin/src/`) và tài liệu EGM (`docs/designs/`). Không thay đổi Rust, không thêm SQL migration, không thêm npm dependency.

---

## The Problem

Qua kiểm tra trực tiếp trên bản build sạch tại `1440×900` và `390×844` kết hợp đối chiếu mã nguồn:
1. **Categories & Tags (`B2-01`, `B2-02`):**
   - Thẻ term trên mobile `390×844` xếp `View archive`, `Edit`, `Delete` cùng hàng ngang với phần chữ làm chữ bị ép vỡ từng ký tự (`Desig / n / Syste / ms`); trên desktop cột chữ cũng bị nén ~90px. Khi rỗng (`0` mục) vẫn hiển thị thanh `Select this page` / `Delete selected (0)` và phân trang. Lúc `definition` đang tải nháy dòng mô tả `"Flat taxonomies..."` cho cả Category.
   - `AdminShell` đã bọc `.od-admin-card`, nhưng `TermEditPage` lồng card trắng cộng thêm các `<fieldset>/<legend>` cắt viền ở `TermSeoFields`, `RobotsFields`, `TermMetaFieldGroups` (tới 4 lớp viền); checkbox `noindex` dùng `accent-sky-600` lệch `--color-od-accent` và checkbox danh sách chưa gắn styling.
2. **Contact (`B2-03`, `B2-04`, `B2-05`):**
   - `ContactPanel` dùng nút đen `bg-zinc-900` cho form switcher pills và `Create form`/`Save form` (tương phản trực diện với nút xanh `AdminButton primary` của Google Sheets ngay dưới), dùng `text-indigo-600` cho `+ Add field`, và dùng `<button>` thô cho `+ New form`, `Delete form`, các nút `ContactFormSheetPanel` (`Generate secret`, `Show`/`Hide`, `Copy Apps Script`) và `ContactMessageDetails` (`Resend email notification`, `Sync to Google Sheets`).
   - `ContactInboxPanel` có `<select aria-label="Bulk action">` không class (`31px`, label dính sát viền), `Status` & `Form` dùng `.od-input block` khiến `<select>` cao `58px` rớt mũi tên xuống dòng 2, `<fieldset>` groove mặc định bị cắt trên mobile, `AdminAlert` thiếu gap, bảng không padding/style `thead`, và `ContactFieldRowEditor` không hiển thị nhãn cột trên mobile `390px`.
   - Cả 3 thành phần Contact lồng thêm card `border bg-white p-4` bên trong `.od-admin-card`, đồng thời `max-w-3xl` bỏ trống ~365px bên phải trên desktop và bóp hẹp mobile còn `279px`.
3. **Content Types (`B2-06`, `B2-07`, `B2-08`):**
   - `AdminTabs` trong `ContentTypeSchemaSettings` thiếu `wrap` nên ở `390×844` xuất hiện thanh cuộn ngang dày che/sát gạch chân active.
   - `Publishing workflow` `<select>` bị wrap `"Publish immediately (immediate)"` thành 2 dòng (`~52px`) trong cột hẹp; hàng `Menu icon` chật; `<fieldset>/<legend>` và các card trắng lồng 3–4 lớp bên trong `.od-admin-card`.
   - `ContentTypeColumnsEditor` & `ContentTypeEntryBlockers` còn `<button>` `Retry` không styling; `EditorLayoutConfigurator` dùng control `h-6`/`h-7`, link `Remove subgroup` không `AdminButton`, thiếu gap trên `AdminAlert`, hàng Sidebar/Mobile chật dễ gãy chữ, và checkboxes thiếu `accent-od-accent`.

---

## Goals

- Giữ nguyên toàn bộ `data-testid`, nhãn ngữ nghĩa và hợp đồng Playwright E2E hiện có, đồng thời không làm phát sinh chuỗi i18n lỗi hoặc tăng LOC vượt ngưỡng `loc-baseline.json` (`ContentTypeSchemaSettings.tsx <= 1299`).
- Chuẩn hóa **Categories & Tags**: thẻ term thoáng trên cả Desktop & Mobile, ẩn bulk/pagination khi rỗng, bỏ nháy mô tả lúc tải, thay `<legend>` cắt viền bằng tiêu đề sạch và đồng bộ `accent-od-accent` + `loading`.
- Chuẩn hóa **Contact**: bỏ toàn bộ `bg-zinc-900` / `text-indigo-600` / nút raw sang `AdminButton` & `--color-od-accent`, sửa triệt để `<select>` `58px` & `Bulk action` không class, bảng Inbox chuẩn Style A, thêm nhãn `sm:hidden` cho `ContactFieldRowEditor` và nới rộng bố cục khỏi viền lồng `max-w-3xl`.
- Chuẩn hóa **Content Types**: bật `AdminTabs wrap` trên mobile, sửa `<select>` `Publishing workflow` & `Menu icon`, phẳng hóa lớp card/fieldset thừa, đồng bộ `AdminButton`/`h-8` & `accent-od-accent` trong `ColumnsEditor`/`EntryBlockers`/`EditorLayoutConfigurator`.

## Non-Goals

- Không sửa mã Rust (`cms/crates/`), SQLite schema/migrations, hoặc HTTP API contracts.
- Không thêm npm package mới vào `cms/admin/package.json`.
- Không chỉnh sửa màn hình Đợt 3–7 hoặc các màn đã xong ở Đợt 1 (`Dashboard`, `EntryListPage`, `MediaLibrary`).

---

## Detailed Implementation Plan

### Slice S01: Categories & Tags (`B2-01`, `B2-02`)

- **Dependencies:** None (trực tiếp từ `origin/main`).
- **File Ownership:**
  - `cms/admin/src/features/taxonomy/TaxonomyPage.tsx`
  - `cms/admin/src/features/taxonomy/TermEditPage.tsx`
  - `cms/admin/src/features/taxonomy/TermSeoFields.tsx`
  - `cms/admin/src/features/taxonomy/TermMetaFieldGroups.tsx`
  - `cms/admin/src/features/seo/RobotsFields.tsx`
- **Acceptance Criteria:**
  - Trên mobile `390×844` và desktop `1440×900`, tên/slug trong card danh sách term không bị vỡ từng ký tự; thanh bulk và phân trang ẩn khi rỗng; helper mô tả chỉ render khi `definition !== null`; `View archive` có nền/hover/focus ring; `Refresh` & submit dùng `loading`.
  - `<fieldset>` ở `TermSeoFields`, `RobotsFields`, `TermMetaFieldGroups` dùng `sr-only` `<legend>` + tiêu đề Style A sạch, không cắt ngang đường viền; toàn bộ checkboxes dùng `accent-od-accent`.
  - `npm --prefix cms/admin run typecheck` đạt.
- **Rollback:** `git revert` commit của Slice S01.

### Slice S02: Contact Forms, Google Sheets & Inbox (`B2-03`, `B2-04`, `B2-05`)

- **Dependencies:** Slice S01.
- **File Ownership:**
  - `cms/admin/src/features/contact/ContactPanel.tsx`
  - `cms/admin/src/features/contact/ContactFieldRowEditor.tsx`
  - `cms/admin/src/features/contact/ContactFormSheetPanel.tsx`
  - `cms/admin/src/features/contact/ContactInboxPanel.tsx`
  - `cms/admin/src/features/contact/ContactMessageDetails.tsx`
- **Acceptance Criteria:**
  - Không còn nút/pill `bg-zinc-900` hoặc `text-indigo-600`; toàn bộ CTA/nút hành động trong `ContactPanel`, `ContactFormSheetPanel`, `ContactMessageDetails` dùng `AdminButton` + `od-accent`.
  - Không còn viền card trắng lồng `max-w-3xl` thừa trong `.od-admin-card`.
  - Ở Inbox, `Search messages`, `Status`, `Form`, `Export CSV`, `Bulk action <select>` và `Apply` đều cùng chiều cao chuẩn `36px` (`h-9`), không bị `<fieldset>` groove hay bảng thiếu padding; mobile `ContactFieldRowEditor` có nhãn rõ ràng.
  - `npm --prefix cms/admin run typecheck` đạt.
- **Rollback:** `git revert` commit của Slice S02.

### Slice S03: Content Types & Layout Configurator (`B2-06`, `B2-07`, `B2-08`)

- **Dependencies:** Slice S02.
- **File Ownership:**
  - `cms/admin/src/features/content/ContentTypeSchemaSettings.tsx`
  - `cms/admin/src/features/content/ContentTypeForm.tsx`
  - `cms/admin/src/features/content/ContentTypeGeneralPanel.tsx`
  - `cms/admin/src/features/content/ContentTypeColumnsEditor.tsx`
  - `cms/admin/src/features/content/ContentTypeEntryBlockers.tsx`
  - `cms/admin/src/features/content/EditorLayoutConfigurator.tsx`
- **Acceptance Criteria:**
  - `ContentTypeSchemaSettings.tsx` giữ `<= 1299` LOC theo `loc-baseline.json`, truyền `wrap` trên `AdminTabs` (không sinh thanh cuộn ngang dày ở `390×844`) và giữ focus ring trên CPT switcher.
  - `Publishing workflow` `<select>` hiển thị 1 dòng `36px` không bị wrap; hàng `Menu icon` thoáng; bỏ card trắng lồng và `<legend>` cắt viền.
  - `Retry`, `Subgroups`, `Remove subgroup` dùng `AdminButton`; control sắp xếp/chọn vùng trong `EditorLayoutConfigurator` chuẩn `h-8` & `rounded-md` không bó chật ở Sidebar/Mobile; checkboxes gắn `accent-od-accent`.
  - `npm --prefix cms/admin run typecheck` đạt.
- **Rollback:** `git revert` commit của Slice S03.

### Verification Plan

- **Tier 0 (giữa các Slice):**
  ```powershell
  npm --prefix cms/admin run typecheck
  ```
- **Tier 1 (sau khi hoàn tất S03 trong worktree):**
  ```powershell
  python cms/scripts/check-standards.py
  python cms/scripts/check-standards.py --self-test
  python cms/scripts/check-plans.py
  python cms/scripts/check-plans.py --self-test
  python .agents/scripts/check-agent-artifacts.py
  cargo fmt --manifest-path cms/Cargo.toml --all --check
  npm --prefix cms/admin run typecheck
  npm --prefix cms/admin run build
  node cms/scripts/check-i18n.mjs --strict
  npm --prefix cms/admin run test:nav
  node --test cms/admin/scripts/test-media-selection.mjs
  npm --prefix cms/admin run test:media-preview
  npm --prefix cms/admin run test:studio-ux
  python cms/scripts/run-tests.py --changed
  git diff --check
  ```
- **Live Browser Verification (`1440×900` & `390×844`):**
  - Build `opendash.exe` trong worktree và chạy cổng riêng `18772`, kiểm chứng trực tiếp qua trình duyệt ở cả `1440×900` và `390×844` trên `#/posts/categories`, `#/posts/tags`, `#/posts/categories/<id>/edit`, `#/contact` (Forms + Google Sheets + Inbox) và `#/content-structure/content-types` (Create CPT, Overview & Columns, Delete dialog, Taxonomies, Editor layout), kèm Visual QA ảnh chụp, `0` console errors, `0` lỗi API sau đăng nhập và `document.querySelectorAll('main').length === 1`.
