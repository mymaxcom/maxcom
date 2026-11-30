// The live notice banner through the cloud: a phone that is not on the surau Wi-Fi talks to the MAXCOM cloud, which
// answers the notice the box pushed but holds no live session. The banner must follow the notice alone, and the
// share must work without the box's still frame.

import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/providers.dart' show isCloudGatewayProvider;
import 'package:surau_app/features/finance/share.dart' show ShareResult;
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_notice_box.dart';
import 'package:surau_app/features/live/live_notice_card.dart';
import 'package:surau_app/features/live/live_notice_share.dart';
import 'package:surau_app/features/live/live_screen.dart' show livePublisherProvider;

import '../../golden_sizes.dart';
import '../fakes.dart';
import '../shell/harness.dart';

const _id = 'AAAAAAAAAAA';
const _link = 'https://www.youtube.com/live/AAAAAAAAAAA';

final Uint8List _jpeg = Uint8List.fromList([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3]);

Map<String, Object?> _cloudNotice({bool active = true}) => active
    ? {
        'active': true,
        'videoId': _id,
        'watchUrl': _link,
        'startedAt': '2026-11-04T14:00:00.000Z',
        'kuliah': {'title': 'Kuliah Maghrib', 'speaker': 'Ustaz Ahmad', 'time': '19:15'},
        'editedText': null,
        'editedBy': null,
        'editedAt': null,
        // the cloud never holds the picture
        'frame': false,
      }
    : {'active': false};

class _Shared {
  _Shared(this.text, this.picture);
  final String text;
  final Uint8List? picture;
}

class _Platform implements LiveNoticePlatform {
  final shares = <_Shared>[];

  @override
  bool get isWeb => false;

  @override
  Future<bool> whatsAppInstalled() async => true;

  @override
  Future<ShareResult> share(String text, {Uint8List? picture, bool toWhatsApp = false}) async {
    shares.add(_Shared(text, picture));
    return const ShareResult('whatsapp');
  }

  @override
  Future<void> cleanTemp() async {}
}

/// The dashboard of a person who reaches the surau through the cloud. The cloud answers the notice, and its status
/// holds no session (`session: null`), as it does for a live that runs on a box.
Future<ShellHarness> _open(WidgetTester tester, {required Map<String, Object?> notice, _Platform? platform}) async {
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    size: GoldenSize.phone,
    overrides: [
      livePublisherProvider.overrideWithValue(FakePublisher()),
      isCloudGatewayProvider.overrideWithValue(true),
      if (platform != null) liveNoticePlatformProvider.overrideWithValue(platform),
      liveNoticeCardProvider.overrideWithValue(({required fields, background, photo, logo, rtl = false}) async => _jpeg),
    ],
  );
  h.handlers['GET /api/live/notice'] = (r) async => jsonResponse(200, notice);
  h.handlers['GET /api/live/status'] = (r) async => jsonResponse(200, {'session': null, 'youtube': {'state': 'unknown'}});
  h.handlers['GET /api/live/notice/frame.jpg'] = (r) async => jsonResponse(404, {'errors': ['tiada']});
  h.container.invalidate(liveBoxNoticeProvider);
  h.router.go('/');
  await settle(tester);
  return h;
}

Finder get _banner => find.byKey(const ValueKey('dash-live-notice-banner'));

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('banner shows through the cloud when the notice is active and status has no session', (tester) async {
    await _open(tester, notice: _cloudNotice());
    expect(_banner, findsOneWidget);
    expect(find.byKey(const ValueKey('dash-live-notice-share')), findsOneWidget);
    expect(find.text('Siaran sedang berlangsung.'), findsOneWidget);
  });

  testWidgets('banner hidden when the cloud says not active', (tester) async {
    await _open(tester, notice: _cloudNotice(active: false));
    expect(_banner, findsNothing);
    expect(find.byKey(const ValueKey('dash-live-notice-share')), findsNothing);
  });

  testWidgets('share without the frame works', (tester) async {
    final platform = _Platform();
    final h = await _open(tester, notice: _cloudNotice(), platform: platform);
    await tester.tap(find.byKey(const ValueKey('dash-live-notice-share')));
    await settle(tester);
    expect(find.byKey(const ValueKey('live-notice-sheet')), findsOneWidget);
    // the text carries the watch link and the big button is there
    expect(tester.widget<Text>(find.byKey(const ValueKey('live-notice-preview'))).data, contains(_link));
    final primary = find.byKey(const ValueKey('live-notice-primary'));
    await tester.ensureVisible(primary);
    await tester.tap(primary);
    await settle(tester);
    expect(platform.shares, hasLength(1));
    expect(platform.shares.single.text, contains(_link));
    // the picture is the kuliah card made on this phone; no frame was asked of the cloud
    expect(platform.shares.single.picture, _jpeg);
    expect(h.box.byPath('/api/live/notice/frame.jpg'), isNull);
  });
}
