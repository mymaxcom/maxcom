// Semakan rangkaian, the line for the way to the cloud: tried for real, straight from this device first, then through
// the box the app is signed in to.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/box/box_client.dart' show SessionDto, SessionUser;
import 'package:surau_app/features/public_items/providers.dart' show webPageProvider;
import 'package:surau_app/features/setup/network_check_sheet.dart';

import '../fakes.dart' show jsonResponse;
import '../shell/harness.dart';

final Uri _cloud = Uri.parse('https://api.mymaxcom.my');

/// Opens the sheet on a linked box. [direct]: the cloud's answer to this device; [box]: the box's, for the relayed read.
Future<ShellHarness> _open(WidgetTester tester, {required RouteHandler direct, RouteHandler? box, bool web = true, bool linked = true}) async {
  final h = await pumpShell(tester, roles: const ['admin'], overrides: [webPageProvider.overrideWithValue(web)]);
  final enrolled = h.container.read(enrolledBoxProvider)!;
  if (linked) await h.container.read(enrolledBoxProvider.notifier).learnCloud(_cloud.origin);
  h.container.read(sessionProvider.notifier).set(
    const SessionDto(token: 'box-token', expiresAt: '', user: SessionUser(id: 'u1', name: 'Ustaz Ali', roles: ['admin']))
        .issuedBy(enrolled.box, SessionDto.viaBox),
  );
  await settle(tester);
  h.handlers['GET /api/health'] = (r) async => r.url.host == _cloud.host ? direct(r) : jsonResponse(200, h.health);
  h.handlers['GET /api/public-posts'] = (r) async {
    expect(r.url.host, enrolled.box.host);
    return box!(r);
  };
  unawaited(showNetworkCheck(tester.element(find.byType(Scaffold).first)));
  await settle(tester);
  return h;
}

Future<http.Response> _refused(http.Request r) async => throw http.ClientException('XMLHttpRequest error');
RouteHandler _says(int status, [String? code]) => (r) async => jsonResponse(status, {'code': ?code});

String _way(WidgetTester tester) => tester
    .widget<Text>(find.descendant(of: find.byKey(const ValueKey('net-way')), matching: find.byType(Text)))
    .data!;
bool _good(WidgetTester tester) => find
    .descendant(of: find.byKey(const ValueKey('net-way')), matching: find.byIcon(Icons.check_circle_outline_rounded))
    .evaluate()
    .isNotEmpty;

Future<void> _close(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox());
  await tester.pump(const Duration(seconds: 20));
}

void main() {
  testWidgets('straight to the cloud, also while it sleeps', (tester) async {
    for (final status in [200, 503]) {
      await _open(tester, direct: _says(status));
      expect(_way(tester), 'Peranti ini dapat menghubungi awan MAXCOM terus');
      expect(_good(tester), isTrue);
      await _close(tester);
    }
  });

  testWidgets('a web page the cloud does not take: through the box, for real', (tester) async {
    await _open(tester, direct: _refused, box: _says(200));
    expect(_way(tester), 'Peranti ini menghubungi awan MAXCOM melalui Box');
    expect(_good(tester), isTrue);
    await _close(tester);
  });

  testWidgets('no way: each with its own reason', (tester) async {
    for (final (answer, words) in [
      (_says(404, 'cloud_old'), 'Awan MAXCOM perlu dikemas kini'),
      (_says(503, 'offline'), 'Awan MAXCOM tidak dapat dihubungi'),
      (_says(403, 'clock'), 'Jam MAXCOM tidak tepat. Betulkan jam dan cuba lagi.'),
      (_says(404, 'cloud_only'), 'Peranti ini tidak dapat menghubungi awan MAXCOM terus. Guna aplikasi Android MAXCOM buat sementara.'),
    ]) {
      await _open(tester, direct: _refused, box: answer);
      expect(_way(tester), words);
      expect(_good(tester), isFalse);
      await _close(tester);
    }
    await _open(tester, direct: _refused, box: _says(500), web: false);
    expect(_way(tester), 'Peranti ini tidak dapat menghubungi awan MAXCOM terus');
    await _close(tester);
  });

  testWidgets('an account without the right to try it, and a Box that is not linked, are said as such', (tester) async {
    for (final web in [true, false]) {
      await _open(tester, direct: _refused, box: _says(403, 'forbidden'), web: web);
      expect(_way(tester), 'Akaun ini tidak boleh menguji sambungan melalui Box');
      expect(find.descendant(of: find.byKey(const ValueKey('net-way')), matching: find.byIcon(Icons.remove_circle_outline_rounded)), findsOneWidget);
      await _close(tester);
    }
    await _open(tester, direct: _refused, box: _says(409, 'cloud_not_linked'));
    expect(_way(tester), 'Surau ini belum dipautkan ke awan MAXCOM');
    expect(_good(tester), isFalse);
    await _close(tester);
  });

  testWidgets('not linked: no such line', (tester) async {
    await _open(tester, direct: _refused, linked: false);
    expect(find.byKey(const ValueKey('net-way')), findsNothing);
    await _close(tester);
  });
}
