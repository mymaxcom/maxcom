# Golden screenshots

Every screen of the surau app, rendered in Bahasa Malaysia over the
realistic box of `test/support/fake_box.dart` (Surau Contoh: Ustaz
Ali the admin, Aminah binti Yusof the treasurer, kuliah, pengumuman,
posters, petugas) through the production providers. Each name below exists
at the three sizes of `test/golden_sizes.dart` unless marked phone only:

| Size | Logical px | PNG px (2x) |
|---|---|---|
| `phone` | 412 x 915 (Pixel 7 class Android phone) | 824 x 1830 |
| `ipadMiniPortrait` | 744 x 1133 (iPad mini 6 in Safari) | 1488 x 2266 |
| `ipadMiniLandscape` | 1133 x 744 | 2266 x 1488 |

Regenerate with `flutter test --update-goldens` from `apps/surau-app`, then
open the PNGs and look at them (BM wording, nothing clipped at phone
width, the iPad landscape width used, 48 dp tap targets). PNGs are
platform-rendered and are only generated and checked on the operator's
laptop. `test/screens/all_goldens_test.dart` fails when any PNG of the
required list (`test/support/golden_index.dart`) is missing or absent
from this file.

## The 22 screens of the plan (Task 12)

| Golden | Screen and state | Rendered by |
|---|---|---|
| `enrol_scan` | Enrol, step 1 with the camera | `test/features/enrol/enrol_screen_test.dart` |
| `enrol_manual` | Enrol, paste the code | `test/features/enrol/enrol_screen_test.dart` |
| `unlock` | Unlock with the PIN pad | `test/features/unlock/unlock_screen_test.dart` |
| `dashboard` | Home for an AJK member: board and preview tile | `test/features/shell/dashboard_test.dart` |
| `dashboard_offline` | Home with the box away: banner, last data | `test/features/shell/dashboard_test.dart` |
| `forbidden` | Sent home with `Tiada kebenaran untuk tindakan ini` | `test/features/shell/dashboard_test.dart` |
| `settings_list` | Feature list by group with switches | `test/screens/settings_test.dart` |
| `settings_iqamah` | One feature's form (week table) | `test/screens/settings_test.dart` |
| `settings_backgrounds` | Background images picker | `test/screens/settings_test.dart` |
| `content_list_kuliah` | Kuliah list | `test/screens/content_test.dart` |
| `content_edit_kuliah` | Kuliah editor | `test/screens/content_test.dart` |
| `content_edit_poster` | Poster editor (new poster: title prefilled `Poster 3`, image picker, days, dates, order, `Pratonton di TV`) | `test/screens/content_test.dart` |
| `content_edit_tilawah` | Tilawah slot editor | `test/screens/content_test.dart` |
| `preview` | Kiosk preview page | `test/screens/preview_test.dart` |
| `islamic` | Islamic content caches | `test/screens/islamic_test.dart` |
| `prayer_data` | Prayer data import | `test/screens/prayer_data_test.dart` |
| `users` | People, Pengguna tab | `test/screens/users_test.dart` |
| `enrol_qr` | A new user's enrolment QR (fingerprint behind Butiran teknikal) | `test/screens/users_test.dart` |
| `devices` | People, Peranti tab | `test/screens/devices_test.dart` |
| `pairing` | People, Skrin TV tab (pending TV) | `test/screens/devices_test.dart` |
| `audit` | Log perubahan with one entry open | `test/screens/audit_test.dart` |
| `this_device` | Peranti ini | `test/screens/this_device_test.dart` |

## Further states

| Golden | Screen and state | Rendered by |
|---|---|---|
| `dashboard_tech_check` | Admin home with the failure-only technical check line | `test/features/shell/dashboard_test.dart` |
| `dashboard_three_roles` | Home for Pentadbir, Bendahari dan Media | `test/features/shell/dashboard_test.dart` |
| `menu` | The `Lagi` sheet (phone) or account sheet (iPad) | `test/features/shell/dashboard_test.dart` |
| `settings_live_youtube` | Siaran langsung YouTube for a Pentadbir MAXCOM: choice cards, templates, Lanjutan card | `test/features/settings_widgets_test.dart` |
| `settings_tilawah` | Tilawah: reciter picker, volume slider, Lanjutan storage chips | `test/features/settings_widgets_test.dart` |
| `settings_first_azan` | Azan pertama Subuh: minute chips and the audio list | `test/features/settings_widgets_test.dart` |
| `settings_auto_tone` | Warna teks: swatches and the TV preview | `test/features/settings_widgets_test.dart` |
| `settings_solat_screen` | Skrin sedang solat: preset messages with a counter | `test/features/settings_widgets_test.dart` |
| `settings_tarawih` | Solat tarawih: Hijri month, gap chips, length slider | `test/features/settings_widgets_test.dart` |
| `camera_form` | Kamera luaran, set up (mockup 07) | `test/features/live_camera_form_test.dart` |
| `camera_form_new` | Kamera luaran, first time, Lanjutan open (08) | `test/features/live_camera_form_test.dart` |
| `camera_form_off` | Kamera luaran switched off, record kept (09) | `test/features/live_camera_form_test.dart` |
| `camera_test_running` | Uji sambungan running (10) | `test/features/live_camera_form_test.dart` |
| `camera_test_ok` | Uji sambungan success with chips (11) | `test/features/live_camera_form_test.dart` |
| `camera_test_unreachable` | Uji gagal: tidak dihubungi (12) | `test/features/live_camera_form_test.dart` |
| `camera_test_login` | Uji gagal: kata laluan (13) | `test/features/live_camera_form_test.dart` |
| `camera_test_codec` | Uji gagal: codec (14) | `test/features/live_camera_form_test.dart` |
| `camera_test_path` | Uji gagal: laluan strim (15) | `test/features/live_camera_form_test.dart` |
| `camera_password_change` | Tukar kata laluan (16) | `test/features/live_camera_form_test.dart` |
| `settings_ayat_card` | Kad ayat: the three modes with a sentence each, verses hidden (daily selection) | `test/features/settings_widgets_test.dart` |
| `settings_ayat_card_manual` | Kad ayat, Pilih sendiri: surah, start verse, 1 to 3 verse chips, what the TV shows | `test/features/settings_widgets_test.dart` |
| `settings_system` | Sistem (Lanjutan): the three system values | `test/features/settings_widgets_test.dart` |
| `settings_order` | Susunan kad di skrin TV: nine cards, drag handle, up and down | `test/screens/settings_order_test.dart` |
| `settings_search` | Tetapan search for azan: matching groups open, reasons shown | `test/screens/settings_order_test.dart` |
| `settings_search_empty` | Tetapan search with no result | `test/screens/settings_order_test.dart` |
| `settings_list_superadmin` | Tetapan bottom for a Pentadbir MAXCOM: the Lanjutan group open | `test/screens/settings_order_test.dart` |
| `settings_applock_superadmin` | Kunci aplikasi with the always-on row for this device | `test/screens/settings_order_test.dart` |
| `enrol_ttl` | Daftar peranti form with Kod sah selama | `test/screens/settings_order_test.dart` |
| `settings_data_sources` | Sumber data internet: one card per source (name, https address) | `test/screens/settings_test.dart` |
| `settings_surau_info_logo` | Maklumat surau with the logo picture field holding a logo, `Laraskan gambar`, the `Paparkan nama surau juga` switch and the header as the TV draws it | `test/screens/settings_test.dart` |
| `preview_ssl` | Preview frame when the box certificate did not match the pinned one: one calm line, Cuba lagi, figures behind Butiran teknikal | `test/screens/preview_test.dart` |
| `dashboard_logo` | Home with the surau logo beside the name (header on a phone, rail on the iPad) | `test/features/shell/dashboard_test.dart` |
| `unlock_logo` | Unlock with the surau logo above the name | `test/features/unlock/unlock_screen_test.dart` |
| `content_list_poster` | Poster list: thumbnail, title, days and dates per row | `test/screens/content_test.dart` |
| `image_adjust_logo` | Adjust screen for the surau logo, step 1 (the wordmark on white: free frame on the trim box, `Buang latar putih` preselected from the box's analysis, before/after on the kiosk's dark colour) | `test/content/image_adjust_test.dart` |
| `image_adjust_square` | Adjust screen for the logo, step 2 (square icon crop with the app icon and browser icon as they will be) | `test/content/image_adjust_test.dart` |
| `image_adjust_penceramah_circle` | Adjust screen for a speaker photo: circle frame | `test/content/image_adjust_test.dart` |
| `image_adjust_poster` | Adjust screen for a poster: 16:9 frame, the whole picture inside it | `test/content/image_adjust_test.dart` |
| `dashboard_wide_logo` | Home with the wide wordmark and `Paparkan nama surau juga` off: the logo by height in its own shape, no text name (header on a phone, rail on the iPad) | `test/features/shell/dashboard_test.dart` |
| `unlock_wide_logo` | Unlock with the wide wordmark and the text name off | `test/features/unlock/unlock_screen_test.dart` |
| `enrol_review_wide_logo` | Enrol review with the invitation box's wide wordmark and the text name off | `test/features/enrol/enrol_screen_test.dart` |
| `enrol_pin_set` | Enrol review when the box says the PIN exists | `test/features/enrol/enrol_screen_test.dart` |
| `enrol_pin_new` | Enrol review when a PIN must be created | `test/features/enrol/enrol_screen_test.dart` |
| `enrol_review` | Enrol review (older box, both PIN choices) | `test/features/enrol/enrol_screen_test.dart` |
| `enrol_expired` | Expired invitation with the help card | `test/features/enrol/enrol_screen_test.dart` |
| `enrol_done` | Enrolled | `test/features/enrol/enrol_screen_test.dart` |
| `unlock_auto` | Unlock when the box has its app lock off: surau, greeting, spinner and `Membuka kunci`, no pad | `test/features/unlock/unlock_screen_test.dart` |
| `enrol_review_nolock` | Enrol review when the box has its app lock off: no PIN choice, one line saying so | `test/features/enrol/enrol_screen_test.dart` |
| `this_device_nolock` | This device with the app lock off: no Tukar PIN or fingerprint row, `Kunci aplikasi dimatikan` | `test/screens/this_device_test.dart` |
| `settings_applock` | Settings page Kunci aplikasi: the switch and its help text | `test/screens/settings_test.dart` |
| `unlock_new_pin`, `unlock_locked`, `unlock_revoked`, `unlock_unreachable`, `unlock_forgot_pin`, `unlock_three_roles` | Unlock states | `test/features/unlock/unlock_screen_test.dart` |
| `user_edit` | User editor with the role multi-select | `test/screens/users_test.dart` |
| `help_card`, `help_card_glass` | Help card on paper and on glass (phone only) | `test/features/common/help_card_test.dart` |
| `live_idle` | Live tab ready: today's kuliah pre-selected, the camera in its frame, Skrin surau, YouTube and Rakaman rows, `Mula siaran` | `test/screens/live_test.dart` |
| `live_running` | Live tab on air: red tally frame and timer, duration, bitrate and fps, both legs `Bersiaran`, recording parts and size, `Berhenti` | `test/screens/live_test.dart` |
| `live_warning` | On air with the YouTube leg `Cuba lagi dalam 5 s` and the battery, heat and keep-the-screen-on warnings | `test/screens/live_test.dart` |
| `live_stopped` | The `Siaran tamat` summary: duration, the short YouTube line, where the recording is, `Lihat di YouTube` | `test/screens/live_test.dart` |
| `live_youtube_signin` | An admin connecting the surau's YouTube account: the device code, `Buka halaman Google`, waiting for approval | `test/screens/live_test.dart` |
| `live_recordings_pending` | `Rakaman belum disimpan` notice for web recording parts left from the last broadcast | `test/screens/live_test.dart` |
| `live_src_folded` | Siaran langsung, bahagian dilipat: ringkasan Audio "Audio kamera + Mikrofon telefon, selaras" (mockup 01) | `test/screens/live_source_test.dart` |
| `live_src_open` | All four sections open: Sumber video, Audio, Ke mana siaran pergi, Tetapan siaran (02) | `test/screens/live_source_test.dart` |
| `live_src_unreachable` | Kamera luaran tidak dapat dihubungi: still selectable with the warning (03) | `test/screens/live_source_test.dart` |
| `live_src_cam_off` | Kamera luaran dimatikan: phone camera, the reason and Buka Kamera luaran (04) | `test/screens/live_source_test.dart` |
| `live_src_add_sheet` | Tambah audio sheet, Mic-in greyed with its reason (05) | `test/screens/live_source_test.dart` |
| `live_src_box_input` | Audio kamera + Mic-in pada kotak, two Kelantangan rows (06) | `test/screens/live_source_test.dart` |
| `live_align_searching` | Alignment searching: microphone held out until Selaras (28) | `test/screens/live_source_test.dart` |
| `live_align_failed` | Belum selaras with Guna Mikrofon telefon sahaja (29) | `test/screens/live_source_test.dart` |
| `live_cam_no_audio` | Camera with no audio: Imbangan masa audio and Uji tepukan (30) | `test/screens/live_source_test.dart` |
| `live_all_muted` | All volumes at 0: Siaran tiada bunyi warning (31) | `test/screens/live_source_test.dart` |
| `live_phone_cam_box_input` | Phone camera + Mic-in pada kotak: recording note and 1 hingga 2 saat lewat (34) | `test/screens/live_source_test.dart` |
| `live_src_run_mix` | On air, camera 40% + phone microphone, Selaras (17) | `test/screens/live_source_test.dart` |
| `live_src_run_cam_only` | On air, camera audio only (18) | `test/screens/live_source_test.dart` |
| `live_src_run_reconnecting` | Camera lost for seconds: last picture, microphone goes on (19) | `test/screens/live_source_test.dart` |
| `live_src_run_lost` | Camera lost for minutes, Tukar ke kamera telefon (20) | `test/screens/live_source_test.dart` |
| `live_src_run_back` | Camera back, re-aligning before the camera audio is mixed again (32) | `test/screens/live_source_test.dart` |
| `live_src_run_other` | Another device's live, read-only mix, Berhenti disabled (21) | `test/screens/live_source_test.dart` |
| `live_src_run_other_admin` | Same for the Pentadbir: Henti kecemasan | `test/screens/live_source_test.dart` |
| `live_src_stop_dialog` | Hentikan siaran? dialog (22) | `test/screens/live_source_test.dart` |
| `live_ipad_pre` | iPad before the live: camera + iPad microphone, aligned at the start (23) | `test/screens/live_source_test.dart` |
| `live_ipad_run` | iPad on air, box-combined mix (24) | `test/screens/live_source_test.dart` |
| `live_ipad_mic_lost` | iPad microphone lost, the live goes on with the camera audio (33) | `test/screens/live_source_test.dart` |
| `live_ipad_cam_audio_only` | iPad with camera audio only: controller and preview (35) | `test/screens/live_source_test.dart` |
| `theme_sample` | Theme sample page | `test/app/theme_test.dart` |
| `arabic_fonts` | Bismillah in the Quran style and a surah name in the UI fallback (phone only) | `test/app/arabic_fonts_test.dart` |

## Plan 6 Task 9: sync (rendered by `test/screens/sync_test.dart`)

| Golden | Screen and state |
|---|---|
| `sync_chip_synced` | Settings list with the chip `Diselaraskan` (synced through MAXCOM) |
| `sync_chip_pending` | The chip with 3 edits waiting (`3 menunggu` on a phone, `3 perubahan menunggu` on an iPad) |
| `sync_chip_offline` | The chip offline, red outline (`Luar talian`, the whole sentence on an iPad) |
| `sync_chip_waking` | The chip while the cloud starts (`Menyambung ke awan...`) |
| `sync_chip_cloud` | Synced through the cloud, with a red count of 2 conflicts |
| `sync_sheet` | The chip's sheet: connection, last sync, waiting, `Selaraskan sekarang`, `Lihat konflik` |
| `conflicts` | Konflik: a superseded announcement with the winner, two refusals in BM |
| `conflicts_empty` | Konflik with none: `Tiada konflik` |
| `live_only_dialog` | `Perlukan sambungan` naming `Daftar peranti baharu`, offline |
| `sync_settings_linked` | Penyelarasan awan, linked, with the last send and receive |
| `sync_settings_unlinked` | Penyelarasan awan, not linked, with the last error |
| `unlock_revoked_sync` | Unlock after the server revoked this device: `Peranti ini telah dibatalkan`, `Daftar semula` |
| `devices_cloud` | Devices through the cloud: `Daftar peranti baharu` and the enrol-from-home note |

## Plan 14 Task 7: hadis (rendered by `test/screens/hadis_test.dart`)

| Golden | Screen and state |
|---|---|
| `hadis_list` | Senarai hadis: 9 saved, source badges, grades, switches and bins, 66518 flagged `Teks dikemas kini` |
| `hadis_search_categories` | Cari hadis at the category roots |
| `hadis_search_results` | Cari hadis results for `amalan`; on iPad landscape the detail opens beside the list |
| `hadis_search_offline` | `Carian perlukan internet` with `Urus hadis tersimpan` and `Cuba lagi` |
| `hadis_detail` | Butiran hadis of the long 66513: the TV preview in parts and the `Panjang untuk TV` note |
| `hadis_settings` | Tetapan > Hadis: source, order, turnover, fields, grades, sticky `Simpan` |
| `hadis_remove_own` | `Buang hadis ini?` for an own hadis: red, `Buang kekal` (phone only) |
| `hadis_remove_provider` | `Buang hadis ini?` for a HadeethEnc hadis: teal, can be added again (phone only) |
| `hadis_update_dialog` | `Teks dikemas kini di HadeethEnc` with the new text (phone only) |
## Plan 13: prayer sources and data

| Golden | Screen and state | Rendered by |
|---|---|---|
| `prayer_data_sources` | Data waktu solat with the source of each day coloured and the source line | `test/screens/prayer_data_test.dart` |
| `prayer_import` | Import a prayer file: the file, the preview and the choice | `test/screens/prayer_import_test.dart` |
| `prayer_import_preview` | The import preview after a clean dry run | `test/screens/prayer_import_test.dart` |
| `prayer_location` | Lokasi surau in Malaysia: country, zone and coordinates | `test/screens/prayer_location_test.dart` |
| `prayer_location_ke` | Lokasi surau outside Malaysia (Kenya), not yet located | `test/screens/prayer_location_test.dart` |
| `prayer_records` | Rekod import: file, range, choice, person and state | `test/screens/prayer_records_test.dart` |
| `prayer_sources` | Sumber waktu solat: order of official, local calculation and file | `test/screens/prayer_sources_test.dart` |
| `prayer_zone` | Zon JAKIM: the list by district and what is stored | `test/screens/prayer_zone_test.dart` |
| `theme_gallery` | Templat paparan: the active theme with its live preview and Ubah suai, then the grid of the five built-in themes and the Muat naik tema button | `test/screens/theme_gallery_test.dart` |
| `theme_gallery_eight` | Templat paparan on a surau whose boxes all list eight themes: the grid of eight built-in themes, Bar and Flipboard with the new badge | `test/screens/theme_gallery_test.dart` |
| `theme_editor` | Ubah suai for Creative on the Kuliah screen: live preview, screen chips with a gold dot, the controls with Diubah badges | `test/screens/theme_editor_test.dart` |
| `theme_editor_arab` | Ubah suai for Arabic Art on the Ayat Arab screen: the Arab group, Tulisan Arab with the three faces and their sample, size, mark colour (switched off with its note under Uthmani Hafs), line spacing, translation place | `test/screens/theme_editor_arab_test.dart` |
| `theme_upload_ok` | Muat naik tema, step 2: the theme file is valid, preview of the staged pack, its details, Batal and Pasang | `test/screens/theme_upload_test.dart` |
| `theme_upload_refused` | Muat naik tema, step 2: a file made for a newer contract, the box's sentence and Tutup | `test/screens/theme_upload_test.dart` |
| `theme_upload_warn` | Muat naik tema, step 2: valid with two warnings (CSS newer than Chrome 91, a large font) and Pasang juga | `test/screens/theme_upload_test.dart` |
## Admin UI/UX round 1 (operator decisions 2026-11-18)

The top bar of every shell page now ends with the MAXCOM cloud and box icons, and the settings area is named Konfigurasi, so most goldens above were regenerated for those two changes only.

| Golden | Screen and state | Rendered by |
|---|---|---|
| `connection_icons_cloud_<state>`, `connection_icons_box_<state>` | The status icon on glass in each of connected, connecting, syncing, disconnected (single size) | `test/features/shell/connection_icons_test.dart` |
| `dashboard_en`, `dashboard_ar` | The new dashboard in English and Arabic with Perlu perhatian (phone only) | `test/features/shell/dashboard_test.dart` |
| `dashboard_system_open` | Butiran sistem unfolded: the old status board (phone only) | `test/features/shell/dashboard_test.dart` |
| `language_switch_ms`, `language_switch_en`, `language_switch_ar` | The dashboard after each tap on the BM, EN, Arabic switch (phone only) | `test/features/common/language_switch_test.dart` |

## Timetable import, from the lecture list to a failure (release 2026.11.16)

Captured at the phone and iPad mini landscape sizes only. Wording and layout follow mockup screens 1 to 5 of `maxcom-work/mockups/import-jadual-kuliah`.

| Golden | Screen and state | Rendered by |
|---|---|---|
| `kimp_entry_list` | Kuliah list with Import jadual, Tambah kuliah and Rekod import (screen 1) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_entry_ready` | Kuliah list with the gold strip Jadual sudah dibaca (screen 1) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_entry_reading` | Kuliah list with the strip Jadual sedang dibaca (screen 1) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_pick` | Import jadual: target, steps and the three sources (screen 2) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_pick_bottom` | Import jadual scrolled to the limits, balance and privacy line (screen 2) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_pick_chosen` | A chosen picture with Muat naik dan baca (screen 2) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_pick_toobig` | A file over its limit, not counted (screen 2) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_nocloud_admin` | Surau not linked to the cloud, Pentadbir view with steps (screen 3) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_nocloud_media` | Surau not linked to the cloud, Media view (screen 3) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_offline` | The cloud cannot be reached (screen 3) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_wait_upload` | The file going up with progress (screen 4) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_wait_cold` | The cloud being woken with its clock (screen 4) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_wait_reading` | Reading with the four steps (screen 4) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_fail_none` | No timetable found (screen 5) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_fail_retry` | Reading not finished, Cuba lagi (screen 5) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_fail_limit_month` | Monthly limit reached (screen 5) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_fail_limit_day` | Daily limit reached (screen 5) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_fail_busy` | Another timetable is being read (screen 5) | `test/features/kuliah_import/flow_goldens_test.dart` |
| `kimp_fail_off` | Import switched off for now (screen 5) | `test/features/kuliah_import/flow_goldens_test.dart` |

## Timetable import, from the review to the records (release 2026.11.16)

Wording and layout follow mockup screens 6 to 10. The first six are captured at the phone and iPad mini landscape sizes, the last five at the phone size only.

| Golden | Screen and state | Rendered by |
|---|---|---|
| `kimp_review` | Review list, top, with the summary and the filters (screen 6) | `test/features/kuliah_import/review_goldens_test.dart` |
| `kimp_review_rows` | Review list scrolled to a red row (screen 6) | `test/features/kuliah_import/review_goldens_test.dart` |
| `kimp_review_attention` | Review list filtered to the rows that need a look (screen 6) | `test/features/kuliah_import/review_goldens_test.dart` |
| `kimp_time_how` | The time rule sheet with the gap and the rounding (screen 7) | `test/features/kuliah_import/review_goldens_test.dart` |
| `kimp_confirm` | The confirm summary before saving (screen 9) | `test/features/kuliah_import/review_goldens_test.dart` |
| `kimp_records` | Import records with Batalkan import (screen 10) | `test/features/kuliah_import/review_goldens_test.dart` |
| `kimp_edit_near` | Row editor with a near match lecturer (screen 7) | `test/features/kuliah_import/review_goldens_test.dart` |
| `kimp_edit_newface` | Row editor with a new lecturer and the picture taken from the poster (screen 7) | `test/features/kuliah_import/review_goldens_test.dart` |
| `kimp_edit_noprayer` | Row editor for a date with no prayer times (screen 7) | `test/features/kuliah_import/review_goldens_test.dart` |
| `kimp_done` | The import saved (screen 9) | `test/features/kuliah_import/review_goldens_test.dart` |
| `kimp_undo_blocked` | Undo refused because a lecture was edited since (screen 10) | `test/features/kuliah_import/review_goldens_test.dart` |

### Timetable import in English and Arabic

The main screens again in English (`_en`) and Arabic (`_ar`), to check the right to left order and the isolation of dates, times and names. `kimp_review_en` and `kimp_review_ar` are captured at the phone and iPad mini landscape sizes, the others at the phone size.

| Golden | Screen and state | Rendered by |
|---|---|---|
| `kimp_pick_en`, `kimp_pick_ar` | Import jadual: target, steps, sources, limits | `test/features/kuliah_import/lang_goldens_test.dart` |
| `kimp_wait_en`, `kimp_wait_ar` | Reading with the four steps | `test/features/kuliah_import/lang_goldens_test.dart` |
| `kimp_review_en`, `kimp_review_ar` | Review list with the poster | `test/features/kuliah_import/lang_goldens_test.dart` |
| `kimp_edit_en`, `kimp_edit_ar` | Row editor for a date with no prayer times | `test/features/kuliah_import/lang_goldens_test.dart` |
| `kimp_confirm_en`, `kimp_confirm_ar` | The confirm summary | `test/features/kuliah_import/lang_goldens_test.dart` |
| `kimp_records_en`, `kimp_records_ar` | Import records | `test/features/kuliah_import/lang_goldens_test.dart` |
