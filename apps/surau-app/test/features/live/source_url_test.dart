// The Dart twin of core's `srtUrlError` gives the same verdict as the box for every shared vector
// (apps/box-server reads test/fixtures/vectors/source-url-vectors.json too), so the two cannot drift apart.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/features/labels_src.dart';
import 'package:surau_app/features/live/source_url.dart';
import 'package:surau_app/l10n/s_lookup.dart';

void main() {
  final vectors = (jsonDecode(File('test/fixtures/vectors/source-url-vectors.json').readAsStringSync()) as List)
      .cast<Map<String, dynamic>>();

  test('the shared file has the vectors the box reads', () {
    expect(vectors.length, greaterThan(60));
  });

  for (final v in vectors) {
    test('${v['name']}', () {
      var url = v['url'] as String;
      final repeat = v['repeat'];
      if (repeat is Map) url += (repeat['char'] as String) * (repeat['times'] as int);
      final ips = [for (final i in (v['boxIps'] as List? ?? const [])) i as String];
      final reason = srtAddressReason(url, boxIps: ips);
      expect(reason == null, v['ok'], reason: 'reason: $reason for $url');
    });
  }

  test('a refusal has words in every language', () {
    for (final l in AppLang.values) {
      final s = sFor(l);
      for (final r in ['empty', 'not_srt', 'login', 'path', 'bad_query', 'not_private', 'not_ipv4', 'is_box', 'bad_port']) {
        expect(srtReasonText(s, l, r).trim(), isNotEmpty);
      }
    }
    expect(srtReasonText(sFor(AppLang.ms), AppLang.ms, 'login'), srcSrtBad(AppLang.ms));
  });
}
