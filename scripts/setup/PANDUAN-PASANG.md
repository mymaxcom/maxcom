# Pasang MAX Kiosk Server pada PC Windows

Panduan ini untuk sukarelawan surau. MAX Kiosk Server ialah perisian kotak MAXCOM yang sama pada Windows dan Android; di Windows nama folder dan menu Start kekal MAXCOM. Masa yang diperlukan: kira-kira 20 minit. Tangkapan skrin akan ditambah selepas ujian di PC sebenar.

## 1. Apa yang anda perlukan

- PC Windows 10 atau 11 (64-bit), RAM 4 GB, ruang kosong 32 GB.
- TV atau monitor untuk skrin surau.
- Rangkaian Wi-Fi atau kabel surau.
- Akaun pentadbir Windows (anda akan diminta menekan Yes sekali).

## 2. Muat turun

Fail `.exe` ialah cara yang disyorkan. Fail `.zip` untuk keadaan apabila `.exe` disekat (lihat hujung bahagian 3).

1. Muat turun fail `MAX-Kiosk-Server-Setup-<versi>-windows.exe` dari laman MAXCOM (mymaxcom.my). Fail `.sha256` dengan nama yang sama ada di sebelahnya.
   Untuk keluaran ini (versi `2026.11.16`, build 5), `<versi>` ialah `2026.11.16-b5`.
2. Semak fail itu tidak rosak atau diubah. Buka PowerShell di folder Downloads dan jalankan:

   ```
   Get-FileHash .\MAX-Kiosk-Server-Setup-<versi>-windows.exe -Algorithm SHA256
   ```

   Bandingkan kod `Hash` yang keluar dengan kod dalam fail `.sha256` atau yang disiarkan di laman itu. Kedua-duanya mesti sama. Jika berbeza, jangan jalankan fail itu dan muat turun semula.

## 3. Pasang

Fail `.exe` ialah cara yang disyorkan. Pemasang ini dalam English, Bahasa Melayu atau Arabic; anda memilih bahasa pada awal. Tiada tetingkap konsol dan tiada apa perlu ditaip.

1. Klik dua kali fail `.exe`.
2. Windows bertanya `Do you want to allow this app to make changes to your device?` (UAC). Tekan `Yes`. Pemasang ini perlu hak pentadbir.
3. Pemasang ini belum ditandatangani, jadi Windows SmartScreen mungkin memaparkan `Windows protected your PC`. Tekan `Maklumat lanjut` (`More info`), kemudian tekan `Jalankan juga` (`Run anyway`). Langkah ini hanya perlu kerana pemasang belum ditandatangani; teruskan hanya jika kod SHA-256 pada bahagian 2 sepadan.
4. Pada halaman `Pilih bahasa`, pilih `English`, `Bahasa Melayu` atau `Arabic` (bahasa paparan Windows dipilih dahulu), kemudian tekan `OK`. Semua halaman pemasang, nama item dalam menu Start, serta alat semak dan buang MAXCOM akan menggunakan bahasa itu.
5. Halaman pertama ialah `Pasang MAX Kiosk Server pada komputer ini`. Ia menyatakan masa kira-kira 3 hingga 5 minit, tidak perlukan internet dan tiada apa perlu ditaip, dan menunjukkan versi `2026.11.16 (build 5)`. Tekan `Seterusnya`.
6. Pilih jawapan kepada satu soalan, `Bagaimana komputer ini digunakan?`, kemudian tekan `Pasang`:
   - `Khas untuk MAXCOM` (disyorkan): skrin MAXCOM bermula sendiri setiap kali komputer dihidupkan dan komputer tidak akan tidur. Pilih ini untuk PC yang hanya untuk TV surau.
   - `Komputer dikongsi`: komputer turut digunakan untuk kerja lain. Skrin MAXCOM dibuka dari menu Start bila perlu.
7. Tunggu. Kemajuan dipaparkan dalam tetingkap pemasang yang sama (`Memasang MAX Kiosk Server`), kira-kira 3 hingga 5 minit. Jangan tutup komputer. Peringkatnya: menyalin fail, menyediakan sambungan selamat, membuka laluan rangkaian untuk telefon, menetapkan mula automatik, dan memulakan serta menyemak MAXCOM. `Tunjuk butiran` memaparkan baris teknikal (dalam Bahasa Melayu).
8. Pemasangan siap apabila halaman `MAX Kiosk Server sudah sedia` dipaparkan. Ia menyatakan MAXCOM sedang berjalan, bermula sendiri setiap kali komputer dihidupkan dan tidak perlu mulakan semula komputer. Halaman itu juga menyenaraikan empat langkah untuk telefon (lihat bahagian 4). Kotak `Buka skrin MAXCOM sekarang` sudah ditanda; tekan `Selesai` untuk membuka skrin dan menutup pemasang.
9. Jika halaman akhir berjudul `Sudah dipasang. Satu perkara perlu perhatian.`, MAXCOM sedang berjalan tetapi Windows tidak membenarkan MAXCOM menggunakan mikrofon, jadi mikrofon akan senyap semasa siaran langsung. Tekan `Buka tetapan mikrofon`, hidupkan akses mikrofon untuk komputer ini, kemudian buka `Semak MAXCOM` dari menu Start untuk menyemak semula.
10. Jika halaman akhir berjudul `Pemasangan tidak selesai`, halaman itu menyatakan peringkat tempat ia berhenti dan sebabnya. Tekan `Tunjuk log` untuk melihat log dalam tetingkap pemasang. Data surau tidak dibuang. Betulkan masalah itu jika boleh, kemudian jalankan fail `.exe` sekali lagi; ia menyambung dari tempat ia berhenti. Jika masih tidak berjaya, hantar log kepada orang yang membantu anda, atau lihat mymaxcom.my.

Pemasang menyalin fail sementaranya ke satu folder khas di bawah `C:\ProgramData` yang hanya boleh dibuka oleh pentadbir, dan membuangnya selepas selesai.

### Mengemas kini versi lama

Jika MAX Kiosk Server sudah ada pada komputer ini, halaman pertama berjudul `Kemas kini MAX Kiosk Server`. Data surau, tetapan dan telefon yang dipautkan kekal seperti biasa. Skrin dan siaran langsung (jika ada) berhenti kira-kira 5 minit, jadi jangan kemas kini semasa siaran langsung. Pilihan cara komputer digunakan dikekalkan dan soalannya tidak ditanya, kecuali anda menanda `Ubah cara komputer ini digunakan`. Tekan `Kemas kini`. Pada akhir, halaman `MAX Kiosk Server sudah dikemas kini` dipaparkan.

### Cara lain: fail zip

Gunakan fail zip jika `.exe` disekat atau tidak boleh digunakan pada PC anda. Muat turun `MAX-Kiosk-Server-Setup-<versi>-windows.zip` dan semak kod SHA-256 dengan cara yang sama. Klik kanan fail zip, pilih `Properties`, tanda `Unblock`, tekan `OK`. Klik kanan sekali lagi, pilih `Extract All`. Buka folder yang terhasil, klik kanan `Pasang MAXCOM`, pilih `Run as administrator` dan tekan `Yes`.

Cara ini berjalan dalam tetingkap konsol dan dalam Bahasa Melayu. Ia bertanya:

- Bahasa untuk item menu Start dan alat semak serta buang: taip `1` (Bahasa Melayu), `2` (English) atau `3` (Arabic).
- `Jenis skrin`: `khas` (PC khas untuk TV, skrin bermula sendiri), `kongsi` (PC dikongsi, skrin dibuka dari menu Start sahaja) atau `tiada` (tiada skrin).
- Alamat PC ini pada rangkaian surau: hanya jika ada lebih satu alamat, pilih nombornya. Pilih alamat rangkaian surau (nombor yang sama dengan telefon dan iPad di surau).

Nama surau tidak ditanya. Setiap langkah mencetak satu baris yang bermula dengan `OK`. Jika ada baris `GAGAL:`, baca sebabnya, betulkan, kemudian jalankan `Pasang MAXCOM` sekali lagi; data surau tidak dibuang. Jangan tutup tetingkap konsol sehingga selesai. Pemasangan siap apabila anda nampak `Pemasangan MAX Kiosk Server selesai.` diikuti `Alamat kotak:` dan lokasi fail sijil akar.

Memasang semula dengan jawapan yang sama selamat: langkah yang sudah siap dicetak sebagai `OK ... sudah siap`.

## 4. Daftar telefon pertama

Halaman akhir pemasang menyenaraikan langkahnya:

1. Di telefon anda, pasang MAX Admin Client dari Google Play.
2. Pastikan telefon di Wi-Fi yang sama dengan komputer ini (bukan Wi-Fi tetamu).
3. Buka aplikasi, pilih `Imbas kod QR` dan imbas kod pada skrin MAXCOM.
4. Ikut langkah dalam aplikasi. Anda akan menjadi Pentadbir pertama.

Pada telefon atau iPad yang belum percaya kotak, pasang fail sijil akar yang dinyatakan pada baris `Fail sijil akar` dahulu (baris itu dicetak pada akhir pemasangan; dalam pemasang `.exe`, lihat `Tunjuk butiran`).

## 5. Tetapan yang perlu dibuat sekali

Setiap tetapan ini ialah pilihan surau. Semuanya dibuat pada PC atau router, bukan oleh MAXCOM.

1. Alamat IP tetap: pada router surau, tetapkan alamat yang sama sentiasa untuk PC ini (DHCP reservation). Jika alamat bertukar, telefon tidak dapat sambung dan sijil kotak perlu dibuat semula.
2. BIOS: tetapkan PC hidup semula selepas bekalan elektrik pulih (pilihan seperti `AC Power Recovery` atau `Restore on AC Power Loss`).
3. Log masuk automatik untuk PC khas: gunakan akaun Windows biasa tanpa hak pentadbir, khas untuk skrin. Buka `netplwiz` atau gunakan alat Autologon Microsoft. Sesiapa yang menghidupkan PC akan masuk ke akaun itu, jadi akaun itu tidak boleh ada hak pentadbir. Kotak MAXCOM sendiri bermula sebelum sesiapa log masuk, tetapi skrin hanya dipaparkan selepas Windows log masuk. Pemasang tidak menetapkan log masuk automatik; halaman akhirnya mengingatkan anda melakukannya untuk komputer yang khas untuk MAXCOM.
4. Waktu aktif Windows Update: tetapkan di luar waktu solat supaya PC tidak dimulakan semula ketika azan.

## 6. Semak MAXCOM

Buka menu Start, folder MAXCOM, pilih `Semak MAXCOM` (nama item menu Start mengikut bahasa yang anda pilih semasa memasang; contohnya `MAXCOM health check` dalam English). Alat ini bercakap dalam bahasa itu juga; untuk Arabic, hasilnya dipaparkan dalam tetingkap. Ia hanya membaca, tidak mengubah apa-apa. Gunakan selepas pasang, selepas PC dimulakan semula atau bila ada masalah.

- Baris `OK` bermakna semakan itu lulus.
- Baris `GAGAL:` bermakna ada yang tidak kena; teks selepasnya menyatakan apa.
- Baris `LANGKAU` bermakna semakan itu tidak dijalankan (contohnya komputer dikongsi, bukan khas untuk MAXCOM).
- Baris akhir `Semak MAXCOM: semua semakan yang dijalankan lulus.` bermakna semuanya baik. Perkataan `OK`, `GAGAL` dan `LANGKAU` serta nama semakan sama dalam semua bahasa.

## 7. Jika ada masalah

- Skrin kosong: jalankan `Semak MAXCOM`. Dari menu Start, buka `Skrin MAXCOM`. Jika komputer khas untuk MAXCOM, log keluar dan masuk semula.
- Telefon tidak dapat sambung: kemungkinan alamat PC bertukar. Jalankan `Semak MAXCOM` dan lihat baris `health_https`; tetapkan alamat IP tetap (bahagian 5, nombor 1), kemudian jalankan pemasang sekali lagi. Fail `.exe` memilih alamat sendiri; pemasangan fail zip bertanya hanya jika ada lebih satu alamat.
- Siaran langsung tidak sampai ke TV: lihat baris `fw_webrtc`, `fw_srt` dan `tools` dalam `Semak MAXCOM`.
- Jika masih gagal, hubungi admin@mymaxcom.my dan sertakan baris `GAGAL:` yang anda nampak.

## 8. Pindah dari kotak lama yang dijalankan dengan tangan

Hanya untuk surau yang sudah ada kotak MAXCOM dijalankan dari folder pembangun. Jalankan `Pasang MAXCOM` dengan pilihan `-MigrateFrom <folder data lama>`. Skrip menunjukkan proses kotak lama dan meminta kebenaran sebelum menghentikannya. Folder lama tidak diubah. Jangan hidupkan kotak lama lagi selagi kotak yang dipasang ini berjalan.

## 9. Buang MAXCOM

Menu Start, folder MAXCOM, `Buang MAXCOM` (mengikut bahasa yang dipilih semasa memasang; contohnya `Remove MAXCOM` dalam English). Alat ini bercakap dalam bahasa itu juga; untuk Arabic, soalan dan hasilnya dipaparkan dalam tetingkap. Perisian, tugas dan peraturan tembok api dibuang. Data surau dikekalkan: baris `KEKAL: data surau di ...` (`KEPT: the surau data stays in ...` dalam English) menunjukkan lokasinya (biasanya `C:\ProgramData\MAXCOM\data`), bersama salinan simpanan di `C:\ProgramData\MAXCOM\backups`. Sijil akar MAXCOM juga dikekalkan supaya telefon tidak perlu didaftar semula. Data hanya dibuang jika anda menjalankan dengan `-RemoveData` dan menaip `BUANG DATA` apabila diminta.
