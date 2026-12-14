// Plan 14 Tasks 14 and 15: the words of the MAXCOM Ops fleet screens, Bahasa Malaysia first and English second.
// Plain Dart constants (not the arb files) so the public build, which never reaches this file, carries none of
// them. In the ops app "Box" is the MAXCOM Kiosk Box of a surau (ruling 3 and 21 of 9 Dec 2026) and "peranti MAXCOM" a MAXCOM phone.
// ASCII only, no dashes, arrows or approximation signs (test/ops/fleet_texts_test.dart reads every string here).

import 'package:flutter/widgets.dart';

import '../../l10n/generated/s.dart';
import 'fleet_models.dart';

class FleetT {
  const FleetT._(this._en);

  factory FleetT.of(BuildContext context) => FleetT._(Localizations.localeOf(context).languageCode == 'en');

  /// For a place that has the app's strings but no context (the menu).
  factory FleetT.ofS(S s) => FleetT._(s.localeName.startsWith('en'));

  /// For tests and the text scan: both languages.
  static const FleetT ms = FleetT._(false);
  static const FleetT en = FleetT._(true);

  final bool _en;

  String _t(String ms, String en) => _en ? en : ms;

  // ---- menu and titles ----
  String get armadaTitle => _t('Senarai surau', 'Musalla list');
  String get pendingMenu => _t('Box menunggu', 'Waiting Boxes');
  String get switcherTitle => _t('Pilih surau', 'Choose musalla');
  String get detailBoxes => _t('Box', 'Boxes');

  String get localOnlyTitle => _t('Tidak tersedia', 'Not available');
  String get localOnlyBody => _t(
    'Tidak tersedia semasa bertindak sebagai MAXCOM. Gunakan telefon pentadbir surau itu.',
    'Not available while acting as MAXCOM. Use the phone of the admin of that musalla.',
  );

  // ---- list ----
  String get searchHint => _t('Cari surau atau ID Box', 'Search musalla or Box ID');
  String get filterAll => _t('Semua', 'All');
  String get armadaEmpty => _t('Tiada surau dijumpai', 'No musalla found');
  String get armadaChooseFirst => _t(
    'Pilih satu surau untuk bekerja di dalamnya. Skrin surau meminta surau dipilih dahulu.',
    'Choose a musalla to work in. The musalla screens ask for one first.',
  );
  String get stateOk => _t('OK', 'OK');
  String get stateOffline => _t('Luar talian', 'Offline');
  String get stateWaiting => _t('Menunggu MAXCOM', 'Waiting for MAXCOM');
  String get stateSuspended => _t('Digantung', 'Suspended');
  String stateLabel(SurauState s) => switch (s) {
    SurauState.ok => stateOk,
    SurauState.offline => stateOffline,
    SurauState.waiting => stateWaiting,
    SurauState.suspended => stateSuspended,
  };
  String boxCount(int n) => _t('$n Box', n == 1 ? '1 Box' : '$n Boxes');
  String get storage => _t('Storan', 'Storage');
  String get neverSeen => _t('Belum dilihat', 'Not seen yet');
  String ago(Duration d) {
    if (d.inMinutes < 1) return _t('sebentar tadi', 'just now');
    if (d.inMinutes < 60) return _t('${d.inMinutes} minit lalu', '${d.inMinutes} min ago');
    if (d.inHours < 24) return _t('${d.inHours} jam lalu', '${d.inHours} h ago');
    return _t('${d.inDays} hari lalu', '${d.inDays} days ago');
  }

  // ---- detail ----
  String get viewAs => _t('Lihat sebagai MAXCOM', 'View as MAXCOM');
  String get detailSurauId => _t('ID surau', 'Musalla ID');
  String get detailStorage => _t('Storan awan', 'Cloud storage');
  String detailStorageOf(String used, String limit) => _t('$used daripada $limit', '$used of $limit');
  String get detailNoBox => _t('Belum ada Box yang memaut', 'No Box has linked yet');
  String get boxPrimary => _t('utama', 'primary');
  String get boxRevoked => _t('Dibatalkan', 'Revoked');
  String get stateEmpty => _t('Kosong', 'Empty');
  String get suspendedBecause => _t('Sebab', 'Reason');

  // ---- switcher and banner ----
  String get switcherTooltip => _t('Tukar surau', 'Change musalla');
  String get switcherNone => _t('Tiada surau dipilih', 'No musalla chosen');
  String get switcherNote => _t(
    'Pilihan tidak diingat selepas aplikasi ditutup.',
    'The choice is not remembered when the app is closed.',
  );
  String get switcherSuspendedNote => _t('Digantung', 'Suspended');
  String bannerText(String name) => _t('Anda melihat sebagai MAXCOM: $name', 'You are viewing as MAXCOM: $name');
  String get bannerExit => _t('Keluar', 'Exit');
  String get bannerChange => _t('Tukar', 'Change');

  // ---- pending boxes (Task 15) ----
  String get pendingNote => _t(
    'Box memaut sendiri secara automatik. Hanya Box yang tertahan muncul di sini; ia akan memaut sendiri apabila had harian dibuka semula. Luluskan hanya jika perlu segera.',
    'Boxes link themselves automatically. Only held Boxes show here; they link themselves when the daily limit reopens. Approve only when it is urgent.',
  );
  String get pendingEmpty => _t('Tiada Box menunggu', 'No Box is waiting');
  String get pendingHeld => _t('Ditahan oleh had harian', 'Held by the daily limit');
  String get pendingHeldOther => _t('Tertahan', 'Held');
  String pendingBoxName(String n) => _t('Box: $n', 'Box: $n');
  String pendingPlatform(String p) => _t('Platform: $p', 'Platform: $p');
  String pendingVersion(String v) => _t('Versi $v', 'Version $v');
  String pendingId(String id) => _t('ID Box $id', 'Box ID $id');
  String pendingRegistered(String ago) => _t('Mendaftar $ago', 'Registered $ago');
  String get approveAction => _t('Luluskan', 'Approve');

  // ---- approve sheet ----
  String get approveTitle => _t('Luluskan Box', 'Approve Box');
  String approveFor(String box) => _t('Untuk Box $box.', 'For Box $box.');
  String get targetNew => _t('Surau baharu', 'New musalla');
  String get targetExisting => _t('Surau yang sudah ada', 'Existing musalla');
  String get newNameLabel => _t('Nama surau (daripada pendaftaran Box)', 'Musalla name (from the Box registration)');
  String get newNameNote => _t(
    'Surau dicipta sekarang dengan nama ini. ID dijana oleh awan.',
    'The musalla is created now with this name. The cloud makes the ID.',
  );
  String get existingNote => _t(
    'Hanya surau yang tiada Box aktif dan tidak digantung.',
    'Only musallas that have no live Box and are not suspended.',
  );
  String get existingNone => _t('Tiada surau tanpa Box aktif', 'No musalla without a live Box');
  String get existingConfirmLabel => _t('Taip nama surau untuk sahkan', 'Type the musalla name to confirm');
  String get approveSubmit => _t('Luluskan', 'Approve');
  String get approvedNew => _t('Box diluluskan. Surau baharu dicipta.', 'Box approved. A new musalla was created.');
  String get approvedExisting => _t('Box diluluskan ke surau sedia ada.', 'Box approved into the existing musalla.');

  // ---- revoke and restore a box ----
  String get revokeBox => _t('Batal Box', 'Revoke Box');
  String revokeTitle(String box) => _t('Batal $box?', 'Revoke $box?');
  String get revokeBody => _t(
    'Kunci Box ini di awan mati serta-merta. Box terus berfungsi sendiri di surau tetapi tidak lagi diselaraskan dengan awan. Surau, datanya dan akses awan telefon surau kekal.',
    'The key of this Box stops working on the cloud at once. The Box keeps working on its own at the musalla but no longer syncs. The musalla, its data and the cloud access of its phones stay as they are.',
  );
  String get revokeWord => _t('BATAL', 'REVOKE');
  String revokeTypeLabel(String word) => _t('Taip $word untuk sahkan', 'Type $word to confirm');
  String get revokeSubmit => _t('Batal Box', 'Revoke Box');
  String get revoked => _t('Box dibatalkan', 'Box revoked');
  String get unrevokeBox => _t('Pulihkan Box', 'Restore Box');
  String unrevokeTitle(String box) => _t('Pulihkan $box?', 'Restore $box?');
  String get unrevokeBody => _t(
    'Box ini dibenarkan memaut semula sekali, dengan sendiri, ke surau asalnya sahaja. Selepas ia memaut, kebenaran ini tamat.',
    'This Box may link again once, by itself, to its own musalla only. After it links, this permission ends.',
  );
  String get restored => _t('Box dipulihkan', 'Box restored');

  // ---- delete an empty surau ----
  String get deleteSurau => _t('Padam surau kosong', 'Delete empty musalla');
  String deleteSurauTitle(String name) => _t('Padam $name?', 'Delete $name?');
  String get deleteSurauBody => _t(
    'Surau ini kosong: tiada kandungan, kewangan atau pengguna di dalamnya. Ia dipadam kekal daripada senarai. Taip nama surau untuk sahkan.',
    'This musalla is empty: no content, finance or users in it. It is removed from the list for good. Type the musalla name to confirm.',
  );
  String get deleteSurauDone => _t('Surau dipadam', 'Musalla deleted');
  String get deleteSurauNotEmpty => _t('Surau ini tidak kosong lagi', 'This musalla is no longer empty');

  // ---- reject a waiting box ----
  String get rejectAction => _t('Tolak', 'Reject');
  String rejectTitle(String box) => _t('Tolak $box?', 'Reject $box?');
  String get rejectBody => _t(
    'Pendaftaran Box ini dibuang daripada senarai menunggu. Tiada surau dicipta dan tiada apa yang dipautkan. Box boleh mendaftar semula kemudian.',
    'This Box registration is removed from the waiting list. No musalla is created and nothing is linked. The Box can register again later.',
  );
  String get rejectWord => _t('TOLAK', 'REJECT');
  String get rejectSubmit => _t('Tolak Box', 'Reject Box');
  String get rejected => _t('Box ditolak', 'Box rejected');

  // ---- what the cloud said (by its reason code) ----
  String? refusal(String? code) => switch (code) {
    'surau_has_box' => _t(
      'Surau ini sudah ada Box yang aktif. Batalkan Box itu dahulu.',
      'This musalla already has a live Box. Revoke that Box first.',
    ),
    'foreign_surau' => _t(
      'Box ini milik surau lain dan tidak boleh dipindahkan.',
      'This Box belongs to another musalla and cannot be moved.',
    ),
    'bad_code' => _t('Kod tidak sah atau sudah tamat tempoh.', 'The code is not valid or has expired.'),
    'worker_unreachable' => _t(
      'MAXCOM tidak dapat menyemak pendaftaran Box sekarang. Cuba lagi.',
      'MAXCOM cannot check the Box registration now. Try again.',
    ),
    'no_worker' => _t('Pendaftaran Box belum ditetapkan pada awan ini.', 'Box registration is not set up on this cloud.'),
    'not_registered' => _t(
      'Box ini belum mendaftar atau pendaftarannya sudah tamat.',
      'This Box has not registered or its registration has expired.',
    ),
    'surau_not_found' => _t('Surau tidak dijumpai.', 'The musalla was not found.'),
    'surau_required' => _t('Pilih surau baharu atau surau yang sudah ada.', 'Choose a new musalla or an existing one.'),
    'not_linked' => _t('Box ini sudah dibatalkan.', 'This Box is already revoked.'),
    'not_revoked' => _t('Box ini tidak dibatalkan.', 'This Box is not revoked.'),
    'linked' => _t('Box ini sudah dipautkan.', 'This Box is already linked.'),
    'already_linked' => _t(
      'Box ini sudah dipautkan atau diluluskan; guna Batal Box, bukan Tolak.',
      'This Box is already linked or approved; use Revoke Box, not Reject.',
    ),
    _ => null,
  };
}
