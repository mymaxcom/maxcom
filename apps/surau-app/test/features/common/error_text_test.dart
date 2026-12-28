// [A5] One map from the box's reason codes to the app's own text, in ms, en
// and ar. Also the guard that every code the box sends today is either
// mapped or deliberately left to the server's sentence.

import 'dart:io';
import 'dart:ui' show Locale;

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/box/box_client.dart';
import 'package:surau_app/features/common/error_text.dart';
import 'package:surau_app/features/people/people_api.dart' show BadPhone, PeopleNeedsUpdate;
import 'package:surau_app/features/shell/box_gateway.dart';
import 'package:surau_app/l10n/generated/s.dart';
import 'package:surau_app/screens/widgets/box_read.dart';
import 'package:surau_app/sync/sync_engine.dart' show AssetTooLarge;

final _locales = <String, S>{
  'ms': lookupS(const Locale('ms')),
  'en': lookupS(const Locale('en')),
  'ar': lookupS(const Locale('ar')),
};

/// Box codes whose answer carries the specific sentence for THIS refusal
/// (validation messages); the app shows that sentence. Anything the box sends
/// that is not here and not in [kErrorCodeTexts] fails the guard below.
const _serverSentenceCodes = <String>{
  // 2026.11.15: `bad_session` answers only an app bug (camera release sent with no session id, never from the UI);
  // `internal` is the download link's last-resort 500 (the iPad then falls back to the direct save, no text shown).
  'bad_session',
  'internal',
  // Camera control (Lane X): `control_off` answers only when the opt-in is off (the app hides the row then);
  // `bad_action` / `bad_setting` answer only a malformed request from the app itself.
  'bad_action',
  'bad_setting',
  'control_off',
  // `cloud_only`: a Box answers it for the surau website items and the kuliah import; both screens word it themselves.
  'cloud_only',
  // Statuses of the Mic-in check result (`code: 'ok' | 'untested'`), not errors: the app never shows them as a refusal.
  'ok',
  'untested',
  // Build 5 `PUT /api/live/tv-show`: `bad_request` answers only a malformed body from the app itself and
  // `unknown_tv` a TV that left the list; the Paparkan siaran langsung card shows its own save-failed line.
  'bad_request',
  'unknown_tv',
  // The link routes: the link screens word them in lib/features/link/link_text.dart (`linkCodeText`), a code that
  // function does not know gets its generic sentence.
  'bad_message',
  'bad_origin',
  'linking',
  'stale_revision',
  'stale_session', // the unlink screens word it (lib/features/unlink/unlink_text.dart)
  'wrong_step',
  'invalid', // content validators: one sentence per field
  'bad_asset', // asset checks: one sentence per cause
  'bad_body', // shape of a body: wording differs per route
  // Prayer warnings travel as `warningCodes` entries and are drawn by the
  // prayer screens (RA2), not as a request's refusal.
  'import_row_invalid', // one bad row of a file: the prayer screens word it from field and reason (RA2)
  'emergency_today',
  'zone_no_data',
  // The camera set through the cloud: the camera card words these itself (no_box, stale) or shows the cloud's BM sentence.
  'at_surau_only',
  'no_box',
  'stale',
  // A relayed source/camera change this phone's signature did not prove (2026.12.1 X14): the camera card and the
  // sources list word it themselves (cameraCloudUnsigned in lib/features/labels_cam.dart).
  'unsigned',
  // The YouTube handover between the box and the cloud (2026.11.13): only the box reads it, never a person.
  'claimed',
  // The cloud's handover answer when the token file will not open (503): the box retries on its next cycle, no person reads it.
  'grant_unreadable',
  // GET /api/live/notice/frame.jpg with no frame: the notice picture falls back to the thumbnail quietly, nothing is shown.
  'no_frame',
  // Box-to-cloud signed calls of a box (multi-box 2B): only the box reads these refusals, never a person.
  'bad_mark',
  'bad_sig',
  'clock',
  'no_key',
  'replay',
  // The person detector's own reply to the framing supervisor (apps/box-server/src/live/framing/detectorLink.ts): it
  // travels between two box processes and ends as a start-check reason the Box words itself, never as a refusal a person reads.
  'detect_failed',
  // The live picture route (webrtcProxy.ts) answers 404 `no_stream` when no live is running yet; the picture area shows
  // its own empty state. The camera address filler's `no_stream` is worded by the camera card from the box's fixed sentence.
  'no_stream',
};

void main() {
  group('[L8] live codes of release 2026.11.12', () {
    test('[L8] each camera address reason has its own text in ms, en and ar', () {
      const reasons = <String, String>{
        'not_rtsp': 'rtsp://',
        'not_ipv4': 'IPv4',
        'not_private': '192.168',
        'is_box': 'MAXCOM',
        'bad_port': '65535',
        'bad_login_chars': '%40',
        'bad_path': '#',
        'too_long': '400',
      };
      final seen = <String>{};
      for (final e in _locales.entries) {
        for (final r in reasons.entries) {
          final err = BoxError(400, 'Alamat kamera tidak sah', code: 'bad_address', detail: {'reason': r.key});
          final text = errorText(e.value, err);
          expect(text, isNot('Alamat kamera tidak sah'), reason: '${e.key} ${r.key}');
          expect(text, contains(r.value), reason: '${e.key} ${r.key}');
          seen.add('${e.key}:$text');
        }
      }
      expect(seen.length, 24, reason: 'every reason reads differently');
      // No reason (an older box) and a reason this app does not know: the plain refusal.
      for (final s in _locales.values) {
        expect(errorText(s, const BoxError(400, 'x', code: 'bad_address')), s.errcBadAddress);
        expect(
          errorText(s, const BoxError(400, 'x', code: 'bad_address', detail: {'reason': 'zzz'})),
          s.errcBadAddress,
        );
      }
    });

    test('[2026.11.13] youtube_at_box has its own text in ms, en and ar, never the word kotak', () {
      for (final s in _locales.values) {
        final t = errorText(s, const BoxError(409, 'Log masuk YouTube kini dibuat pada MAXCOM di surau. Kemas kini aplikasi dan cuba di Wi-Fi surau.', code: 'youtube_at_box'));
        expect(t, s.errcYoutubeAtBox);
        expect(t, contains('MAXCOM'));
        expect(t.toLowerCase(), isNot(contains('kotak')));
      }
    });

    test('busy upload, stale camera relay and password_again have their own texts', () {
      for (final e in _locales.entries) {
        final s = e.value;
        expect(errorText(s, const BoxError(409, 'x', code: 'busy')), s.errcVideoBusy, reason: e.key);
        expect(errorText(s, const BoxError(409, 'x', code: 'stale')), s.errcCameraStale, reason: e.key);
        expect(errorText(s, const BoxError(400, 'x', code: 'password_again')), s.errcCameraPasswordAgain, reason: e.key);
      }
      expect(errorText(_locales['ms']!, const BoxError(409, 'x', code: 'busy')), 'Video lain sedang dimuat naik ke MAXCOM. Cuba sebentar lagi.');
      expect(errorText(_locales['en']!, const BoxError(409, 'x', code: 'stale')), 'The camera settings changed. Try again.');
      expect(errorText(_locales['en']!, const BoxError(400, 'x', code: 'password_again')), 'Type the camera password again.');
    });

    test('build 2: the camera scan and control refusals have their own texts in ms, en and ar', () {
      for (final e in _locales.entries) {
        final s = e.value;
        expect(errorText(s, const BoxError(409, 'x', code: 'control_unsupported')), s.errcControlUnsupported, reason: e.key);
        expect(errorText(s, const BoxError(400, 'x', code: 'not_supported')), s.errcCameraActionNotSupported, reason: e.key);
        expect(errorText(s, const BoxError(404, 'x', code: 'no_camera')), s.errcNoCamera, reason: e.key);
        expect(errorText(s, const BoxError(409, 'x', code: 'scan_running')), s.errcScanRunning, reason: e.key);
        expect(errorText(s, const BoxError(409, 'x', code: 'camera_changed')), s.errcCameraChanged, reason: e.key);
        expect(s.errcScanRunning, isNot(s.errcCameraChanged), reason: e.key);
        expect(errorText(s, const BoxError(404, 'x', code: 'source_not_found')), s.errcSourceNotFound, reason: e.key);
      }
      expect(errorText(_locales['ms']!, const BoxError(409, 'x', code: 'control_unsupported')), 'Kamera ini tidak boleh dikawal dari MAXCOM, jadi kawalan tidak dapat dihidupkan.');
    });

    test('[L8] unknown_video and a refused cloud sign-out have their own texts', () {
      for (final s in _locales.values) {
        expect(errorText(s, const BoxError(409, 'x', code: 'unknown_video')), s.errcUnknownVideo);
        expect(errorText(s, const BoxError(409, 'x', code: 'live_busy')), s.errcLiveBusy);
        expect(
          errorText(s, const BoxError(502, 'x', code: 'cloud_unreachable')),
          s.liveWarnCloudUnreachable,
        );
      }
    });
  });

  group('[A5] errorText', () {
    test('[A5] a known code maps to its text in ms, en and ar, with its parameters', () {
      for (final e in _locales.entries) {
        final s = e.value;
        final err = BoxError(
          409,
          'Penceramah masih digunakan',
          code: 'content_in_use',
          detail: const {'kind': 'penceramah', 'count': 3},
        );
        expect(errorText(s, err), s.errcContentInUse(3), reason: e.key);
        expect(errorText(s, err), contains('3'), reason: e.key);
        expect(errorText(s, err), isNot('Penceramah masih digunakan'), reason: e.key);
      }
      // The three languages say different things.
      final texts = {
        for (final s in _locales.values)
          errorText(s, const BoxError(401, 'PIN salah', code: 'wrong_pin')),
      };
      expect(texts.length, 3);
    });

    test('[A5] the Mic-in device_unavailable and silent codes have their own texts in ms, en and ar', () {
      final ms = _locales['ms']!;
      expect(
        errorText(ms, const BoxError(409, 'x', code: 'device_unavailable')),
        'Input mikrofon tidak dapat dibuka. Pastikan mikrofon dipasang dan tidak digunakan oleh program lain.',
      );
      expect(
        errorText(ms, const BoxError(409, 'x', code: 'silent')),
        'Input mikrofon tidak menghantar bunyi. Pastikan mikrofon dipasang dan tidak disenyapkan.',
      );
      final seen = <String>{};
      for (final e in _locales.entries) {
        final a = errorText(e.value, const BoxError(409, 'x', code: 'device_unavailable'));
        final b = errorText(e.value, const BoxError(409, 'x', code: 'silent'));
        expect(a, e.value.errcMicDeviceUnavailable, reason: e.key);
        expect(b, e.value.errcMicSilent, reason: e.key);
        expect(a, isNot('x'), reason: e.key);
        expect(a, isNot(b), reason: e.key);
        seen..add(a)..add(b);
      }
      expect(seen.length, 6, reason: 'three languages, two codes, all different');
    });

    test('[A5] a lockout fills the minutes from Retry-After', () {
      final s = _locales['en']!;
      const err = BoxError(423, 'PIN dikunci', code: 'locked', retryAfterSec: 900);
      expect(errorText(s, err), s.errcLocked(15));
      // 61 seconds is two whole minutes, never "0" or "1".
      expect(
        errorText(s, const BoxError(423, 'x', code: 'locked', retryAfterSec: 61)),
        s.errcLocked(2),
      );
    });

    test('[A5] an unknown code shows the server sentence', () {
      for (final s in _locales.values) {
        expect(
          errorText(s, const BoxError(409, 'Ayat dari pelayan', code: 'brand_new_code')),
          'Ayat dari pelayan',
        );
        expect(errorText(s, const BoxError(400, 'Ayat tanpa kod')), 'Ayat tanpa kod');
      }
    });

    test('[A5] the generic marker shows errorRequestFailed', () {
      for (final s in _locales.values) {
        expect(
          errorText(s, const BoxError(500, BoxError.genericMessage)),
          s.errorRequestFailed,
        );
      }
    });

    test('[A5] the app\'s own exceptions read as writeErrorText did', () {
      final s = _locales['en']!;
      expect(errorText(s, const OfflineWriteRefused()), s.offlineWriteRefused);
      expect(errorText(s, const LiveOnly('/api/x')), s.liveOnlyNeedsConnection);
      expect(errorText(s, const AssetTooLarge()), s.assetTooLarge);
      expect(errorText(s, const SessionExpired('x')), s.errorSessionExpired);
      expect(errorText(s, const BoxError(403, 'x')), s.errorForbidden);
      expect(errorText(s, const BoxError(429, 'x')), s.errorTooMany);
      expect(errorText(s, const BoxUnreachable()), s.errorBoxUnreachable);
      expect(errorText(s, StateError('x')), s.errorUnknown);
      expect(errorText(s, const Uncertain('/api/users')), s.errcUncertain);
    });

    test('[A5] writeErrorText delegates to errorText', () {
      for (final s in _locales.values) {
        const err = BoxError(409, 'x', code: 'content_in_use', detail: {'count': 2});
        expect(writeErrorText(s, err), errorText(s, err));
        expect(writeErrorText(s, const Uncertain('/p')), errorText(s, const Uncertain('/p')));
      }
    });

    test('[A5] a wrong PIN answered 401 on a signed-in request is a PIN answer, not an ended session', () {
      final s = _locales['en']!;
      expect(
        errorText(s, const SessionExpired('PIN salah', code: 'wrong_pin')),
        s.errcWrongPin,
      );
      expect(
        errorText(s, const SessionExpired('Sesi tamat', code: 'no_session')),
        s.errorSessionExpired,
      );
    });

    test('the refusals of the 2026.11.15 live contracts read from the one table, in every language', () {
      const codes = [
        'resume_mismatch', 'camera_in_use', 'youtube_live_not_enabled', 'box_clock_wrong', 'youtube_client_refused',
        'youtube_busy_other_box', 'too_many_viewers', 'youtube_broadcast_open', 'already_uploading', 'upload_abandoned',
      ];
      for (final l in _locales.entries) {
        final texts = <String>{};
        for (final code in codes) {
          expect(kErrorCodeTexts.containsKey(code), isTrue, reason: code);
          final t = errorText(l.value, BoxError(409, 'ayat pelayan', code: code));
          expect(t, isNot('ayat pelayan'), reason: '$code/${l.key}');
          texts.add(t);
        }
        expect(texts.length, codes.length, reason: 'each refusal has its own sentence (${l.key})');
      }
      final ms = _locales['ms']!;
      expect(errorText(ms, const BoxError(409, 'x', code: 'youtube_client_refused')), 'Fail klien YouTube ditolak oleh Google. Hubungi Pentadbir MAXCOM.');
      expect(errorText(ms, const BoxError(409, 'x', code: 'upload_abandoned')), 'Muat naik ini telah dibatalkan');
    });

    test('[A5] every mapped code renders a non-empty text in all three languages', () {
      expect(kErrorCodeTexts, isNotEmpty);
      for (final c in kErrorCodeTexts.entries) {
        for (final l in _locales.entries) {
          final text = c.value(l.value, const {'count': 2, 'minutes': 5});
          expect(text.trim(), isNotEmpty, reason: '${c.key}/${l.key}');
        }
      }
    });

    test('[W25] the Windows Mic-in and play-now refusals read in plain words in every language', () {
      final ms = _locales['ms']!;
      expect(errorText(ms, const BoxError(409, 'x', code: 'no_device')), 'Tiada input mikrofon dikesan pada MAXCOM.');
      expect(
        errorText(ms, const BoxError(409, 'x', code: 'access_denied')),
        'Windows tidak membenarkan MAXCOM menggunakan input mikrofon. Jalankan Semak MAXCOM.',
      );
      expect(errorText(ms, const BoxError(409, 'x', code: 'prayer_phase')), 'Tidak boleh dimainkan semasa skrin waktu solat, syuruk, isyraq atau dhuha dipaparkan.');
      expect(errorText(ms, const BoxError(409, 'x', code: 'live_running')), 'Siaran langsung sedang berjalan di skrin TV.');
      for (final code in ['no_device', 'access_denied', 'list_failed', 'no_tool', 'live_running', 'prayer_phase']) {
        final texts = {for (final s in _locales.values) errorText(s, BoxError(409, 'ayat pelayan', code: code))};
        expect(texts.length, 3, reason: code);
        expect(texts, isNot(contains('ayat pelayan')), reason: code);
      }
    });

    test('[A5] every code the box sends today is mapped or deliberately left to its own sentence', () {
      final root = Directory('../box-server/src');
      expect(root.existsSync(), isTrue, reason: 'the box source is beside the app');
      final sent = <String>{};
      final re = <RegExp>[
        RegExp(r"code: '([a-z][a-z_0-9]*)'"),
        RegExp(r"new AuthError\(\s*\d+,\s*'([a-z][a-z_0-9]*)'"),
        RegExp(r"fail\([^;]*?'([a-z][a-z_0-9]*)', (?:401|423),"),
      ];
      for (final f in root.listSync(recursive: true)) {
        if (f is! File || !f.path.endsWith('.ts')) continue;
        final src = f.readAsStringSync();
        for (final r in re) {
          for (final m in r.allMatches(src)) {
            sent.add(m.group(1)!);
          }
        }
      }
      expect(sent.length, greaterThan(40), reason: 'the scan found the box codes');
      final missing = sent
          .where((c) => !kErrorCodeTexts.containsKey(c) && !_serverSentenceCodes.contains(c))
          .toList()
        ..sort();
      expect(missing, isEmpty, reason: 'box codes with no app text: $missing');
    });
  });

  group('[PP-A1] people errors', () {
    test('[PP-A1] an older box, a bad number and a taken number read in every language', () {
      final ms = _locales['ms']!;
      expect(errorText(ms, const PeopleNeedsUpdate()), 'Kemas kini MAX Kiosk Server untuk fungsi ini');
      expect(errorText(_locales['en']!, const PeopleNeedsUpdate()), 'Update MAX Kiosk Server to use this function');
      expect(errorText(_locales['ar']!, const PeopleNeedsUpdate()), isNotEmpty);
      expect(errorText(ms, const BadPhone()), startsWith('Nombor telefon tidak sah.'));
      const taken = BoxError(409, 'x', code: 'phone_taken', detail: {'ref': 'U-0004'});
      expect(errorText(ms, taken), 'Nombor ini sudah digunakan oleh pengguna lain (U-0004).');
      expect(errorText(ms, const BoxError(409, 'x', code: 'phone_taken')), 'Nombor telefon ini sudah digunakan oleh pengguna lain');
    });

    test('[PP-A1] the codes of the people routes have their own words', () {
      for (final code in ['ref_mismatch', 'own_account', 'phone_required', 'bad_phone', 'phone_taken', 'last_admin_device']) {
        expect(kErrorCodeTexts.containsKey(code), isTrue, reason: code);
        for (final s in _locales.values) {
          expect(errorText(s, BoxError(400, 'ayat pelayan', code: code)), isNot('ayat pelayan'), reason: code);
        }
      }
    });
  });

  group('[A5] BoxError.detail', () {
    test('detail defaults to an empty map', () {
      expect(const BoxError(400, 'x').detail, isEmpty);
    });
  });
}
