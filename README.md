# MAXCOM

**MAXCOM** is free software for surau, masjid and musalla. A small box at the surau serves a prayer-times
display (the kiosk) and a phone/tablet admin app. It works offline first, needs no licence keys, and every
feature can be switched on or off.

*MAXCOM ialah perisian percuma untuk surau, masjid dan musalla: paparan waktu solat, kuliah, pengumuman dan
kandungan Islam, dengan aplikasi pentadbir untuk telefon dan iPad. Berfungsi tanpa internet.*

## MAXCOM R2 (2026.12.2)

MAXCOM R2 is the current release, now at version 2026.12.2: a free, open source system for surau and masjid, used
under its licence (CC BY-NC-SA 4.0, see "Licence" below). Downloads: [mymaxcom.my](https://mymaxcom.my) or the
[Releases](https://github.com/mymaxcom/maxcom/releases) of this repository.

### Kemas kini 2026.12.2 / Update 2026.12.2

- **Two pictures side by side.** Slides and the speaker can now be shown side by side on the TV, so the slides are no longer covered.
- **Swap the pictures at any time.** You can swap the main picture and the small picture at any point during the broadcast.
- **Information during the live.** When you want only the picture on the TV, one switch now hides all the text around it.
- **The musalla microphone on YouTube.** YouTube viewers can now hear the microphone connected to the MAXCOM computer, even when an Android phone is the camera.
- **Why an option cannot be used.** On an Android phone, the camera and microphone options stay on the screen. If you cannot use one, the reason is written there.
- **Two pictures on YouTube.** People watching at home can see both pictures too, arranged the same way as on the musalla TV.
- **Your website in the WhatsApp message.** The WhatsApp message about a broadcast can now include your website address as well as the YouTube link.
- **Your timetable and broadcasts on your own website.** With WEB API, your website can show the prayer times, lecture timetable, live broadcasts and announcements of the musalla.
- **Choose what goes on the website.** Every poster, special programme and announcement now has a Show on the website option.
- **Broadcasts appear on the website by themselves.** When a Public broadcast starts, it appears on your website without anyone having to update the page.
- **Stop a video from your phone.** Anyone who manages the content can now stop a video that is playing on the TV, straight from their phone.
- **Videos and zikir no longer clash.** Videos in the rotation wait until the zikir has finished. A video you start with Play now plays right away.
- **Every TV shows the same thing.** If your musalla has more than one TV, they all now show the same broadcast and the same video.
- **A tidier list of background pictures.** The list of background pictures now shows only pictures that suit the shape of a TV screen.
- **Your own themes based on Creative.** Themes that you built from the Creative theme now work on the TV.
- **Safer and more stable.** This version also improves the security and stability of MAXCOM.

#### Dalam Bahasa Melayu

- **Dua gambar bersebelahan.** Slaid dan penceramah kini boleh dipaparkan bersebelahan di TV, jadi slaid tidak lagi terlindung.
- **Tukar tempat pada bila-bila masa.** Gambar utama dan gambar kecil boleh ditukar tempat pada bila-bila masa sepanjang siaran.
- **Maklumat semasa siaran.** Satu suis menyembunyikan semua tulisan di sekeliling gambar siaran apabila anda mahu gambar sahaja.
- **Bunyi mikrofon surau di YouTube.** Penonton YouTube kini boleh mendengar mikrofon yang disambungkan pada komputer MAXCOM, walaupun gambar diambil dengan telefon Android.
- **Sebab sesuatu pilihan tidak boleh digunakan.** Pada telefon Android, pilihan kamera dan mikrofon kekal di skrin. Jika tidak boleh digunakan, sebabnya ditulis di situ.
- **Dua gambar di YouTube.** Penonton di rumah juga boleh melihat kedua-dua gambar, dalam susunan yang sama seperti di TV surau.
- **Alamat laman web dalam mesej WhatsApp.** Makluman siaran di WhatsApp kini boleh menyertakan alamat laman web surau bersama pautan YouTube.
- **Jadual dan siaran surau di laman web anda.** Dengan WEB API, waktu solat, jadual kuliah, siaran langsung dan hebahan surau boleh dipaparkan di laman web surau.
- **Pilih hebahan untuk laman web.** Setiap poster, program khas dan pengumuman kini ada pilihan Papar di laman web.
- **Siaran langsung muncul sendiri di laman web.** Apabila siaran Awam bermula, ia muncul di laman web surau tanpa perlu dikemas kini oleh sesiapa.
- **Hentikan video dari telefon.** Video yang sedang dimainkan di TV kini boleh dihentikan dari telefon sesiapa yang menguruskan kandungan.
- **Video dan zikir tidak lagi bertindih.** Video dalam giliran menunggu sehingga zikir selesai. Video yang anda mulakan dengan Mainkan sekarang dimainkan terus.
- **Semua TV memaparkan perkara yang sama.** Jika surau ada lebih daripada satu TV, semuanya kini memaparkan siaran dan video yang sama.
- **Senarai gambar latar yang lebih kemas.** Senarai gambar latar kini hanya memaparkan gambar yang sesuai dengan bentuk skrin TV.
- **Tema sendiri berasaskan Creative.** Tema yang anda bina daripada tema Creative kini boleh digunakan di TV.
- **Lebih selamat dan lebih stabil.** Keselamatan dan kestabilan MAXCOM turut dipertingkatkan dalam versi ini.


Upgrading from 2026.12.1: update every MAXCOM Kiosk Box of a musalla together (main Box first), then the MAX Admin Client.

### Kemas kini 2026.12.1 / Update 2026.12.1

- **Two pictures in one live, laid together by the TV.** A small picture over the main picture, for example slides
  from a laptop with the speaker in the corner. Each TV plays the main picture and lays the small one on top itself,
  so the Box stays light. The corner is chosen before the live and remembered; during the live the pictures can be
  swapped, the small one hidden, shown or moved, and the TV follows at once. An Android phone's camera, or a phone or
  iPad in the web app, can be the small picture over a saved camera. YouTube gets the main picture only in this
  version. It needs a main Box on a suitable Windows computer; an Android Box shows one picture only.
- **Automatic framing of the preacher.** A Windows Box crops the camera picture so that the preacher fills most of
  it, by itself, with one switch on the live gear page. It runs on the Box with no internet. The switch is off at
  first, and it is offered only on a Box with at least 8 processor threads.
- **Live setup redesigned.** A Live broadcast group in Settings with a Sound sources page, one camera form that
  starts with a search of the musalla network, the Sound card as one choice, two buttons (Sound too early, Sound too
  late) instead of the clap test, a Box measurement of the sound delay, and one warning message on the live screen.
- **Saved video sources.** Up to eight sources: an IP camera or CCTV, a laptop for slides, a camera that sends a
  stream and a camera that gives an SRT address. The main picture is chosen before or during a live, and the TV and
  YouTube change together.
- **Camera control that fits the camera.** MAXCOM asks an IP camera what it can control and shows only those
  controls: saved positions, back to home, and standby and wake where the camera supports them.
- **A clearer Live broadcast screen**, with its settings behind the gear.
- **The TV screen.** A live that is starting or has ended is shown clearly. The live fills the screen on all eight themes, long musalla names are no longer cut off, and the
  TV keeps its pictures, the donation QR code and the azan sound when the Box cannot be reached for a moment.
- **Finance without restrictions.** Archive a fund that still has a balance, add entries to a closed month (marked as
  added after closing), close and reopen months in any order; the totals on the screen match the reports.
- **Quran and hadith in the language of the TV, with no internet.**
- **Box capability**, measured by the Box itself and shown in the app.
- **Changes from away are signed** by the phone that made them; a refused camera address change leaves the camera
  as it was, a new camera address asks for the password again, and camera passwords are not part of the backup.
- **Windows installer:** a silent installation no longer ties the MAXCOM screen to the installing account (a PC
  already affected runs the installer once with `/KIOSKUSER=PC\name`); a still-valid Box certificate is kept; the
  installer carries the parts that automatic framing needs (with their licences in the third-party notices).
- **Security and reliability improvements**, including the bundled Node.js 24.24.0 and MediaMTX 1.22.1.

*Kemas kini 2026.12.1: dua gambar dalam satu siaran (TV meletakkan gambar kecil di atas gambar utama, perlu MAXCOM utama pada
Windows); penceramah boleh dibesarkan secara automatik oleh Box Windows yang kuat (dimatikan pada mulanya); persediaan siaran langsung disusun semula; sumber
video yang disimpan (sehingga lapan) dan pilihan gambar utama sebelum atau semasa siaran; kawalan kamera mengikut apa yang kamera boleh buat; skrin Siaran langsung yang lebih jelas; siaran memenuhi
skrin TV pada kesemua lapan tema; kewangan tanpa sekatan; Al-Quran dan hadis dalam bahasa TV tanpa internet;
keupayaan Box; perubahan dari luar surau ditandatangani telefon; pembetulan pemasang Windows; penambahbaikan
keselamatan dan kebolehpercayaan.*

Upgrading from 2026.11.16: update every MAXCOM Kiosk Box of a musalla together (main Box first), then the MAX Admin
Client. The app and the Box must both be on 2026.12.1 to change video sources or the camera from away. Two pictures
and automatic framing work only when the main Box is a suitable Windows computer.

### Kemas kini 2026.11.16 / Update 2026.11.16

- **Import the lecture timetable.** Choose a picture or PDF of the monthly timetable; MAXCOM reads the dates,
  lecturers and topics and you check every row before anything is saved. An import can be undone later.
- **Two new TV themes: Bar and Flipboard**, with a permanent side column for the clock, dates, countdown and prayer
  times.
- **Dhuha time and alarm sounds** for syuruk, isyraq and dhuha.
- **Live notice on phones away from the surau**, with Share the link.
- **Main box icon on a follower TV**, with a red X when the main box cannot be reached.
- **International prayer names in English** (Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha, Jumu'ah).
- **Video guide** in [References/Video-Guide](References/Video-Guide/README.md): timetable import, prayer times
  (Malaysia and international), videos, card order, finance.
- **Security and reliability improvements.**

*Kemas kini 2026.11.16: import jadual kuliah daripada gambar atau PDF (setiap baris disemak sebelum disimpan, boleh
dibatalkan kemudian); dua tema TV baharu, Bar dan Flipboard; waktu Dhuha dan bunyi penggera syuruk, isyraq dan
dhuha; notis siaran langsung pada telefon yang jauh dari surau; ikon box utama pada TV pengikut dengan tanda X merah
apabila box utama tidak dapat dihubungi; panduan video baharu; penambahbaikan keselamatan dan kebolehpercayaan.*

Upgrading from 2026.11.15: update every MAXCOM Kiosk Box of a surau together (main box first), then the MAX Admin
Client. Import timetable needs the surau linked to the MAXCOM cloud.

### Kemas kini 2026.11.15 / Update 2026.11.15

- **Several MAXCOM Kiosk Boxes in one surau.** Link a box by QR code, as the main box or a follower box, with a
  backup before linking and an unlink that keeps a backup. Admin phones stay after an unlink and the recovery code
  stays valid.
- **External camera control from the app.**
- **One sound at a time for a live broadcast.** Choose the phone microphone, a wired, USB or Bluetooth microphone,
  the camera sound or the MAXCOM microphone on the box; turning one on turns the others off.
- **A sturdier live broadcast.** The box takes the camera video itself and the live runs until Stop is tapped, even
  when the phone is locked or the camera drops for a moment; phones show a control card instead of the video.
- **The MAXCOM microphone on its own sound path**, so the sound stays smooth when the camera or the network stutters;
  a notice appears when the microphone gives no sound.
- **Automatic broadcast quality.** The system sets the YouTube quality and adjusts it by itself when the upload is
  slow; the bitrate and sound delay settings are gone.
- **Broadcast destinations.** Screen, YouTube and Record; YouTube can be turned on during a live, and each box can
  show or hide the live on its own TV.
- **TV display options.** Zikir after the prayer (start, clock, time left, look) and time display options.
- **iPad recordings.** A one-time download link, on the surau network only.
- **Security and reliability improvements.**

*Kemas kini 2026.11.15: beberapa MAXCOM Kiosk Box dalam satu surau (sambung dengan kod QR, Box utama dan Box pengikut,
sandaran sebelum menyambung dan putuskan dengan sandaran; telefon Pentadbir kekal dan kod pemulihan masih sah);
kawalan kamera luaran dari aplikasi; satu bunyi pada satu masa untuk siaran langsung (mikrofon telefon, bicu, USB
atau Bluetooth, bunyi kamera atau Mikrofon MAXCOM pada Box); siaran langsung lebih mantap (Box mengambil video kamera
sendiri dan siaran berjalan sehingga Berhenti ditekan; Mikrofon MAXCOM mempunyai laluan bunyi sendiri; kualiti
siaran YouTube ditetapkan dan dilaraskan secara automatik; destinasi Skrin, YouTube dan Rakam); pilihan
zikir dan paparan jam atau masa pada TV; pautan muat turun rakaman sekali sahaja untuk iPad; penambahbaikan
keselamatan dan kebolehpercayaan.*

Upgrading from 2026.11.14: update every MAXCOM Kiosk Box of a surau together, then the MAX Admin Client. No new
YouTube sign-in is needed. On an iPad, reload the web app after the box is updated.

### Kemas kini 2026.11.14 / Update 2026.11.14

- **Videos, right away or after the prayer.** Play a registered video on the TV straight away from the admin app (on
  the surau Wi-Fi), or once a day after a prayer's zikir; a video that fails is dropped from the TV at once.
- **A clearer, louder live broadcast.** The app levels the speaker's voice; the box lifts quiet sound from an iPad, the
  box microphone or the camera and limits the mix so it does not distort.
- **The right microphone.** 3.5 mm jack and USB microphones are picked up correctly; the broadcast follows a microphone
  that is plugged in or unplugged; the Windows box Mic-in gets microphone access at setup and clear messages.
- **External camera from the phone** now sends its picture in a live broadcast.
- **One recording after the broadcast**, joined from its pieces, with one keep or delete question after YouTube has
  confirmed the broadcast.
- **WhatsApp message and picture**: speaker and title in bold, the surau named; a frame from the live or today's kuliah
  card as the picture.
- **Phone number optional**; deleting a person erases their number.
- **Box names** set automatically from the surau name, following a rename, editable in the app.
- **Kiosk for 32-bit and 64-bit Android TV boxes.**
- **Security and reliability improvements.**

*Kemas kini 2026.11.14: video boleh dimainkan serta-merta atau sekali sehari selepas zikir solat; suara siaran langsung
lebih jelas dan kuat; mikrofon bicu 3.5 mm dan USB dikesan dengan betul, dan Mic-in kotak Windows diberi akses semasa
pemasangan; kamera luaran dari telefon kini menghantar gambar; rakaman dicantum menjadi satu video selepas siaran;
mesej WhatsApp lebih kemas dengan nama surau; nombor telefon adalah pilihan dan dipadam bersama orangnya; nama kotak
ditetapkan secara automatik; kiosk untuk kotak TV Android 32-bit dan 64-bit.*

Upgrading from 2026.11.13: update the MAX Kiosk Server first (every box of a surau together), then the MAX Admin
Client. No new YouTube sign-in is needed. On an iPad, reload the web app after the box is updated.

### Kemas kini 2026.11.13 / Update 2026.11.13

**Build 3 (20 November 2026).** Fixes found on a surau's own devices: YouTube videos play on Android TV boxes; a
video that cannot play no longer holds a slide; a new Video volume setting; on TV boxes that block background apps the
box still starts by itself after a power cut; the TV preview in the app works after the box changes its network
address; no browser translate prompt on the Windows TV screen. If you installed 2026.11.13 before the evening of 20
November, install it again: it updates in place and keeps all data.

*Binaan 3 (20 November 2026): pembetulan yang ditemui pada peranti surau sendiri: video YouTube dimainkan pada kotak
TV Android; video yang tidak dapat dimainkan tidak lagi menahan slaid; tetapan baharu Kelantangan video; pada kotak TV
yang menyekat aplikasi latar belakang, kotak tetap hidup sendiri selepas bekalan elektrik terputus; pratonton TV dalam
aplikasi berfungsi selepas alamat rangkaian kotak berubah; tiada lagi gesaan terjemahan pelayar pada skrin TV Windows.
Jika anda memasang 2026.11.13 sebelum petang 20 November, pasang semula: ia dikemas kini di tempat yang sama dan semua
data kekal.*

- **Videos on the TV screen.** A new Video content kind (upload from the phone, a YouTube link, or a clip of a surau
  recording), played full screen on the TV, YouTube videos included, on the Android and the Windows box.
- **YouTube: sign in once.** The sign-in is kept on the MAXCOM at the surau. "Cannot be checked right now" is shown
  instead of signing out, the sign-in is checked daily, and a clear card appears only when Google really ends it.
  Sign-in and sign-out on the surau Wi-Fi only.
- **Broadcast destinations always in view.** Surau screen, YouTube and Recording above the Start button, with a clear
  Yes or No. One surau-wide YouTube choice shared by every live admin; the app asks before a start to the surau screen
  only.
- **Share the live link.** A banner for every live admin, whichever device started the live; one main button
  (Share to WhatsApp, Share, or Send from a phone with a QR code); a picture from the live with the message; the text
  edited once and shared by all; Send to myself.
- **New microphones picked up automatically** (USB or Lightning on iPad, USB-C on Android); unplugging falls back to
  the device microphone.
- **Camera (CCTV) changes made away from the surau reach the box.**
- **The TV screen in Arabic.** A third TV screen language, Arabic, right to left, on all six themes; any theme with
  any language (choosing Arabic Art offers to switch the TV to Arabic once).
- **Security and reliability improvements.**

Upgrading from 2026.11.12: update the MAX Kiosk Server first (every box of a surau together), then the MAX Admin
Client. No new YouTube sign-in is needed. On an iPad, reload the web app after the box is updated.

### What MAXCOM R2 brought (2026.11.12)

- **Major security audit.** A thorough security and reliability audit, with many improvements that protect
  surau data, user accounts and live broadcasts.
- **MAX Admin Client in three languages.** Bahasa Melayu, English and Arabic (right to left), chosen per phone.
  The TV screen language follows the surau location (BM in Malaysia, English elsewhere) and can be changed in
  Konfigurasi.
- **Many video and audio sources for live broadcasts.** An external IP camera (picture with its own sound),
  extra sound sources mixed in with their own volume (phone or iPad microphone, Mic-in on the Windows box),
  automatic alignment, a clap test for cameras without sound, and camera search on the network.
- **UI/UX and themes.** A new dashboard with cloud and box status icons, Tetapan renamed Konfigurasi with
  search and folding groups, full-screen posters, full-screen Tugasan, Waktu Dunia, Takwim, Pengumuman and
  Hadis with larger text, six built-in themes including Arabic Art. Users and devices get a unique ID, rename,
  delete and restore, and a three-step add-user flow with WhatsApp sharing. A live notice can be shared on
  WhatsApp with the YouTube link.
- **Kewangan module revamp.** A new Tabung screen on the TV (any number of funds, pages, an "All funds"
  summary, a "New" highlight, an option to feature the first fund) and more reliable records (cash payments
  always save, closed months are protected, late entries are flagged, months and amounts in every language).

## Products

| Product | Folder | What it is |
|---|---|---|
| **MAX Kiosk Server** (Windows and Android) | `apps/box-server`, `apps/kiosk-display`, `apps/box-android` | The box: a Node.js server (TypeScript, runs from source on Node 24) with the kiosk display page (Preact, built with Vite). On Android the same server is packaged as an app. |
| **MAX Admin Client** (Android, web/iPad) | `apps/surau-app` | The admin app (Flutter): prayer data, content, users, devices, live broadcast, finance. |
| Shared code | `packages/core`, `packages/device-client` | Content schema, prayer-time logic, and the client a display uses to pair with the box. |

Versions of each product are in `versions.json`; helper scripts are in `scripts/`.

## Requirements

- Node 24 or newer, and `npm ci` at the repository root (npm workspaces).
- Flutter 3.47.9 for the admin app (pinned in `apps/surau-app/.flutter-version`).
- Windows PowerShell 5.1 for the Windows setup, certificate and build scripts in `scripts/`.
- JDK and the Android SDK only for the Android box (`apps/box-android`).

## Build and run

### MAX Kiosk Server (Windows or any machine with Node)

```
npm ci
npm run build -w apps/kiosk-display      # builds the kiosk page the box serves at /
powershell -File scripts\box-ca.ps1      # makes the surau root certificate and the box certificate
node apps/box-server/src/cli/bootstrap.ts # creates the first admin (prints a one-time enrolment text)
node apps/box-server/src/main.ts         # starts the box (data in ./data)
```

The box answers on `http://127.0.0.1:8787/` (its own kiosk) and, once a certificate exists, on
`https://<box-ip>:8443/` for the local network. Settings come from environment variables such as
`SURAU_DB`, `SURAU_DATA_DIR`, `SURAU_PORT` and `SURAU_HTTPS_PORT`; see the comments at the top of
`apps/box-server/src/main.ts`.

Windows installer and release archive: `scripts/build-release.ps1` and `scripts/setup/build-setup.ps1`.
Android box: `scripts/android/build-box-apk.ps1` (uses `apps/box-android`; you need your own signing key,
see `apps/box-android/key.properties.example`).

### MAX Admin Client

```
cd apps/surau-app
flutter pub get
flutter run -d chrome                    # try it in a browser
```

Release builds are made by `scripts/build-app.ps1`: `-Web` builds the web/iPad version that the box serves
at `/app/`; `-Apk` builds the Android APK (copy `apps/surau-app/android/key.properties.example` to
`key.properties` and use your own upload key).

### Tests

```
npm run test:fixtures                    # Windows: makes the TLS test certificates (not stored in the repo)
npm test                                 # box server, core, device client, kiosk display
cd apps/box-server && npx tsc --noEmit -p .
cd apps/surau-app && flutter analyze && flutter test
```

## Licence

MAXCOM is licensed under **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International**
(CC BY-NC-SA 4.0). In short: use it, change it and share it freely for non-commercial purposes; keep the
MAXCOM name and logo and the credit; share changes under the same licence. Read [NOTICE.md](NOTICE.md) first
(it explains what that means for MAXCOM, in English and Bahasa Malaysia), then the full text in
[LICENSE](LICENSE). Third-party components keep their own licences, see
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Contributing and security

Contributions are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, see
[SECURITY.md](SECURITY.md) (please do not open a public issue for it).

Website: https://mymaxcom.my
