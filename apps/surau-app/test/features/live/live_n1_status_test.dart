// Package N1 (design-live-redesign.md, R2.2, c5; contract-n1.md): the app reads the Box's status model (`phase`, `parts`,
// `headline`, `nextLive`), says the warnings of a live as ONE message that names the Box's headline (nothing hidden: the
// others are one tap away), keeps the old banners against a Box that sends no `phase`, and keeps the next live's choices
// on the Box where it offers them, on the phone where it does not.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:surau_app/box/wire.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_controller.dart';
import 'package:surau_app/features/live/live_destinations.dart';
import 'package:surau_app/features/live/live_next.dart';
import 'package:surau_app/features/live/live_screen.dart';
import 'package:surau_app/features/live/publisher.dart';

import '../fakes.dart';
import '../shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

const _signedIn = LiveBoxStatus(
  youtube: YoutubeAccount.signedIn('Surau Contoh'),
);

const _running = PublisherState(
  phase: PublisherPhase.live,
  outputs: PublisherOutputs(kiosk: OutputState.up, youtube: OutputState.up),
  durationSec: 120,
);

Future<ShellHarness> _open(
  WidgetTester tester, {
  LiveBoxStatus box = _signedIn,
  FakePublisher? pub,
}) async {
  final h = await pumpShell(
    tester,
    roles: const ['live'],
    overrides: [
      livePublisherProvider.overrideWithValue(pub ?? FakePublisher()),
      liveBoxProvider.overrideWith(() => LiveBoxNotifier(box)),
    ],
  );
  tester.view.physicalSize = const Size(700, 6000);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  h.router.go('/live');
  await settle(tester);
  return h;
}

Future<void> _goLive(
  WidgetTester tester,
  ShellHarness h,
  FakePublisher pub,
) async {
  pub.emit(_running);
  await settle(tester);
  h.container.read(liveFoldedProvider.notifier).set(false);
  await settle(tester);
}

LiveBoxStatus _warned({
  String? phase = 'attention',
  String? headline,
  Set<String> warnings = const {},
}) => _signedIn.copyWith(
  sessionId: 's1',
  phase: phase,
  headline: headline,
  warnings: warnings,
  relayBehindSeconds: 9,
);

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('the wire', () {
    test('the status model is read', () {
      final d = LiveStatusDto.fromJson({
        'warnings': ['upload_behind'],
        'phase': 'attention',
        'headline': 'upload_behind',
        'parts': {
          'picture': {'state': 'received', 'name': 'Kamera Mimbar'},
          'small': {'state': 'lost', 'name': 'Telefon'},
          'sound': {
            'state': 'onAir',
            'name': 'Mikrofon MAXCOM',
            'source': 'boxInput',
          },
          'tv': {'state': 'showing', 'count': 2},
          'youtube': {'state': 'behind'},
          'recording': {'state': 'off'},
        },
        'nextLive': {
          'picture': 'sabc12345',
          'sound': 'boxInput',
          'tv': false,
          'youtube': true,
          'recording': true,
        },
      });
      expect(d.phase, 'attention');
      expect(d.headline, 'upload_behind');
      expect(d.parts!.picture.name, 'Kamera Mimbar');
      expect(d.parts!.small!.state, 'lost');
      expect(d.parts!.sound!.source, 'boxInput');
      expect(d.parts!.tv!.count, 2);
      expect(d.parts!.youtube!.state, 'behind');
      expect(d.nextLive!.picture, 'sabc12345');
      expect(d.nextLive!.sound, 'boxInput');
      expect(d.nextLive!.tv, isFalse);
      expect(d.nextLive!.recording, isTrue);
    });

    test('an older Box sends none of it', () {
      final d = LiveStatusDto.fromJson({'warnings': <Object>[]});
      expect(d.phase, isNull);
      expect(d.parts, isNull);
      expect(d.headline, isNull);
      expect(d.nextLive, isNull);
    });
  });

  group('the one message', () {
    testWidgets(
      'a Box with the status model: the headline in full, the others behind "dan 2 lagi", none lost',
      (tester) async {
        final pub = FakePublisher();
        final h = await _open(tester, pub: pub);
        await _goLive(tester, h, pub);
        h.container
            .read(liveBoxProvider.notifier)
            .set(
              _warned(
                headline: 'upload_behind',
                warnings: {
                  'quality_lowered',
                  'upload_behind',
                  'tv_sound_failed',
                },
              ),
            );
        await settle(tester);
        expect(k('live-message'), findsOneWidget);
        expect(
          find.descendant(
            of: k('live-message'),
            matching: k('live-warn-upload-behind'),
          ),
          findsOneWidget,
          reason: 'the Box named it',
        );
        expect(k('live-warn-quality-lowered'), findsNothing);
        expect(k('live-warn-tv-sound-failed'), findsNothing);
        expect(find.text('dan 2 lagi'), findsOneWidget);
        await tester.tap(k('live-message-more'));
        await settle(tester);
        expect(
          find.descendant(
            of: k('live-message-sheet'),
            matching: k('live-warn-quality-lowered'),
          ),
          findsOneWidget,
        );
        expect(
          find.descendant(
            of: k('live-message-sheet'),
            matching: k('live-warn-tv-sound-failed'),
          ),
          findsOneWidget,
        );
      },
    );

    testWidgets('without the status model every warning keeps its own banner', (
      tester,
    ) async {
      final pub = FakePublisher();
      final h = await _open(tester, pub: pub);
      await _goLive(tester, h, pub);
      h.container
          .read(liveBoxProvider.notifier)
          .set(
            _warned(
              phase: null,
              warnings: {'quality_lowered', 'upload_behind', 'tv_sound_failed'},
            ),
          );
      await settle(tester);
      expect(k('live-message'), findsNothing);
      expect(k('live-warn-upload-behind'), findsOneWidget);
      expect(k('live-warn-quality-lowered'), findsOneWidget);
      expect(k('live-warn-tv-sound-failed'), findsOneWidget);
    });

    testWidgets(
      'with no warning there is no message and the line "Ke skrin surau" stays',
      (tester) async {
        final pub = FakePublisher();
        final h = await _open(tester, pub: pub);
        await _goLive(tester, h, pub);
        h.container.read(liveBoxProvider.notifier).set(_warned(phase: 'live'));
        await settle(tester);
        expect(k('live-message'), findsNothing);
        expect(k('live-dest-summary'), findsOneWidget);
      },
    );

    testWidgets(
      'during a live the message takes the place of the line "Ke skrin surau"',
      (tester) async {
        final pub = FakePublisher();
        final h = await _open(tester, pub: pub);
        await _goLive(tester, h, pub);
        h.container
            .read(liveBoxProvider.notifier)
            .set(
              _warned(headline: 'upload_behind', warnings: {'upload_behind'}),
            );
        await settle(tester);
        expect(k('live-message'), findsOneWidget);
        expect(k('live-dest-summary'), findsNothing);
      },
    );

    testWidgets(
      'a headline this screen has no banner for is still said, never dropped',
      (tester) async {
        final pub = FakePublisher();
        final h = await _open(tester, pub: pub);
        await _goLive(tester, h, pub);
        h.container
            .read(liveBoxProvider.notifier)
            .set(_warned(headline: 'youtube_quota'));
        await settle(tester);
        expect(k('live-message'), findsOneWidget);
        expect(k('live-headline-other'), findsOneWidget);
      },
    );

    testWidgets('the Box says the picture is lost: one message says so', (
      tester,
    ) async {
      final pub = FakePublisher();
      final h = await _open(tester, pub: pub);
      await _goLive(tester, h, pub);
      h.container
          .read(liveBoxProvider.notifier)
          .set(
            _warned().copyWith(
              parts: const LivePartsDto(
                picture: LivePartDto(state: 'lost', name: 'Kamera Mimbar'),
              ),
            ),
          );
      await settle(tester);
      expect(k('live-picture-lost'), findsOneWidget);
      expect(find.text('Gambar terputus'), findsOneWidget);
    });

    testWidgets(
      'two pictures: small_lost and pip_stepped_down are said in the message',
      (tester) async {
        final pub = FakePublisher();
        final h = await _open(tester, pub: pub);
        await _goLive(tester, h, pub);
        h.container
            .read(liveBoxProvider.notifier)
            .set(
              _warned(
                headline: 'small_lost',
                warnings: {'small_lost', 'pip_stepped_down'},
              ).copyWith(
                parts: const LivePartsDto(
                  picture: LivePartDto(
                    state: 'received',
                    name: 'Kamera Mimbar',
                  ),
                  small: LivePartDto(state: 'lost', name: 'Laptop Slaid'),
                ),
              ),
            );
        await settle(tester);
        expect(
          find.descendant(
            of: k('live-message'),
            matching: k('live-warn-small-lost'),
          ),
          findsOneWidget,
        );
        expect(find.textContaining('Laptop Slaid'), findsOneWidget);
        expect(find.text('dan 1 lagi'), findsOneWidget);
        await tester.tap(k('live-message-more'));
        await settle(tester);
        expect(
          find.descendant(
            of: k('live-message-sheet'),
            matching: k('live-warn-pip-stepped-down'),
          ),
          findsOneWidget,
        );
      },
    );
  });

  group('the next live on the Box', () {
    testWidgets(
      'the Box offers it: Skrin, Rakam and the picture are written to PUT /api/live/next and the status leads',
      (tester) async {
        final puts = <Map<String, dynamic>>[];
        var next = {
          'picture': 'phone',
          'sound': null,
          'tv': true,
          'youtube': true,
          'recording': false,
        };
        final h = await pumpShell(
          tester,
          roles: const ['live'],
          overrides: [livePublisherProvider.overrideWithValue(FakePublisher())],
        );
        h.handlers['PUT /api/live/next'] = (r) async {
          final body = jsonDecode(r.body) as Map<String, dynamic>;
          puts.add(body);
          next = {...next, ...body};
          return jsonResponse(200, next);
        };
        h.container
            .read(liveNextProvider.notifier)
            .fromStatus(LiveNextLiveDto.maybe(next));
        // seeded already, so only the choices below are written
        expect(h.container.read(liveNextProvider).offered, isTrue);
        await h.container.read(liveKioskChoiceProvider.notifier).set(false);
        expect(puts.last, {'tv': false});
        expect(h.container.read(liveKioskChoiceProvider), isFalse);
        h.container.read(liveRecordingChoiceProvider.notifier).set(true);
        await settle(tester);
        expect(puts.last, {'recording': true});
        expect(h.container.read(liveNextProvider).recording, isTrue);
        // another admin changes Skrin: this phone follows the Box
        h.container
            .read(liveNextProvider.notifier)
            .fromStatus(LiveNextLiveDto.maybe({...next, 'tv': true}));
        expect(h.container.read(liveKioskChoiceProvider), isTrue);
      },
    );

    testWidgets(
      'a Box that does not offer it is not asked: the choices stay on the phone',
      (tester) async {
        var asked = 0;
        final h = await pumpShell(
          tester,
          roles: const ['live'],
          overrides: [livePublisherProvider.overrideWithValue(FakePublisher())],
        );
        h.handlers['PUT /api/live/next'] = (r) async {
          asked++;
          return jsonResponse(200, <String, Object?>{});
        };
        h.container.read(liveNextProvider.notifier).fromStatus(null);
        await h.container.read(liveKioskChoiceProvider.notifier).set(false);
        expect(asked, 0);
        expect(
          h.container.read(liveKioskChoiceProvider),
          isFalse,
          reason: 'kept on this phone',
        );
      },
    );

    testWidgets(
      'a refused write is not kept: the choice goes back to the Box\'s own',
      (tester) async {
        final h = await pumpShell(
          tester,
          roles: const ['live'],
          overrides: [livePublisherProvider.overrideWithValue(FakePublisher())],
        );
        h.handlers['PUT /api/live/next'] = (r) async => jsonResponse(404, {
          'errors': ['x'],
          'code': 'source_not_found',
        });
        h.container
            .read(liveNextProvider.notifier)
            .fromStatus(
              LiveNextLiveDto.maybe({
                'picture': 'phone',
                'sound': null,
                'tv': true,
                'youtube': true,
                'recording': false,
              }),
            );
        final ok = await h.container.read(liveNextProvider.notifier).save({
          'picture': 'sgone00001',
        });
        expect(ok, isFalse);
        expect(h.container.read(liveNextProvider).picture, 'phone');
        expect(h.container.read(liveNextProvider).failures, 1);
      },
    );
  });

  group('the next live: a main choice the Box refuses as the same as its small picture', () {
    testWidgets(
      '409 picture_same drops the small picture and asks once more; the main choice is kept',
      (tester) async {
        final puts = <Map<String, dynamic>>[];
        final h = await pumpShell(
          tester,
          roles: const ['live'],
          overrides: [livePublisherProvider.overrideWithValue(FakePublisher())],
        );
        h.handlers['PUT /api/live/next'] = (r) async {
          final body = jsonDecode(r.body) as Map<String, dynamic>;
          puts.add(body);
          if (!body.containsKey('small'))
            return jsonResponse(409, {
              'errors': ['x'],
              'code': 'picture_same',
            });
          return jsonResponse(200, {
            'picture': body['picture'],
            'small': null,
            'tv': true,
            'youtube': true,
            'recording': false,
          });
        };
        h.container
            .read(liveNextProvider.notifier)
            .fromStatus(
              LiveNextLiveDto.maybe({
                'picture': 'phone',
                'small': 'sabc12345',
                'tv': true,
                'youtube': true,
                'recording': false,
              }),
            );
        final ok = await h.container.read(liveNextProvider.notifier).save({
          'picture': 'sabc12345',
        });
        expect(ok, isTrue);
        expect(puts, [
          {'picture': 'sabc12345'},
          {'picture': 'sabc12345', 'small': null},
        ]);
        expect(h.container.read(liveNextProvider).picture, 'sabc12345');
        expect(h.container.read(liveNextProvider).small, isNull);
      },
    );
  });

  group('the phone as the small picture', () {
    testWidgets(
      'the second WHIP opens while the status says phoneTrack and closes when it goes',
      (tester) async {
        final pub = FakePublisher();
        final h = await pumpShell(
          tester,
          roles: const ['live'],
          overrides: [livePublisherProvider.overrideWithValue(pub)],
        );
        var track = true;
        h.handlers['GET /api/live/status'] = (r) async => jsonResponse(200, {
          'session': {'id': 's1', 'startedBy': 'Ustaz Ali', 'mine': true},
          'picture': {
            'main': {
              'ref': 'sabc12345',
              'name': 'Kamera Mimbar',
              'state': 'received',
            },
            'small': {'ref': 'phone', 'name': 'Telefon', 'state': 'received'},
            'corner': 'br',
            'show': true,
            'canPip': true,
            'phoneTrack': track,
          },
          'warnings': <Object>[],
          'ingest': {'ready': true},
          'relay': {'state': 'off'},
          'youtube': {'signedIn': true, 'state': 'none'},
        });
        h.router.go('/live');
        await settle(tester);
        final box =
            h.container.read(liveBoxProvider.notifier) as LiveController;
        await box.pollOnce();
        await settle(tester);
        expect(pub.pictureOpens, 1);
        expect(pub.pictureTrackOpen, isTrue);
        await box.pollOnce();
        await settle(tester);
        expect(
          pub.pictureOpens,
          1,
          reason: 'open already: nothing more is asked',
        );
        track = false;
        await box.pollOnce();
        await settle(tester);
        expect(pub.pictureCloses, 1);
        expect(pub.pictureTrackOpen, isFalse);
        h.container.dispose();
      },
    );

    test('the start answer gives the second WHIP and the status the flag', () {
      final r = LiveStartResult.fromJson({
        'session': {'id': 's1'},
        'ingest': {
          'path': 'surau',
          'whip': '/api/live/whip',
          'picture': {
            'path': 'surau-in',
            'whip': '/api/live/whip?track=picture',
          },
        },
      });
      expect(r.pictureWhip, '/api/live/whip?track=picture');
      expect(
        LiveStartResult.fromJson({
          'session': {'id': 's2'},
          'ingest': {'whip': '/api/live/whip'},
        }).pictureWhip,
        isNull,
      );
      final d = LiveStatusDto.fromJson({
        'picture': {
          'main': {'ref': 'phone', 'name': 'Telefon'},
          'phoneTrack': true,
        },
      });
      expect(d.picture!.phoneTrack, isTrue);
    });

    test('the start answer and the status give the phone its SRT target for the picture', () {
      final r = LiveStartResult.fromJson({
        'session': {'id': 's1'},
        'ingest': {
          'path': 'surau-in',
          'picture': {
            'path': 'surau-in',
            'srt': {'host': '10.168.1.2', 'port': 8890, 'streamId': 'publish:surau-in:u:p', 'passphrase': 'abc'},
          },
        },
      });
      expect(r.pictureSrt!.host, '10.168.1.2');
      expect(r.pictureSrt!.port, 8890);
      expect(r.pictureSrt!.streamId, 'publish:surau-in:u:p');
      expect(r.toString(), isNot(contains('abc')));
      expect(LiveStartResult.fromJson({'session': {'id': 's2'}, 'ingest': <String, Object?>{}}).pictureSrt, isNull);
      expect(
        LiveStartResult.fromJson({
          'session': {'id': 's3'},
          'ingest': {'picture': {'srt': {'host': 'h'}}},
        }).pictureSrt,
        isNull,
        reason: 'no port: no target',
      );
      final d = LiveStatusDto.fromJson({
        'picture': {
          'main': {'ref': 'sabc12345', 'name': 'Kamera'},
          'small': {'ref': 'phone', 'name': 'Telefon'},
          'phoneTrack': true,
          'phoneSrt': {'host': '10.0.0.7', 'port': 8891, 'streamId': 'sid', 'passphrase': 'pw'},
        },
      });
      expect(d.picture!.phoneSrt!.host, '10.0.0.7');
      expect(d.picture!.phoneSrt!.port, 8891);
      expect(d.picture!.phoneSrt.toString(), isNot(contains('pw')));
      expect(
        LiveStatusDto.fromJson({
          'picture': {'main': {'ref': 'phone', 'name': 'T'}},
        }).picture!.phoneSrt,
        isNull,
      );
    });
  });
}
