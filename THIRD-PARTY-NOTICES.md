# Third-party notices

MAXCOM is for non-commercial use by a surau. If it is ever offered to other surau, each licence below must be checked again.

## Quran translation, Malay: Tanzil.net

- Source: Tanzil.net (https://tanzil.net/trans/), translation `ms.basmeih`: Malay translation by Abdullah Muhammad Basmeih, file header "Last Update: September 7, 2012", downloaded 2026-12-09 from https://tanzil.net/trans/ms.basmeih.
- Terms followed (https://tanzil.net/trans/, Terms of Use): for non-commercial purposes only (MAXCOM is free and non-commercial, operator 9 Dec 2026); the file is shipped unchanged with its header; credited on the ayat card and in the app as "Terjemahan: Abdullah Muhammad Basmeih (Tanzil.net, kemas kini 7 Sep 2012)".
- File: `apps/box-server/src/islamic/bundled/ms.basmeih` (6236 verses), read in place on the box. The kiosk never contacts Tanzil.
- QuranEnc no longer lists any Malay translation (checked 2026-12-09), so its Malay fetch is no longer used.

## Quran translation, English: QuranEnc

- Source: QuranEnc (https://quranenc.com), translation key `english_saheeh`, version 1.1.2: English translation issued by Noor International Center.
- Terms followed (https://quranenc.com/en/home/api/): the text is shown unchanged; QuranEnc and the publisher are named and the version is shown on the ayat card; the version is kept in the file and the box checks QuranEnc's list weekly (internet only, never during a live) and updates to a newer version.
- File: `apps/box-server/src/islamic/bundled/english_saheeh.json`, shown on a TV set to English. The kiosk never contacts QuranEnc.

## Hadith: HadeethEnc

- Source: HadeethEnc (https://hadeethenc.com), Malay and English translations with the Arabic original, read through its public API by the box and kept on the box.
- Terms followed (https://hadeethenc.com/en/home, Terms and Policies): unchanged text, HadeethEnc credited on the hadith card, updated by the box's weekly check; a hadith removed at the source is flagged for the admin.

## Arabic Quran font: KFGQPC Uthmanic Hafs (QPC Hafs)

- Source: King Fahd Glorious Quran Printing Complex (KFGQPC), downloaded 2026-11-03 from the Complex's own font site: https://fonts.qurancomplex.gov.sa/hafs-reading -> https://fonts.qurancomplex.gov.sa/fonts/KFGQPC-Hafs-V30.zip (the same family is also redistributed by QUL by Tarteel as "QPC Hafs font", v2.2).
- Terms followed: free non-commercial use; the font file is used unmodified and its licence text (the EULA embedded in the font, name ID 13) is copied beside it (`apps/kiosk-display/src/assets/fonts/qpc-hafs/LICENCE.txt`). Written permission from KFGQPC is needed for any commercial use. The kiosk loads it from the box only, never from the internet.
- File: `apps/kiosk-display/src/assets/fonts/qpc-hafs/KFGQPC-Hafs-V30.ttf` ("KFGQPC HAFS Uthmanic Script Regular", version 3.0; original name `KFGQPC Hafs V30.ttf`), 301356 bytes, sha256 `c9dd7e71a454565b13d89e5e6f2663a918acb0a20a23eea31eccb32a3aeec47a`. Fallback font: Amiri Quran (below).

## Recitation audio: EveryAyah

- Source: EveryAyah (https://everyayah.com). The site has no site-wide licence; the recitation rights stay with the reciters.
- Credit shown on the kiosk and in the admin page: the reciter name (for example "Husary") and "EveryAyah" with the link https://everyayah.com.
- Only the surah(s) the surau chooses are cached on the box (`data/islamic/audio/<reciter>/<surah>/`), capped by the `tilawah.cacheMaxMb` setting. The kiosk never contacts EveryAyah.

## Fonts from Plan 1

- Plus Jakarta Sans: SIL Open Font License 1.1.
- Amiri Quran: SIL Open Font License 1.1.
- Amiri (@fontsource/amiri 5.3.0, Latin 400 and 700 for the Old School headings; Arabic 400 and 700 for Arabic text in Arabic Art and for the Arabic controls): SIL Open Font License 1.1.
- MX Harakat Quran and MX Harakat Naskh (themes plan D): marks-only modified versions of Amiri Quran and Amiri (every glyph but the combining marks emptied, new family names, built by `scripts/build-marks-fonts.py`), SIL Open Font License 1.1, used to draw the harakat in their own colour. Files and licence text: `apps/kiosk-display/src/assets/fonts/marks/`. The KFGQPC Hafs font is never modified.

## Box server image libraries (Plan 4)

- jpeg-js 0.4.4 (https://github.com/jpeg-js/jpeg-js): BSD 3-Clause License. Used to decode and re-encode uploaded JPEG images (logo, posters, and the pictures inside an uploaded theme file) on the box.
- pngjs 7.0.0 (https://github.com/pngjs/pngjs): MIT License. Used to decode and re-encode uploaded PNG images (and the pictures inside an uploaded theme file) on the box.

## Theme file checking (themes plan C)

- css-tree 3.2.1 (https://github.com/csstree/csstree): MIT License. Used on the box to parse uploaded theme files (.maxtheme) before they are accepted.
- mdn-data 2.27.1 (https://github.com/mdn/data): CC0-1.0, a dependency of css-tree.
- source-map-js 1.2.2 (https://github.com/7rulnik/source-map-js): BSD-3-Clause License, a dependency of css-tree.

## Kiosk QR drawing (Plan 14)

- qrcode-generator 1.4.4 (https://github.com/kazuhikoarase/qrcode-generator): MIT License, Kazuhiko Arase. Used in the kiosk page only, to draw the setup, recovery and network-check QR codes on the box screen. It has no dependencies and runs offline from the kiosk bundle.

## Prayer time calculation (Plan 13)

- adhan 4.4.6 (https://github.com/batoulapps/adhan-js): MIT License. Calculates prayer times from the surau coordinates on the box (`apps/box-server/src/prayer/calc.ts`); fully offline, never loaded by the kiosk.
- IANA time zone database (https://www.iana.org/time-zones): public domain. The country to time zone table (`packages/core/src/prayer/countries.ts`) is generated from its `zone.tab` and `iso3166.tab`.
- e-Solat JAKIM zone list: the zone codes and district names (`packages/core/src/prayer/jakimZones.ts`) are copied from the public zone page https://www.e-solat.gov.my/index.php?siteId=24&pageId=24 on 2026-11-09.

## Windows setup zip: tools redistributed with the box (Plan 9)

The Windows setup zip `MAX-Kiosk-Server-Setup-<version>-windows.zip` carries three third-party programs, each pinned by version, URL and sha256 in `scripts/release-pins.json` and checked at build time. Their licence texts ship in the zip.

- Node.js (version in `release-pins.json`, today 24.24.0; https://nodejs.org): MIT License, plus the licences of the components bundled in Node, which are in the `LICENSE` file shipped beside `node.exe`. Only `node.exe` and `LICENSE` are taken from the official Windows zip. Installed at `runtime\node\`.
- MediaMTX (today v1.22.1; https://github.com/bluenviron/mediamtx): MIT License. Used for the live broadcast relay. Installed at `tools\live\mediamtx\`.
- ffmpeg (today FFmpeg n9.0.2-39-g7adfbe40dc, the BtbN FFmpeg-Builds "win64-gpl" build of 2026-10-31, release tag autobuild-2026-10-31-12-59; https://github.com/BtbN/FFmpeg-Builds): this build is licensed GPL-3.0-or-later because it includes libx264, which the live re-encode relay uses. Distributing it in the setup zip is distribution of a GPL binary. The zip therefore carries the GPL text, and the exact source of the pinned build is available from the pinned release page https://github.com/BtbN/FFmpeg-Builds/releases/tag/autobuild-2026-10-31-12-59 (build recipes) and from the FFmpeg source repository https://git.ffmpeg.org/ffmpeg.git (commit g7adfbe40dc on the n9.0 branch, see https://ffmpeg.org/download.html) (libx264 source: https://code.videolan.org/videolan/x264). MAXCOM code does not link ffmpeg; the box starts it as a separate program. Installed at `tools\live\ffmpeg\`. Open for the operator (plan, section "Open for the operator" item 2): this ships under option A; the exact source location of the pinned build is confirmed when the pin hash is committed.

## Android app, external camera (live external source)

- rtsp-client-android 6.1.3 (https://github.com/alexeyvasilyev/rtsp-client-android): Apache License 2.0. Used by the MAX Admin Client on Android to pull an IP camera's RTSP stream. It brings androidx.media3 (Apache-2.0) and jcodec 0.2.5 (FreeBSD / BSD 2-clause licence). Full entry, version reasoning and API notes: `apps/surau-app/android/THIRD-PARTY.md`.

## Automatic framing of the preacher (Windows Box)

The Windows Box can crop the camera picture to the preacher. A person detector runs on the Box itself, fully offline; no picture leaves the Box and none is kept. Two third-party parts are shipped for it, both unchanged and pinned (the model by its SHA-256 in `apps/box-server/src/live/framing/modelCheck.ts`).

- ONNX Runtime 1.31.1, the `onnxruntime-node` package (https://github.com/microsoft/onnxruntime): MIT License, Copyright (c) Microsoft Corporation. Only its native binding and runtime library for Windows x64 (CPU) are shipped, in `node_modules/onnxruntime-node/bin/napi-v6/win32/x64/`. The licence text follows.
- Microsoft Visual C++ 2015-2022 runtime 14.44.35211.0 (`msvcp140.dll`, `msvcp140_1.dll`, `msvcp140_atomic_wait.dll`, `vcruntime140.dll`, `vcruntime140_1.dll`), redistributable files of Microsoft Visual Studio, Copyright (c) Microsoft Corporation, shipped unchanged beside the ONNX Runtime binding in `node_modules/onnxruntime-node/bin/napi-v6/win32/x64/`, used under the Microsoft Visual Studio redistribution terms.
- YOLOX-Nano model `yolox_nano.onnx` (https://github.com/Megvii-BaseDetection/YOLOX, release 0.1.1rc0, 3,659,407 bytes, SHA-256 c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d): Apache License 2.0, Copyright (c) Megvii Inc. The file is used as published, with no change. It is shipped at `apps/box-server/models/yolox_nano.onnx` and finds people only (class 0 of the 80 classes of the COCO set). The model file carries no licence text of its own: the full Apache License 2.0 text follows below and ships beside the model as `apps/box-server/models/LICENSE-yolox_nano.txt`.

MIT License (ONNX Runtime)

Copyright (c) Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

Apache License (YOLOX-Nano model)

Copyright (c) Megvii Inc. The model file `yolox_nano.onnx` is licensed under the Apache License, Version 2.0, January 2004 (http://www.apache.org/licenses/). The complete licence text follows; it also ships beside the model as `apps/box-server/models/LICENSE-yolox_nano.txt`.

TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS
