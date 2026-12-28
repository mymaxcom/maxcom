// Route guard and menu rules, pure: no box, no widgets.

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/guards.dart';
import 'package:surau_app/app/router.dart';
import 'package:surau_app/features/shell/menu.dart';
import 'package:surau_app/features/shell/permissions.dart';
import 'package:surau_app/l10n/generated/s_ms.dart';
import 'package:surau_app/ops/ops_build.dart';

GuardResult run(
  String location, {
  bool enrolled = true,
  bool unlocked = true,
  Set<String> roles = const {'ajk'},
  FeatureFlags features = FeatureFlags.defaults,
}) => guard(
  GuardInput(
    location: location,
    enrolled: enrolled,
    unlocked: unlocked,
    roles: roles,
    features: features,
  ),
);

List<String> labels(Set<String> roles, [FeatureFlags f = FeatureFlags.defaults]) {
  final s = SMs();
  return menuFor(roles, f).map((i) => i.label(s)).toList();
}

void main() {
  group('guard', () {
    test('no enrolled box: everything goes to /enrol', () {
      expect(run('/', enrolled: false).redirect, AppRoutes.enrol);
      expect(run('/unlock', enrolled: false).redirect, AppRoutes.enrol);
      expect(run('/settings/clock', enrolled: false).redirect, AppRoutes.enrol);
      expect(run('/enrol', enrolled: false).redirect, isNull);
    });

    test('a phone with no surau may open the setup and recovery pages; an enrolled app may not', () {
      expect(run('/setup', enrolled: false).redirect, isNull);
      expect(run('/recovery', enrolled: false).redirect, isNull);
      expect(run('/setup', unlocked: false).redirect, AppRoutes.unlock);
      expect(run('/recovery', unlocked: false).redirect, AppRoutes.unlock);
      expect(run('/setup').redirect, AppRoutes.dashboard);
      expect(run('/recovery').redirect, AppRoutes.dashboard);
      // everything else still goes to /enrol
      expect(run('/scan', enrolled: false).redirect, AppRoutes.enrol);
    });

    test('/scan is open to every signed-in role', () {
      for (final roles in [
        {'ajk'},
        {'media'},
        {'admin'},
      ]) {
        expect(run('/scan', roles: roles).redirect, isNull, reason: roles.toString());
      }
    });

    test('enrolled, no session: everything goes to /unlock', () {
      expect(run('/', unlocked: false).redirect, AppRoutes.unlock);
      expect(
        run('/content', unlocked: false).redirect,
        '${AppRoutes.unlock}?from=%2Fcontent',
      );
      expect(run('/unlock', unlocked: false).redirect, isNull);
      expect(run('/enrol', unlocked: false).redirect, AppRoutes.unlock,
          reason: 'an enrolled app never shows the enrol form');
    });

    test('[A9] a session that ends keeps the page: unlock remembers it and '
        'returns there, never to the dashboard', () {
      final out = run('/finance/laporan', unlocked: false);
      expect(out.redirect, '/unlock?from=%2Ffinance%2Flaporan');
      expect(
        run(out.redirect!, unlocked: true).redirect,
        '/finance/laporan',
        reason: 'unlocked at the door with a remembered page',
      );
      expect(
        run('/unlock?from=%2Ffinance%2Flaporan%3Fmonth%3D2026-10',
            unlocked: true, roles: {'admin'}).redirect,
        '/finance/laporan?month=2026-10',
      );
      // The dashboard itself needs no memory; nor does a bare door.
      expect(run('/', unlocked: false).redirect, AppRoutes.unlock);
      expect(run('/unlock').redirect, AppRoutes.dashboard);
    });

    test('[A9] a remembered page is only an in-app path', () {
      for (final bad in [
        'https://evil.example/x',
        '//evil.example/x',
        '/unlock',
        '/enrol',
        '/setup',
        'finance',
        '',
      ]) {
        expect(
          run('/unlock?from=${Uri.encodeQueryComponent(bad)}').redirect,
          AppRoutes.dashboard,
          reason: bad,
        );
      }
      expect(returnPathOf('/unlock?from=%2Fusers'), '/users');
      expect(returnPathOf('/unlock'), isNull);
    });

    test('unlocked: the doors lead home', () {
      expect(run('/unlock').redirect, AppRoutes.dashboard);
      expect(run('/enrol').redirect, AppRoutes.dashboard);
      expect(run('/').redirect, isNull);
    });

    test('a page the roles do not allow goes home with the notice', () {
      final r = run('/users', roles: {'ajk'});
      expect(r.redirect, AppRoutes.dashboard);
      expect(r.forbidden, isTrue);
      expect(run('/users', roles: {'admin'}).redirect, isNull);
      expect(run('/users', roles: {'ajk', 'admin'}).redirect, isNull, reason: 'union');
      expect(run('/audit?x=1', roles: {'media'}).forbidden, isTrue);
      expect(run('/settings/clock', roles: {'ajk'}).redirect, isNull);
      expect(run('/prayer-data', roles: {'treasurer'}).forbidden, isTrue);
      expect(run('/this-device', roles: {'ajk'}).redirect, isNull);
    });

    test('public build: the MAXCOM system pages are refused for everyone, even a superadmin session', () {
      for (final p in ['/settings/system', '/settings/cloudSync', '/settings/dataSources', '/settings/system?x=1']) {
        for (final roles in [
          {'admin'},
          {'ajk'},
          {'superadmin'},
          {'admin', 'superadmin'},
        ]) {
          expect(run(p, roles: roles).forbidden, isTrue, reason: '$p $roles');
        }
      }
      expect(run('/settings/clock', roles: {'admin'}).redirect, isNull);
    }, skip: kOpsBuild);

    test('ops build: the MAXCOM system pages need system:read: an admin is sent home, the Pentadbir MAXCOM may open them', () {
      for (final p in ['/settings/system', '/settings/cloudSync', '/settings/dataSources', '/settings/system?x=1']) {
        expect(run(p, roles: {'admin'}).forbidden, isTrue, reason: p);
        expect(run(p, roles: {'ajk'}).forbidden, isTrue, reason: p);
        expect(run(p, roles: {'superadmin'}).redirect, isNull, reason: p);
        expect(run(p, roles: {'admin', 'superadmin'}).redirect, isNull, reason: p);
      }
      // an ordinary settings page is unchanged
      expect(run('/settings/clock', roles: {'admin'}).redirect, isNull);
      expect(run('/settings/clock', roles: {'superadmin'}).redirect, isNull);
    }, skip: !kOpsBuild);

    test('feature-gated pages need the switch on', () {
      expect(run('/finance', roles: {'treasurer'}).forbidden, isTrue);
      final financeOn = FeatureFlags.defaults.copyWith({'finance': true});
      expect(run('/finance', roles: {'treasurer'}, features: financeOn).redirect, isNull);
      expect(run('/finance', roles: {'media'}, features: financeOn).forbidden, isTrue);

      expect(run('/live', roles: {'live'}).redirect, isNull, reason: 'liveOnKiosk default on');
      final liveOff = FeatureFlags.defaults.copyWith({
        'liveOnKiosk': false,
        'liveYoutube': false,
      });
      // Siaran langsung is where the live settings live now: its holder of `live:settings` still opens the page with
      // the kiosk switch off (the switch is one of them); a role without live:control never does.
      expect(run('/live', roles: {'live'}, features: liveOff).redirect, isNull);
      expect(run('/live', roles: {'media'}, features: liveOff).forbidden, isTrue);
      final youtubeOnly = liveOff.copyWith({'liveYoutube': true});
      expect(run('/live', roles: {'live'}, features: youtubeOnly).redirect, isNull);
      final kioskOnly = liveOff.copyWith({'liveOnKiosk': true});
      expect(run('/live', roles: {'live'}, features: kioskOnly).redirect, isNull);

      expect(run('/jemaah', roles: {'admin'}).forbidden, isTrue);
      // jemaahPage is hidden (planned): off whatever is stored, so the route stays closed.
      final jemaahOn = FeatureFlags.defaults.copyWith({'jemaahPage': true});
      expect(run('/jemaah', roles: {'ajk'}, features: jemaahOn).forbidden, isTrue);
    });

    test('the finance settings pages follow their permission', () {
      final on = FeatureFlags.defaults.copyWith({'finance': true});
      // /finance/tabung needs settings:write; the treasurer and AJK lack it.
      expect(run('/finance/tabung', roles: {'admin'}, features: on).redirect, isNull);
      expect(run('/finance/tabung', roles: {'superadmin'}, features: on).redirect, isNull);
      expect(run('/finance/tabung', roles: {'treasurer'}, features: on).forbidden, isTrue);
      expect(run('/finance/tabung', roles: {'ajk'}, features: on).forbidden, isTrue);
      expect(routeAllowed('/finance/tabung', {'ajk'}, on), isFalse);
      // /finance/setup needs finance:write: the treasurer keys the opening balances.
      expect(run('/finance/setup', roles: {'treasurer'}, features: on).redirect, isNull);
      expect(run('/finance/setup', roles: {'admin'}, features: on).redirect, isNull);
      expect(run('/finance/setup', roles: {'ajk'}, features: on).forbidden, isTrue);
      // Reading the report is finance:read, the audit trail finance:write.
      expect(run('/finance/laporan', roles: {'ajk'}, features: on).redirect, isNull);
      expect(run('/finance/audit', roles: {'treasurer'}, features: on).redirect, isNull);
      expect(run('/finance/audit', roles: {'ajk'}, features: on).forbidden, isTrue);
      // None of them while the module is off.
      expect(run('/finance/setup', roles: {'admin'}).forbidden, isTrue);
    });

    test('an unknown path is refused', () {
      expect(run('/nothing', roles: {'admin'}).forbidden, isTrue);
    });
  });

  group('menu', () {
    test('an AJK sees exactly Papan pemuka, Kandungan, Konfigurasi', () {
      expect(labels({'ajk'}), ['Papan pemuka', 'Kandungan', 'Konfigurasi']);
    });

    test('a treasurer gets Kewangan once finance is on', () {
      expect(labels({'treasurer'}), ['Papan pemuka', 'Kandungan', 'Konfigurasi']);
      expect(
        labels({'treasurer'}, FeatureFlags.defaults.copyWith({'finance': true})),
        ['Papan pemuka', 'Kewangan', 'Kandungan', 'Konfigurasi'],
      );
    });

    test('an admin sees all but the switched-off features', () {
      final off = FeatureFlags.defaults.copyWith({
        'finance': false,
        'liveOnKiosk': false,
        'liveYoutube': false,
        // on by the registry default (B2): switched off here like the others
        'youtubeCatchUp': false,
      });
      expect(labels({'admin'}, off), [
        'Papan pemuka',
        'Kandungan',
        'Konfigurasi',
        'Pengguna & peranti',
        'Log perubahan',
        'Siaran langsung', // still there with the kiosk switch off: the live settings are on that page
        'WEB API',
      ]);
      final allOn = FeatureFlags.defaults.copyWith({
        'finance': true,
        'jemaahPage': true,
      });
      // jemaahPage stored on is still no menu entry: it is hidden from Tetapan, so it counts as off.
      expect(labels({'admin'}, allOn), [
        'Papan pemuka',
        'Kewangan',
        'Kandungan',
        'Konfigurasi',
        'Pengguna & peranti',
        'Log perubahan',
        'Siaran langsung',
        // the catch-up upload is on by the registry default (B2)
        'Muat naik YouTube',
        'WEB API',
      ]);
    });

    test('several roles show the union', () {
      expect(
        labels({'treasurer', 'media', 'live'}, FeatureFlags.defaults.copyWith({'finance': true, 'youtubeCatchUp': false})),
        ['Papan pemuka', 'Kewangan', 'Kandungan', 'Konfigurasi', 'Siaran langsung'],
      );
    });

    test('menu entries agree with the guard', () {
      for (final roles in [
        {'admin'},
        {'treasurer'},
        {'media'},
        {'ajk'},
      ]) {
        final f = FeatureFlags.defaults.copyWith({'finance': true, 'jemaahPage': true});
        for (final item in menuFor(roles, f)) {
          expect(run(item.route, roles: roles, features: f).redirect, isNull,
              reason: '${item.route} for $roles');
        }
      }
    });

    test('an entry matches its own page and its children only', () {
      final s = SMs();
      final items = menuFor({'admin'}, FeatureFlags.defaults);
      final settings = items.singleWhere((i) => i.label(s) == 'Konfigurasi');
      final home = items.first;
      expect(settings.matches('/settings'), isTrue);
      expect(settings.matches('/settings/clock'), isTrue);
      expect(settings.matches('/settingsx'), isFalse);
      expect(home.matches('/'), isTrue);
      expect(home.matches('/settings'), isFalse);
    });

    test('the live forms light Konfigurasi, not Siaran langsung', () {
      final s = SMs();
      final items = menuFor({'admin'}, FeatureFlags.defaults);
      final settings = items.singleWhere((i) => i.label(s) == 'Konfigurasi');
      final live = items.singleWhere((i) => i.label(s) == 'Siaran langsung');
      for (final p in ['/live/settings/audio', '/live/settings/liveYoutube']) {
        expect(settings.matches(p), isTrue, reason: p);
        expect(live.matches(p), isFalse, reason: p);
      }
      expect(live.matches('/live'), isTrue);
      expect(settings.matches('/live'), isFalse);
    });
  });
}
