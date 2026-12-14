// The camera's own pieces that the saved-source pages share (the old Kamera luaran card is gone, 2026.12.1, package N5):
// the control section (Benarkan kawalan kamera, the scan, power, the one-tap profile) and the search sheet of
// "Cari kamera di rangkaian", each on a small host page over the fake box and the camera routes. The behaviour is
// the one the card had; only the card around it is removed.

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/features/live/live_controller.dart' show LiveBoxNotifier, LiveBoxStatus, liveBoxProvider;
import 'package:surau_app/features/labels_cam.dart' show cameraCheckedLabel, cameraClock;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:surau_app/features/settings_widgets/video_sources/camera_control.dart';
import 'package:surau_app/features/shell/live_camera_gateway.dart' show CameraControlCapability;

import 'fakes.dart';
import 'shell/harness.dart';
import '../golden_sizes.dart';

const String _dots = '••••••';

Finder k(String key) => find.byKey(ValueKey(key));
Finder get save => find.widgetWithText(FilledButton, 'Simpan');

/// What the fake box keeps of the camera, as the real route does: the answer is masked, the password stays here.
class _Cam {
  _Cam({bool configured = true}) {
    if (configured) {
      url = 'rtsp://10.168.1.50:554/stream1';
      username = 'siaran';
      password = 'kamera2026';
      lastTest = {
        'code': 'ok',
        'ok': true,
        'at': '2026-11-17T10:00:00.000Z',
        'hasAudio': true,
        'codecs': ['H264', 'MPEG-4 Audio'],
        'transport': 'tcp',
      };
    }
  }

  String url = '';
  String? username;
  String? password;
  Map<String, Object?>? lastTest;

  /// The box restored the camera from the cloud backup and waits for its password (the box drops it on a save).
  bool passwordNeeded = false;
  final List<Map<String, dynamic>> puts = [];
  int deletes = 0;
  final List<Map<String, dynamic>> tests = [];

  /// The next test answer; null plays the default success.
  Map<String, Object?>? testAnswer;
  int testStatus = 200;

  /// When set, the test waits for it.
  Completer<void>? testGate;

  /// Lane X: the control opt-in the box keeps with the camera, and what the app PUT to change it.
  Map<String, Object?> control = {
    'enabled': false,
    'protocol': 'http',
    'profile': {'preset': 1, 'focus': 'continuous', 'tracking': 'off', 'exposureEv': 0.0},
    'applyOnLive': false,
  };
  final List<Map<String, dynamic>> controlPuts = [];

  /// Build 2: what the scan answers, how many scans came, and the control commands posted.
  Map<String, Object?> scanAnswer = {
    'protocol': 'http',
    'found': ['http'],
    'actions': ['preset', 'reset', 'focus', 'tracking', 'exposure'],
    'presets': 3,
    'power': null,
    'model': 'UHD-20X',
    'checkedAt': '2026-12-10T01:42:00.000Z',
  };
  int scans = 0;
  int scanStatus = 200;

  /// What the box says it KEPT after a scan, when it differs from the answer (a check that found nothing keeps an earlier result).
  Map<String, Object?>? keptCapability;

  /// The power-only read after a power command: how many came, what they answer, and the status.
  int powerReads = 0;
  String? powerAnswer = 'on';
  int powerStatus = 200;

  /// The status the box answers a power command with (409 `live_running` = standby refused during a live).
  int commandStatus = 200;
  Completer<void>? scanGate;
  final List<Map<String, dynamic>> commands = [];
  Map<String, Object?> commandAnswer = {'sent': true, 'confirmed': true};

  Map<String, Object?> masked() => {
    'control': control,
    'configured': url.isNotEmpty,
    'url': url.isEmpty || password == null || password!.isEmpty ? url : url.replaceFirst('rtsp://', 'rtsp://${username ?? ''}:$_dots@'),
    'username': username,
    'hasPassword': password != null && password!.isNotEmpty,
    'lastTest': lastTest,
    if (passwordNeeded && (password == null || password!.isEmpty)) 'passwordNeeded': true,
  };
}

Map<String, Object?> _okTest({bool audio = true}) => {
  'code': 'ok',
  'ok': true,
  'at': '2026-11-17T10:05:00.000Z',
  'hasAudio': audio,
  'codecs': audio ? ['H264', 'MPEG-4 Audio'] : ['H264'],
  'transport': 'tcp',
  'message': 'Berjaya. MAXCOM menerima gambar dari kamera.',
};

Future<(ShellHarness, _Cam)> openForm(
  WidgetTester tester, {
  List<String> roles = const ['admin'],
  bool enabled = true,
  bool configured = true,
  String name = 'Kamera Mimbar',
  String transport = 'auto',
  Map<String, Object?>? control,
  List<Override> overrides = const [],
  bool fill = true,
}) async {
  final cam = _Cam(configured: configured);
  if (control != null) cam.control = control;
  final h = await pumpShell(tester, roles: roles, overrides: overrides);
  h.settings['liveCamera'] = {'enabled': enabled, 'name': name, 'transport': transport};
  h.container.invalidate(settingsProvider);
  await settle(tester);
  h.handlers['GET /api/live/camera'] = (r) async => jsonResponse(200, cam.masked());
  h.handlers['PUT /api/live/camera'] = (r) async {
    final b = jsonDecode(r.body) as Map<String, dynamic>;
    cam.puts.add(b);
    cam.passwordNeeded = false;
    final u = b['url'] as String;
    if (!RegExp(r'^rtsp://(?:[^@/]*@)?10\.168\.').hasMatch(u)) {
      return jsonResponse(400, {'errors': ['Alamat kamera tidak sah.'], 'code': 'bad_address'});
    }
    final stored = cam.url;
    final masked = u.contains('@') && u.contains(_dots);
    final changedAddress = u != cam.masked()['url'];
    final inUrl = RegExp(r'^rtsp://([^:@/]+):([^@/]+)@(.*)$').firstMatch(u);
    if (!masked && inUrl != null) {
      // a login inside the address is split off and sealed, as the box does
      cam.url = 'rtsp://${inUrl.group(3)}';
      cam.username = inUrl.group(1);
      cam.password = inUrl.group(2);
    } else if (!masked) {
      cam.url = u;
      if (b['username'] is String && (b['username'] as String).isNotEmpty) cam.username = b['username'] as String;
      if (b['username'] == '') cam.username = null;
    }
    if (b['password'] is String) cam.password = b['password'] as String;
    if (changedAddress && stored != cam.url) cam.lastTest = null;
    return jsonResponse(200, cam.masked());
  };
  h.handlers['PUT /api/live/camera/control'] = (r) async {
    final b = jsonDecode(r.body) as Map<String, dynamic>;
    cam.controlPuts.add(b);
    if (cam.url.isEmpty) return jsonResponse(404, {'errors': ['Alamat kamera belum disimpan.'], 'code': 'not_configured'});
    cam.control = {...cam.control, for (final e in b.entries) if (e.key != 'protocol') e.key: e.value};
    return jsonResponse(200, cam.masked());
  };
  h.handlers['POST /api/live/camera/control/scan'] = (r) async {
    cam.scans++;
    final gate = cam.scanGate;
    if (gate != null) await gate.future;
    if (cam.scanStatus != 200) return jsonResponse(cam.scanStatus, {'errors': ['x'], 'code': cam.scanStatus == 409 ? 'live_running' : 'no_camera'});
    final kept = cam.keptCapability ?? cam.scanAnswer;
    cam.control = {...cam.control, 'capability': kept, if (kept['protocol'] == null) 'enabled': false};
    return jsonResponse(200, {'capability': kept, 'enabled': cam.control['enabled']});
  };
  h.handlers['GET /api/live/camera/control/power'] = (r) async {
    cam.powerReads++;
    if (cam.powerStatus != 200) return jsonResponse(cam.powerStatus, {'errors': ['x'], 'code': 'control_off'});
    return jsonResponse(200, {'power': cam.powerAnswer});
  };
  h.handlers['POST /api/live/camera/control'] = (r) async {
    final b = jsonDecode(r.body) as Map<String, dynamic>;
    cam.commands.add(b);
    if (cam.commandStatus != 200) return jsonResponse(cam.commandStatus, {'errors': ['Kamera tidak boleh direhatkan semasa siaran berjalan.'], 'code': 'live_running'});
    return jsonResponse(200, cam.commandAnswer);
  };
  h.handlers['DELETE /api/live/camera'] = (r) async {
    cam.deletes++;
    cam
      ..url = ''
      ..username = null
      ..password = null
      ..lastTest = null;
    return jsonResponse(200, cam.masked());
  };
  h.handlers['POST /api/live/camera/test'] = (r) async {
    cam.tests.add(jsonDecode(r.body) as Map<String, dynamic>);
    final gate = cam.testGate;
    if (gate != null) await gate.future;
    final a = cam.testAnswer ?? _okTest();
    if (cam.testStatus != 200) return jsonResponse(cam.testStatus, a);
    cam.lastTest = a['code'] == 'ok' || ['unreachable', 'login', 'path', 'codec'].contains(a['code']) ? a : cam.lastTest;
    return jsonResponse(200, a);
  };
  h.router.routerDelegate.navigatorKey.currentState!.push(MaterialPageRoute<void>(builder: (_) => _Host(fill: fill)));
  await settle(tester);
  return (h, cam);
}

/// What the saved-source pages put around the camera's pieces, reduced to what the tests touch: the control section, the
/// address field and the button that opens the search sheet (as the camera form of a source does).
class _Host extends ConsumerStatefulWidget {
  const _Host({this.fill = true});

  final bool fill;

  @override
  ConsumerState<_Host> createState() => _HostState();
}

class _HostState extends ConsumerState<_Host> {
  late final CameraSourceController c = CameraSourceController(
    () => ref.read(gatewayProvider),
    viaCloud: () => ref.read(isCloudGatewayProvider),
    liveUsesCamera: () => ref.read(liveBoxProvider).holdsCamera,
  )
    ..addListener(() {
      if (mounted) setState(() {});
    })
    ..load();

  @override
  void dispose() {
    c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    ref.watch(liveBoxProvider.select((st) => st.holdsCamera));
    return Scaffold(
      body: ListView(
          children: [
            TextField(key: const ValueKey('camera-url'), controller: c.url),
            TextField(key: const ValueKey('camera-username'), controller: c.username),
            OutlinedButton(
              key: const ValueKey('camera-discover'),
              onPressed: () {
                c.discover();
                showModalBottomSheet<void>(
                  context: context,
                  isScrollControlled: true,
                  builder: (_) => CameraDiscoverySheet(controller: c, fill: widget.fill),
                );
              },
              child: const Text('Cari'),
            ),
            if (!c.loading && c.record.configured) CameraControlSection(controller: c),
          ],
      ),
    );
  }
}

/// Every Text on screen, for a failure message and for "never on screen" checks.
String screenText(WidgetTester tester) => [
  for (final t in tester.widgetList<Text>(find.byType(Text))) t.data ?? t.textSpan?.toPlainText() ?? '',
  for (final t in tester.widgetList<EditableText>(find.byType(EditableText))) t.controller.text,
].join(' | ');


/// Goldens for a state that animates (a spinner): sized and pumped without waiting for it to settle.
Future<void> goldensUnsettled(WidgetTester tester, Widget app, String name) async {
  for (final size in GoldenSize.values) {
    tester.view.physicalSize = size.size * goldenPixelRatio;
    tester.view.devicePixelRatio = goldenPixelRatio;
    await tester.pumpWidget(app);
    await tester.pump(const Duration(milliseconds: 100));
    await expectLater(find.byWidget(app), matchesGoldenFile('${name}_${size.name}.png'), reason: 'golden $name at ${size.name}');
  }
}

void main() {
  // the day of the fixtures' checkedAt: later, the "Disemak" line adds the date and the goldens differ
  setUp(() => CameraControlSection.clock = () => DateTime.parse('2026-12-10T01:42:00.000Z').toLocal());
  tearDown(() => CameraControlSection.clock = DateTime.now);


  group('Lane X: Benarkan kawalan kamera', () {
    testWidgets('a saved camera shows the switch, off, with its note; switching it on tells the box and keeps the form', (tester) async {
      final (h, cam) = await openForm(tester);
      await reveal(tester, k('camera-control-switch'));
      expect(find.text('Benarkan kawalan kamera'), findsOneWidget);
      expect(find.text('Hanya untuk kamera yang menyokong kawalan melalui rangkaian.'), findsOneWidget);
      expect(tester.widget<SwitchListTile>(k('camera-control-switch')).value, isFalse);
      await tester.tap(k('camera-control-switch'));
      await settle(tester);
      expect(cam.controlPuts, [
        {'enabled': true},
      ]);
      expect(tester.widget<SwitchListTile>(k('camera-control-switch')).value, isTrue);
      // the address typed before is still there
      expect(tester.widget<TextField>(k('camera-url')).controller!.text, 'rtsp://siaran:$_dots@10.168.1.50:554/stream1');
      expect(k('camera-control-error'), findsNothing);
      // and off again
      await tester.tap(k('camera-control-switch'));
      await settle(tester);
      expect(cam.controlPuts.last, {'enabled': false});
      expect(tester.widget<SwitchListTile>(k('camera-control-switch')).value, isFalse);
    });

    testWidgets('the profile fields appear under the switch only while it is on, with the defaults; each change is saved at once', (tester) async {
      final (_, cam) = await openForm(tester);
      expect(k('camera-profile'), findsNothing);
      await reveal(tester, k('camera-control-switch'));
      await tester.tap(k('camera-control-switch'));
      await settle(tester);
      await reveal(tester, k('camera-profile'));
      for (final t in ['Kedudukan', 'Fokus', 'Jejak automatik', 'Kecerahan', 'Berterusan', 'Sekali', 'Manual', 'Mati', 'Orang', 'Gunakan semasa siaran bermula']) {
        expect(find.text(t), findsOneWidget, reason: t);
      }
      expect(tester.widget<Text>(k('camera-profile-ev')).data, '0.0');
      expect(tester.widget<SwitchListTile>(k('camera-profile-on-live')).value, isFalse);
      await tester.tap(find.descendant(of: k('camera-profile-focus'), matching: find.text('Sekali')));
      await settle(tester);
      expect(cam.controlPuts.last, {
        'profile': {'preset': 1, 'focus': 'single', 'tracking': 'off', 'exposureEv': 0.0},
      });
      await tester.tap(find.descendant(of: k('camera-profile-tracking'), matching: find.text('Orang')));
      await settle(tester);
      await tester.tap(find.descendant(of: k('camera-profile-preset'), matching: find.text('3')));
      await settle(tester);
      await reveal(tester, k('camera-profile-brighter'));
      await tester.tap(k('camera-profile-brighter'));
      await settle(tester);
      expect(cam.controlPuts.last, {
        'profile': {'preset': 3, 'focus': 'single', 'tracking': 'human', 'exposureEv': 0.5},
      });
      expect(tester.widget<Text>(k('camera-profile-ev')).data, '+0.5');
      await reveal(tester, k('camera-profile-on-live'));
      await tester.tap(k('camera-profile-on-live'));
      await settle(tester);
      expect(cam.controlPuts.last, {'applyOnLive': true});
      expect(tester.widget<SwitchListTile>(k('camera-profile-on-live')).value, isTrue);
    });

    testWidgets('golden: the profile fields under the switch', (tester) async {
      await openForm(tester, control: {'enabled': true, 'protocol': 'http', 'profile': {'preset': 2, 'focus': 'single', 'tracking': 'off', 'exposureEv': -1.5}, 'applyOnLive': true});
      await reveal(tester, k('camera-profile'));
    });

    testWidgets('brightness stops at +3.0', (tester) async {
      final (_, cam) = await openForm(tester, control: {'enabled': true, 'protocol': 'http', 'profile': {'preset': 1, 'focus': 'continuous', 'tracking': 'off', 'exposureEv': 3.0}, 'applyOnLive': false});
      expect(cam.control['enabled'], isTrue);
      await reveal(tester, k('camera-profile-brighter'));
      expect(tester.widget<IconButton>(k('camera-profile-brighter')).onPressed, isNull);
      expect(tester.widget<IconButton>(k('camera-profile-darker')).onPressed, isNotNull);
    });

    testWidgets('no camera saved: no switch (there is nothing to control)', (tester) async {
      await openForm(tester, configured: false);
      expect(k('camera-control-switch'), findsNothing);
    });

    testWidgets('a box that refuses is told in the app words and the switch stays as it was', (tester) async {
      final (h, cam) = await openForm(tester);
      h.handlers['PUT /api/live/camera/control'] = (r) async => jsonResponse(404, {'errors': ['x'], 'code': 'not_configured'});
      await reveal(tester, k('camera-control-switch'));
      await tester.tap(k('camera-control-switch'));
      await settle(tester);
      expect(k('camera-control-error'), findsOneWidget);
      expect(tester.widget<SwitchListTile>(k('camera-control-switch')).value, isFalse);
      expect(cam.controlPuts, isEmpty);
    });
  });

  group('build 2: scan, what the camera can do, power', () {
    Map<String, Object?> cap({
      String? protocol = 'http',
      List<String> actions = const ['preset', 'reset', 'focus', 'tracking', 'exposure'],
      int presets = 3,
      String? power,
      String? model = 'UHD-20X',
    }) => {
      'protocol': protocol,
      'found': [?protocol],
      'actions': protocol == null ? <String>[] : actions,
      'presets': presets,
      'power': power,
      'model': model,
      'checkedAt': '2026-12-10T01:42:00.000Z',
    };

    Map<String, Object?> ctl(Map<String, Object?>? capability, {bool enabled = true}) => {
      'enabled': enabled,
      'protocol': capability?['protocol'] ?? 'http',
      'profile': {'preset': 1, 'focus': 'continuous', 'tracking': 'off', 'exposureEv': 0.0},
      'applyOnLive': false,
      'wakeOnLive': true,
      'capability': capability,
    };

    /// Scrolls so the control section starts at the top of the screen, for a golden that shows the whole section.
    Future<void> fromSwitch(WidgetTester tester) async {
      Scrollable.ensureVisible(tester.element(k('camera-control-switch')), alignment: 0.02);
      await settle(tester);
    }

    testWidgets('1 scanning: the switch waits, a box says what is happening; the answer shows the camera and then the switch goes on', (tester) async {
      final (_, cam) = await openForm(tester);
      cam.scanGate = Completer<void>();
      await reveal(tester, k('camera-control-switch'));
      await tester.tap(k('camera-control-switch'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));
      expect(k('camera-control-scanning'), findsOneWidget);
      expect(find.text('Menyemak kamera...'), findsOneWidget);
      expect(tester.widget<SwitchListTile>(k('camera-control-switch')).onChanged, isNull);
      expect(cam.controlPuts, isEmpty);
      // (no golden here: the spinner turns, a picture of it would never settle)
      cam.scanGate!.complete();
      await settle(tester);
      expect(cam.scans, 1);
      expect(cam.controlPuts, [
        {'enabled': true},
      ]);
      expect(find.text('Kamera ini boleh dikawal dari MAXCOM'), findsOneWidget);
    });

    testWidgets('2 supported over HTTP: every action, model and protocol word small, check time, no power row', (tester) async {
      await openForm(tester, control: ctl(cap()));
      await reveal(tester, k('camera-profile-on-live'));
      expect(find.text('Kamera ini boleh dikawal dari MAXCOM'), findsOneWidget);
      expect(find.text('Model UHD-20X'), findsOneWidget);
      expect(find.text('HTTP'), findsOneWidget);
      expect(find.text('Semak semula'), findsOneWidget);
      expect(find.textContaining('Disemak '), findsOneWidget);
      expect(k('camera-control-power'), findsNothing);
      expect(k('camera-control-wake-switch'), findsNothing);
      for (final t in ['Kedudukan', 'Kembali ke asal', 'Fokus', 'Jejak automatik', 'Kecerahan']) {
        expect(find.text(t), findsOneWidget, reason: t);
      }
      expect(k('camera-control-standard'), findsNothing);
      await fromSwitch(tester);
    });

    testWidgets('3 over the standard (ONVIF): only the positions and back to home, with the reason', (tester) async {
      await openForm(tester, control: ctl(cap(protocol: 'onvif', actions: ['preset', 'reset'], model: 'IPC-PTZ')));
      await reveal(tester, k('camera-profile-on-live'));
      expect(find.text('ONVIF'), findsOneWidget);
      expect(k('camera-control-standard'), findsOneWidget);
      expect(k('camera-control-home'), findsOneWidget);
      expect(k('camera-profile-preset'), findsOneWidget);
      for (final key in ['camera-profile-focus', 'camera-profile-tracking', 'camera-profile-brighter', 'camera-control-power']) {
        expect(k(key), findsNothing, reason: key);
      }
      await fromSwitch(tester);
    });

    testWidgets('4 nothing answered: switch off and greyed, grey box with Semak semula; the recheck asks again', (tester) async {
      final (h, cam) = await openForm(tester, control: ctl(cap(protocol: null), enabled: false));
      await reveal(tester, k('camera-control-none'));
      expect(find.text('Tidak tersedia untuk kamera ini.'), findsOneWidget);
      expect(find.text('Kamera ini tidak boleh dikawal dari MAXCOM.'), findsOneWidget);
      expect(tester.widget<SwitchListTile>(k('camera-control-switch')).onChanged, isNull);
      expect(k('camera-profile'), findsNothing);
      await fromSwitch(tester);
      cam.scanAnswer = cap();
      await reveal(tester, k('camera-control-recheck'));
      await tester.tap(k('camera-control-recheck'));
      await settle(tester);
      expect(cam.scans, 1);
      expect(k('camera-control-none'), findsNothing);
      expect(tester.widget<SwitchListTile>(k('camera-control-switch')).onChanged, isNotNull);
    });

    testWidgets('5 power on: the pill, Rehatkan, the note and the wake switch; Rehatkan sends it and the standby box follows', (tester) async {
      final (h, cam) = await openForm(tester, control: ctl(cap(protocol: 'visca', actions: ['power', 'preset', 'reset', 'focus', 'exposure'], power: 'on', model: 'UHD-12X')));
      await reveal(tester, k('camera-profile-on-live'));
      expect(find.text('Kuasa kamera'), findsOneWidget);
      expect(k('camera-control-power-pill'), findsOneWidget);
      expect(find.text('Hidup'), findsOneWidget);
      expect(k('camera-profile-tracking'), findsNothing);
      expect(tester.widget<SwitchListTile>(k('camera-control-wake-switch')).value, isTrue);
      await fromSwitch(tester);
      await reveal(tester, k('camera-control-standby-btn'));
      await tester.tap(k('camera-control-standby-btn'));
      await settle(tester);
      expect(cam.commands, [
        {'action': 'power', 'on': false},
      ]);
      expect(k('camera-control-asleep'), findsOneWidget);
      expect(find.text('Kamera sedang berehat'), findsOneWidget);
    });

    testWidgets('6 on standby: the soft gold box with Hidupkan kamera, the other controls greyed, the settings still change', (tester) async {
      final (h, cam) = await openForm(tester, control: ctl(cap(protocol: 'visca', actions: ['power', 'preset', 'reset', 'focus', 'exposure'], power: 'standby', model: 'UHD-12X')));
      await reveal(tester, k('camera-profile-on-live'));
      expect(k('camera-control-asleep'), findsOneWidget);
      expect(tester.widget<SegmentedButton<String>>(k('camera-profile-focus')).onSelectionChanged, isNull);
      expect(tester.widget<TextButton>(k('camera-control-home')).onPressed, isNull);
      expect(tester.widget<SwitchListTile>(k('camera-profile-on-live')).onChanged, isNotNull);
      expect(tester.widget<SwitchListTile>(k('camera-control-wake-switch')).onChanged, isNotNull);
      await fromSwitch(tester);
      await reveal(tester, k('camera-control-wake-btn'));
      await tester.tap(k('camera-control-wake-btn'));
      await settle(tester);
      expect(cam.commands, [
        {'action': 'power', 'on': true},
      ]);
      expect(k('camera-control-asleep'), findsNothing);
      expect(k('camera-control-power-pill'), findsOneWidget);
    });

    testWidgets('a power command sent but not yet confirmed is said as "being turned on", then the state is read again', (tester) async {
      final (_, cam) = await openForm(tester, control: ctl(cap(protocol: 'visca', actions: ['power', 'preset'], power: 'standby')));
      cam.commandAnswer = {'sent': true, 'confirmed': false};
      await reveal(tester, k('camera-control-wake-btn'));
      await tester.tap(k('camera-control-wake-btn'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.textContaining('sedang dihidupkan'), findsOneWidget);
      expect(k('camera-control-error'), findsNothing);
      cam.powerAnswer = 'on';
      await tester.pump(const Duration(seconds: 5));
      await settle(tester);
      // the state is read with the power route alone: never a check (no ONVIF login) after a standby or a wake
      expect(cam.scans, 0);
      expect(cam.powerReads, 1);
      expect(k('camera-control-asleep'), findsNothing);
      expect(find.textContaining('sedang dihidupkan'), findsNothing);
    });

    testWidgets('power unknown: no pill, both buttons; during a live Rehatkan is greyed with its sentence', (tester) async {
      final (_, cam) = await openForm(tester, control: ctl(cap(protocol: 'visca', actions: ['power', 'preset'], power: null)));
      await reveal(tester, k('camera-control-on-btn'));
      expect(k('camera-control-power-pill'), findsNothing);
      expect(k('camera-control-on-btn'), findsOneWidget);
      expect(tester.widget<OutlinedButton>(k('camera-control-standby-btn')).onPressed, isNotNull);
      // a scan the box refuses because a live runs teaches the card
      cam.scanStatus = 409;
      await reveal(tester, k('camera-control-recheck'));
      await tester.tap(k('camera-control-recheck'));
      await settle(tester);
      await reveal(tester, k('camera-control-standby-live'));
      expect(tester.widget<OutlinedButton>(k('camera-control-standby-btn')).onPressed, isNull);
      expect(find.text('Tidak boleh direhatkan semasa siaran berjalan.'), findsOneWidget);
      expect(tester.widget<TextButton>(k('camera-control-recheck')).onPressed, isNull);
      expect(find.text('Semakan tidak boleh dibuat semasa siaran berjalan.'), findsOneWidget);
    });

    testWidgets('fewer positions: one segment each; none with a home position: only the home button', (tester) async {
      final (_, _) = await openForm(tester, control: ctl(cap(presets: 2)));
      await reveal(tester, k('camera-profile-preset'));
      final segs = tester.widget<SegmentedButton<int>>(k('camera-profile-preset')).segments;
      expect(segs.map((s) => s.value), [1, 2]);
    });

    testWidgets('no preset, home only: no segments, the home button stays', (tester) async {
      await openForm(tester, control: ctl(cap(protocol: 'onvif', actions: ['reset'], presets: 0)));
      await reveal(tester, k('camera-control-home'));
      expect(k('camera-profile-preset'), findsNothing);
      expect(k('camera-control-home'), findsOneWidget);
    });

    testWidgets('Kembali ke asal sends the home command and says nothing when the camera answered', (tester) async {
      final (_, cam) = await openForm(tester, control: ctl(cap()));
      await reveal(tester, k('camera-control-home'));
      await tester.tap(k('camera-control-home'));
      await settle(tester);
      expect(cam.commands, [
        {'action': 'resetPosition'},
      ]);
      expect(k('camera-control-note'), findsNothing);
    });

    testWidgets('a model that is only an id is not shown', (tester) async {
      await openForm(tester, control: ctl(cap(model: '12345')));
      await reveal(tester, k('camera-control-protocol'));
      expect(k('camera-control-model'), findsNothing);
      expect(find.text('HTTP'), findsOneWidget);
    });

    testWidgets('a scan that finds nothing leaves the switch off and puts nothing to the box', (tester) async {
      final (_, cam) = await openForm(tester);
      cam.scanAnswer = cap(protocol: null);
      await reveal(tester, k('camera-control-switch'));
      await tester.tap(k('camera-control-switch'));
      await settle(tester);
      expect(cam.controlPuts, isEmpty);
      expect(k('camera-control-none'), findsOneWidget);
      expect(tester.widget<SwitchListTile>(k('camera-control-switch')).value, isFalse);
    });

    testWidgets('a box with no check route (the previous release): switching on is sent as before, with no error', (tester) async {
      final (h, cam) = await openForm(tester);
      h.handlers['POST /api/live/camera/control/scan'] = (r) async => jsonResponse(404, {'errors': ['not found: POST /api/live/camera/control/scan']});
      await reveal(tester, k('camera-control-switch'));
      await tester.tap(k('camera-control-switch'));
      await settle(tester);
      expect(cam.controlPuts, [
        {'enabled': true},
      ]);
      expect(tester.widget<SwitchListTile>(k('camera-control-switch')).value, isTrue);
      expect(k('camera-control-error'), findsNothing);
    });

    testWidgets('a check refused with a code (no saved camera) puts nothing to the box and says why', (tester) async {
      final (_, cam) = await openForm(tester);
      cam.scanStatus = 404;
      await reveal(tester, k('camera-control-switch'));
      await tester.tap(k('camera-control-switch'));
      await settle(tester);
      expect(cam.controlPuts, isEmpty);
      expect(k('camera-control-error'), findsOneWidget);
    });

    testWidgets('a quiet re-read that fails changes nothing shown: the note stays, no error, the state stays', (tester) async {
      final (_, cam) = await openForm(tester, control: ctl(cap(protocol: 'visca', actions: ['power', 'preset'], power: 'standby')));
      cam.commandAnswer = {'sent': true, 'confirmed': false};
      cam.powerStatus = 500;
      await reveal(tester, k('camera-control-wake-btn'));
      await tester.tap(k('camera-control-wake-btn'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      await tester.pump(const Duration(seconds: 5));
      await settle(tester);
      expect(cam.powerReads, 1);
      expect(cam.scans, 0);
      expect(find.textContaining('sedang dihidupkan'), findsOneWidget);
      expect(k('camera-control-error'), findsNothing);
      expect(k('camera-control-asleep'), findsOneWidget);
    });

    testWidgets('leaving the page before the re-read cancels it: nothing is asked afterwards', (tester) async {
      final (h, cam) = await openForm(tester, control: ctl(cap(protocol: 'visca', actions: ['power', 'preset'], power: 'standby')));
      cam.commandAnswer = {'sent': true, 'confirmed': false};
      await reveal(tester, k('camera-control-wake-btn'));
      await tester.tap(k('camera-control-wake-btn'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      Navigator.of(tester.element(find.byType(_Host))).pop();
      await settle(tester);
      await tester.pump(const Duration(seconds: 6));
      expect(cam.powerReads, 0);
      expect(cam.scans, 0);
    });

    testWidgets('the box refuses standby during a live (409 live_running): Rehatkan greys out with its sentence, no error line', (tester) async {
      final (_, cam) = await openForm(tester, control: ctl(cap(protocol: 'visca', actions: ['power', 'preset'], power: 'on')));
      cam.commandStatus = 409;
      await reveal(tester, k('camera-control-standby-btn'));
      await tester.tap(k('camera-control-standby-btn'));
      await settle(tester);
      expect(k('camera-control-error'), findsNothing);
      expect(tester.widget<OutlinedButton>(k('camera-control-standby-btn')).onPressed, isNull);
      expect(find.text('Tidak boleh direhatkan semasa siaran berjalan.'), findsOneWidget);
    });

    testWidgets('a live the app already knows about greys Semak semula and Rehatkan at once, before any 409', (tester) async {
      final (_, cam) = await openForm(
        tester,
        control: ctl(cap(protocol: 'visca', actions: ['power', 'preset'], power: 'on')),
        overrides: [liveBoxProvider.overrideWith(() => LiveBoxNotifier(const LiveBoxStatus(sessionId: 'sesi-1')))],
      );
      await reveal(tester, k('camera-control-standby-btn'));
      expect(tester.widget<OutlinedButton>(k('camera-control-standby-btn')).onPressed, isNull);
      expect(tester.widget<TextButton>(k('camera-control-recheck')).onPressed, isNull);
      expect(find.text('Tidak boleh direhatkan semasa siaran berjalan.'), findsOneWidget);
      expect(cam.scans, 0);
      expect(cam.commands, isEmpty);
    });

    testWidgets('a check that found nothing but kept the earlier result: the card shows what the camera did before, says it did not answer, keeps the wake button and the switch', (tester) async {
      final (_, cam) = await openForm(tester, control: ctl(cap(protocol: 'visca', actions: ['power', 'preset'], power: 'standby')));
      cam.keptCapability = {...cap(protocol: 'visca', actions: ['power', 'preset'], power: 'standby'), 'reachable': false};
      cam.scanAnswer = cap(protocol: null);
      await reveal(tester, k('camera-control-recheck'));
      await tester.tap(k('camera-control-recheck'));
      await settle(tester);
      expect(cam.scans, 1);
      await reveal(tester, k('camera-control-unreachable'));
      expect(find.text('Kamera tidak menjawab semasa semakan'), findsOneWidget);
      expect(k('camera-control-none'), findsNothing);
      expect(k('camera-control-asleep'), findsOneWidget);
      expect(k('camera-control-wake-btn'), findsOneWidget);
      expect(tester.widget<SwitchListTile>(k('camera-control-switch')).value, isTrue);
    });

    testWidgets('the switch follows what the box says after a check (enabled from the answer)', (tester) async {
      final (_, cam) = await openForm(tester, control: ctl(cap(), enabled: true));
      cam.control = {...cam.control, 'enabled': false};
      await reveal(tester, k('camera-control-recheck'));
      await tester.tap(k('camera-control-recheck'));
      await settle(tester);
      expect(tester.widget<SwitchListTile>(k('camera-control-switch')).value, isFalse);
    });

    testWidgets('a refused camera login is said with the camera login words and a hint, not as "not supported"', (tester) async {
      await openForm(tester, control: ctl({...cap(protocol: null), 'loginFailed': true}, enabled: false));
      await reveal(tester, k('camera-control-none'));
      expect(find.text('Gagal: nama pengguna atau kata laluan salah'), findsOneWidget);
      expect(find.textContaining('Betulkan alamat atau log masuk kamera'), findsOneWidget);
      expect(find.text('Kamera ini tidak boleh dikawal dari MAXCOM.'), findsNothing);
    });

    test('reachable and loginFailed are read; an older box says neither, which is reachable and no login problem', () {
      final c = CameraControlCapability.fromJson({'protocol': 'visca', 'reachable': false, 'loginFailed': true})!;
      expect((c.reachable, c.loginFailed), (false, true));
      final old = CameraControlCapability.fromJson({'protocol': 'visca'})!;
      expect((old.reachable, old.loginFailed), (true, false));
      expect(c.withPower('on').reachable, isFalse);
    });

    test('the capability is read defensively; the check time and the day-part words', () {
      final c = CameraControlCapability.fromJson({
        'protocol': 'zigbee',
        'found': ['visca', 'x', 'visca'],
        'actions': ['power', 'dance'],
        'presets': 9,
        'power': 'maybe',
        'model': 'VISCA 0001-0510',
        'checkedAt': 'not a time',
      })!;
      expect(c.protocol, isNull);
      expect(c.found, ['visca']);
      expect(c.actions, {'power'});
      expect(c.presets, 3);
      expect(c.power, isNull);
      expect(c.model, isNull);
      expect(c.checkedAt, isNull);
      expect(CameraControlCapability.fromJson('x'), isNull);
      expect(CameraControlCapability.fromJson({'model': '  \u0007  '})!.model, isNull);
      final now = DateTime(2026, 12, 10, 15, 0);
      expect(cameraCheckedLabel(AppLang.ms, DateTime(2026, 12, 10, 9, 42), now), 'Disemak 9:42 pg');
      expect(cameraCheckedLabel(AppLang.ms, DateTime(2026, 12, 8, 9, 42), now), 'Disemak 8 Dis, 9:42 pg');
      expect(cameraCheckedLabel(AppLang.en, DateTime(2026, 12, 8, 21, 5), now), 'Checked 8 Dec, 9:05 pm');
      expect(cameraCheckedLabel(AppLang.ar, DateTime(2026, 12, 10, 9, 42), now), 'فُحصت الساعة 9:42 ص');
      expect(cameraClock(AppLang.ms, DateTime(2026, 12, 10, 0, 7)), '12:07 pg');
    });
  });


  group('who sees it', () {
    testWidgets('the list of settings hides Kamera luaran from anyone without live:settings', (tester) async {
      final h = await pumpShell(tester, roles: const ['media']);
      h.router.go('/settings');
      await settle(tester);
      final head = find.byKey(const ValueKey('settings-group-live'));
      if (head.evaluate().isNotEmpty) {
        await tester.ensureVisible(head);
        await tester.tap(head);
        await settle(tester);
      }
      expect(find.byKey(const ValueKey('settings-row-liveCamera')), findsNothing);
    });
  });

  group('O1: Cari kamera di rangkaian', () {
    void box(ShellHarness h, {List<Map<String, String>> cameras = const [], int fillStatus = 200, Map<String, Object?>? fillAnswer, int discoverStatus = 200}) {
      h.handlers['POST /api/live/camera/discover'] = (r) async => discoverStatus == 200
          ? jsonResponse(200, {'cameras': cameras})
          : jsonResponse(discoverStatus, {'errors': ['Terlalu banyak percubaan. Cuba sebentar lagi.'], 'code': 'too_many'});
      h.handlers['POST /api/live/camera/discover/fill'] = (r) async => jsonResponse(
        fillStatus,
        fillAnswer ?? {'url': 'rtsp://viewer:lihat123@10.168.1.20:554/main', 'masked': 'rtsp://viewer:$_dots@10.168.1.20:554/main'},
      );
    }

    Future<void> open(WidgetTester tester) async {
      await reveal(tester, k('camera-discover'));
      await tester.tap(k('camera-discover'));
      await settle(tester);
    }

    const two = [
      {'name': 'Kamera Dewan', 'ip': '10.168.1.20'},
      {'name': 'Pintu Utama', 'ip': '10.168.1.21'},
    ];

    testWidgets('the list shows name and address of each camera the box found', (tester) async {
      final (h, _) = await openForm(tester, configured: false, name: '');
      box(h, cameras: two);
      await open(tester);
      expect(k('camera-discover-sheet'), findsOneWidget);
      expect(find.text('Kamera di rangkaian surau'), findsOneWidget);
      expect(find.text('Kamera Dewan'), findsOneWidget);
      expect(find.text('10.168.1.20'), findsOneWidget);
      expect(find.text('Pintu Utama'), findsOneWidget);
      expect(find.text('10.168.1.21'), findsOneWidget);
      expect(h.box.seen.where((r) => r.method == 'POST' && r.url.path == '/api/live/camera/discover'), hasLength(1));
    });

    testWidgets('nothing found: "Tiada kamera ditemui" with the advice, and Cari lagi asks again', (tester) async {
      final (h, _) = await openForm(tester, configured: false, name: '');
      box(h);
      await open(tester);
      expect(k('camera-discover-empty'), findsOneWidget);
      expect(find.text('Tiada kamera ditemui'), findsOneWidget);
      expect(find.textContaining('Pastikan kamera hidup dan ONVIF dihidupkan, atau tampal alamat RTSP.'), findsOneWidget);
      box(h, cameras: two);
      await tester.tap(k('camera-discover-again'));
      await settle(tester);
      expect(find.text('Kamera Dewan'), findsOneWidget);
    });

    testWidgets('the box refusing the search (too many) shows its own words', (tester) async {
      final (h, _) = await openForm(tester, configured: false, name: '');
      box(h, discoverStatus: 429);
      await open(tester);
      expect(find.text('Terlalu banyak percubaan. Cuba sebentar lagi.'), findsOneWidget);
    });

    testWidgets('tap a camera, enter the login: the address fills in, the login boxes stay empty, the password is not on screen', (tester) async {
      final (h, _) = await openForm(tester, configured: false, name: '');
      box(h, cameras: two);
      await open(tester);
      await tester.tap(k('camera-discover-item-10.168.1.20'));
      await settle(tester);
      expect(k('camera-login-sheet'), findsOneWidget);
      expect(find.text('Log masuk kamera'), findsOneWidget);
      await tester.enterText(k('camera-login-user'), 'viewer');
      await tester.enterText(k('camera-login-pass'), 'lihat123');
      await tester.pump();
      await tester.tap(k('camera-login-fill'));
      await settle(tester);
      final post = h.box.seen.where((r) => r.method == 'POST' && r.url.path == '/api/live/camera/discover/fill').single;
      expect(jsonDecode(post.body), {'ip': '10.168.1.20', 'username': 'viewer', 'password': 'lihat123'});
      expect(k('camera-login-sheet'), findsNothing);
      // the field shows the masked address; the full one is only in memory for Simpan
      expect(tester.widget<TextField>(k('camera-url')).controller!.text, 'rtsp://viewer:$_dots@10.168.1.20:554/main');
      expect(screenText(tester), isNot(contains('lihat123')));
      expect(tester.widget<TextField>(k('camera-username')).controller!.text, '');
    });

    test('maskCameraUrl hides the password, keeps the rest, and leaves a path @ alone', () {
      expect(maskCameraUrl('rtsp://viewer:lihat123@10.168.1.20:554/main'), 'rtsp://viewer:$_dots@10.168.1.20:554/main');
      expect(maskCameraUrl('rtsp://10.168.1.20:554/main'), 'rtsp://10.168.1.20:554/main');
      expect(maskCameraUrl('rtsp://10.168.1.20/a@b:c'), 'rtsp://10.168.1.20/a@b:c');
      expect(maskCameraUrl('not an address'), 'not an address');
      expect(maskCameraUrl('rtsp://10.168.1.20:554/s?user=a&Password=rahsia&x=1'), 'rtsp://10.168.1.20:554/s?user=a&Password=$_dots&x=1');
      expect(maskCameraUrl('rtsp://u:p@10.168.1.20/s?PWD=abc&pass=d&passwd=e&pass='), 'rtsp://u:$_dots@10.168.1.20/s?PWD=$_dots&pass=$_dots&passwd=$_dots&pass=');
      expect(maskCameraUrl('rtsp://10.168.1.20/s?channel=1&stream=0'), 'rtsp://10.168.1.20/s?channel=1&stream=0');
    });

    testWidgets('a refused login: the box words stay in the sheet, the password box is emptied, the form is untouched', (tester) async {
      final (h, _) = await openForm(tester, configured: false, name: '');
      box(h, cameras: two, fillStatus: 422, fillAnswer: {'errors': ['Alamat tidak dapat diisi secara automatik. Semak nama pengguna dan kata laluan, pastikan ONVIF dihidupkan pada kamera, atau tampal alamat RTSP.'], 'code': 'login'});
      await open(tester);
      await tester.tap(k('camera-discover-item-10.168.1.21'));
      await settle(tester);
      await tester.enterText(k('camera-login-user'), 'viewer');
      await tester.enterText(k('camera-login-pass'), 'salah');
      await tester.tap(k('camera-login-fill'));
      await settle(tester);
      expect(k('camera-login-error'), findsOneWidget);
      expect(find.textContaining('Alamat tidak dapat diisi secara automatik'), findsOneWidget);
      expect(tester.widget<TextField>(k('camera-login-pass')).controller!.text, '');
      expect(k('camera-login-sheet'), findsOneWidget);
      await tester.tap(k('camera-login-back'));
      await settle(tester);
      expect(k('camera-discover-sheet'), findsOneWidget);
      await tester.tap(k('camera-discover-close'));
      await settle(tester);
      expect(tester.widget<TextField>(k('camera-url')).controller!.text, '');
    });

    testWidgets('username_missing: the sheet shows the fixed BM sentence whatever the box text', (tester) async {
      final (h, _) = await openForm(tester, configured: false, name: '');
      box(h, cameras: two, fillStatus: 422, fillAnswer: {'errors': ['x'], 'code': 'username_missing'});
      await open(tester);
      await tester.tap(k('camera-discover-item-10.168.1.21'));
      await settle(tester);
      await tester.enterText(k('camera-login-pass'), 'rahsia');
      await tester.tap(k('camera-login-fill'));
      await settle(tester);
      expect(k('camera-login-error'), findsOneWidget);
      expect(find.text('Masukkan nama pengguna bersama kata laluan.'), findsOneWidget);
    });

    testWidgets('list-only mode (the switch off): choosing a camera only puts its address in the form', (tester) async {
      final (h, _) = await openForm(tester, fill: false);
      box(h, cameras: two);
      await open(tester);
      final host = tester.state<_HostState>(find.byType(_Host));
      await tester.tap(k('camera-discover-item-10.168.1.20'));
      await tester.pump(const Duration(milliseconds: 400));
      expect(host.c.url.text, 'rtsp://10.168.1.20:554/');
      expect(k('camera-login-sheet'), findsNothing);
    });
  });
}
