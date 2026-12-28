// The way into the timetable import from the lecture list: the button beside "Tambah kuliah", the records link, and
// the strips for a timetable being read or waiting for its check.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../shell/harness.dart';
import 'flow_fakes.dart';

const String _list = '/content/kuliah';

void main() {
  testWidgets('the list shows Import jadual beside Tambah kuliah and the records link', (tester) async {
    await pumpKi(tester, at: _list);
    expect(find.byKey(const ValueKey('kimp-entry-button')), findsOneWidget);
    expect(find.text('Import jadual'), findsOneWidget);
    expect(find.text('Gambar atau PDF jadual bulanan, dibaca secara automatik'), findsOneWidget);
    expect(find.byKey(const ValueKey('content-add')), findsOneWidget);
    expect(find.text('Rekod import'), findsOneWidget);
    expect(find.byKey(const ValueKey('kimp-strip-reading')), findsNothing);
    expect(find.byKey(const ValueKey('kimp-strip-ready')), findsNothing);
  });

  testWidgets('Import jadual opens the pick screen and the link opens the records', (tester) async {
    final (h, _, _) = await pumpKi(tester, at: _list);
    await tester.tap(find.byKey(const ValueKey('kimp-entry-button')));
    await settle(tester);
    expect(h.location, '/content/kuliah/import');
    h.router.go(_list);
    await settle(tester);
    await tester.tap(find.byKey(const ValueKey('kimp-records-link')));
    await settle(tester);
    expect(h.location, '/content/kuliah/imports');
  });

  testWidgets('Tambah kuliah still opens the new lecture form', (tester) async {
    final (h, _, _) = await pumpKi(tester, at: _list);
    await tester.tap(find.byKey(const ValueKey('content-add')));
    await settle(tester);
    expect(h.location, '/content/kuliah/new');
  });

  testWidgets('the button is absent for a role without assets:write', (tester) async {
    // The committee role may read content but write neither content nor pictures.
    await pumpKi(tester, at: _list, roles: const ['ajk']);
    expect(find.byKey(const ValueKey('kimp-entry-button')), findsNothing);
    expect(find.byKey(const ValueKey('kimp-records-link')), findsNothing);
    expect(find.text('Import jadual'), findsNothing);
  });

  testWidgets('the button is absent on the other kinds of content', (tester) async {
    await pumpKi(tester, at: '/content/pengumuman');
    expect(find.byKey(const ValueKey('kimp-entry-button')), findsNothing);
    expect(find.byKey(const ValueKey('content-add')), findsOneWidget);
  });

  testWidgets('a timetable being read shows the strip, and it opens the job', (tester) async {
    final job = kiJob(status: 'reading', file: 'jadual-disember.jpg');
    final (h, _, _) = await pumpKi(tester, at: _list, listState: kiState(active: job));
    expect(find.byKey(const ValueKey('kimp-strip-reading')), findsOneWidget);
    expect(find.text('Jadual sedang dibaca'), findsOneWidget);
    expect(find.textContaining('jadual-disember.jpg, dihantar'), findsOneWidget);
    expect(find.byKey(const ValueKey('kimp-strip-ready')), findsNothing);
    await tester.tap(find.byKey(const ValueKey('kimp-strip-reading')));
    await settle(tester);
    expect(h.location, '/content/kuliah/import/$kJobId');
  });

  testWidgets('a timetable waiting for its check shows the gold strip, and it opens the review', (tester) async {
    final job = kiJob(status: 'ready', stage: 'done', file: 'jadual-disember.jpg', rows: 3);
    final (h, _, _) = await pumpKi(tester, at: _list, listState: kiState(ready: job));
    expect(find.byKey(const ValueKey('kimp-strip-ready')), findsOneWidget);
    expect(find.text('Jadual sudah dibaca'), findsOneWidget);
    expect(find.textContaining('3 baris menunggu semakan'), findsOneWidget);
    expect(find.text('Semak sekarang'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('kimp-strip-ready-open')));
    await settle(tester);
    expect(h.location, '/content/kuliah/import/$kJobId/review');
  });

  testWidgets('a waiting timetable without its draft still shows the strip with the count and opens the review', (tester) async {
    final job = kiJob(status: 'ready', stage: 'done', file: 'jadual-disember.jpg', rows: 5, countOnly: true);
    expect(job.draft, isNull);
    final (h, _, _) = await pumpKi(tester, at: _list, listState: kiState(ready: job));
    expect(find.byKey(const ValueKey('kimp-strip-ready')), findsOneWidget);
    expect(find.textContaining('5 baris menunggu semakan'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('kimp-strip-ready-open')));
    await settle(tester);
    expect(h.location, '/content/kuliah/import/$kJobId/review');
  });

  testWidgets('no strip while there is nothing to show; the way in stays', (tester) async {
    await pumpKi(tester, at: _list, listState: null);
    expect(find.byKey(const ValueKey('kimp-strip-reading')), findsNothing);
    expect(find.byKey(const ValueKey('kimp-strip-ready')), findsNothing);
    expect(find.byKey(const ValueKey('kimp-entry-button')), findsOneWidget);
  });
}
