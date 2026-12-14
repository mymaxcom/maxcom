// The `capability` block of the signed-in health (2026.12.1, box capability levels): what the app reads of it, and that an
// older box, an unknown level or an unknown reason code never breaks the answer.

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/box/wire.dart';

Map<String, dynamic> _health([Object? capability = _absent]) => {
  'ok': true,
  'version': 17,
  if (!identical(capability, _absent)) 'capability': capability,
};

const Object _absent = Object();

Map<String, dynamic> _trial({String outcome = 'done', String encoder = 'libx264'}) => {
  'outcome': outcome,
  'encoder': encoder,
  'seconds': 10,
  'framesIn': 250,
  'framesOut': 250,
  'longestGapMs': 56,
  'loopDelayP99Ms': 22.4,
  'healthWorstMs': null,
  'freeMemoryMinBytes': 8584000000,
  'elapsedMs': 10400,
};

void main() {
  test('an older box sends no capability: nothing is known and nothing fails', () {
    final h = HealthDto.fromJson(_health());
    expect(h.capability, isNull);
  });

  test('the full block of a box at the surau', () {
    final h = HealthDto.fromJson(
      _health({
        'level': 'reencode',
        'refused': [
          {'level': 'pip', 'reason': 'box_slow'},
        ],
        'measuredAt': '2026-12-09T05:23:30.883Z',
        'limit': null,
        'unreliable': false,
        'measuring': null,
        'numbers': {'reencode': _trial(), 'pip': _trial(outcome: 'timeout', encoder: 'h264_qsv')},
        'facts': {'processors': 12, 'memoryMb': 20151, 'hardwareEncoder': 'h264_qsv'},
      }),
    );
    final c = h.capability!;
    expect(c.level, 'reencode');
    expect(c.refused.map((r) => (r.level, r.reason)), [('pip', 'box_slow')]);
    expect(c.measuredAt, DateTime.utc(2026, 12, 9, 5, 23, 30, 883));
    expect(c.limit, isNull);
    expect(c.unreliable, isFalse);
    expect(c.measuring, isNull);
    expect(c.reported, isFalse);
    expect(c.facts!.processors, 12);
    expect(c.facts!.memoryMb, 20151);
    expect(c.facts!.hardwareEncoder, 'h264_qsv');
    expect(c.reencodeTrial!.outcome, 'done');
    expect(c.reencodeTrial!.framesOut, 250);
    expect(c.reencodeTrial!.loopDelayP99Ms, 22.4);
    expect(c.reencodeTrial!.healthWorstMs, isNull);
    expect(c.pipTrial!.outcome, 'timeout');
    expect(c.hasNumbers, isTrue);
  });

  test('the cloud only says the level the Box reported', () {
    final h = HealthDto.fromJson(
      _health({
        'level': 'pip',
        'refused': <Object>[],
        'measuredAt': null,
        'limit': null,
        'unreliable': false,
        'measuring': null,
        'numbers': null,
        'facts': null,
        'reported': true,
      }),
    );
    final c = h.capability!;
    expect(c.level, 'pip');
    expect(c.reported, isTrue);
    expect(c.refused, isEmpty);
    expect(c.measuredAt, isNull);
    expect(c.hasNumbers, isFalse);
  });

  test('the admin limit, the unreliable mark and a running measurement are read', () {
    final c = HealthDto.fromJson(
      _health({
        'level': 'basic',
        'refused': [
          {'level': 'reencode', 'reason': 'limited_by_admin'},
          {'level': 'pip', 'reason': 'limited_by_admin'},
        ],
        'measuredAt': '2026-12-09T05:23:30.000Z',
        'limit': 'basic',
        'unreliable': true,
        'measuring': 'queued',
      }),
    ).capability!;
    expect(c.limit, 'basic');
    expect(c.unreliable, isTrue);
    expect(c.measuring, 'queued');
    expect(c.measuredLevel, 'pip', reason: 'the limit lowers the level; what was measured is above it');
  });

  test('the measured level is the level itself when nothing lowered it', () {
    final c = HealthDto.fromJson(
      _health({
        'level': 'reencode',
        'refused': [
          {'level': 'pip', 'reason': 'box_slow'},
        ],
      }),
    ).capability!;
    expect(c.measuredLevel, 'reencode');
  });

  test('an unknown level of the box means nothing is shown, and never an error', () {
    expect(HealthDto.fromJson(_health({'level': 'quad', 'refused': <Object>[]})).capability, isNull);
    expect(HealthDto.fromJson(_health({'refused': <Object>[]})).capability, isNull);
    expect(HealthDto.fromJson(_health('basic')).capability, isNull);
    expect(HealthDto.fromJson(_health(<Object>[])).capability, isNull);
  });

  test('an unknown reason, level, limit or measuring word is carried or dropped without a crash', () {
    final c = HealthDto.fromJson(
      _health({
        'level': 'basic',
        'refused': [
          {'level': 'reencode', 'reason': 'from_the_future'},
          {'level': 'quad', 'reason': 'box_slow'},
          {'level': 'pip'},
          'junk',
          {'level': 'pip', 'reason': 'box_slow'},
        ],
        'measuredAt': 'not a time',
        'limit': 'quad',
        'measuring': 'dreaming',
        'numbers': {'reencode': 'x', 'pip': <Object>[]},
        'facts': {'processors': 'many'},
      }),
    ).capability!;
    expect(c.level, 'basic');
    expect(c.refused.map((r) => (r.level, r.reason)), [('reencode', 'from_the_future'), ('pip', 'box_slow')]);
    expect(c.measuredAt, isNull);
    expect(c.limit, isNull);
    expect(c.measuring, isNull);
    expect(c.reencodeTrial, isNull);
    expect(c.pipTrial, isNull);
    expect(c.facts, isNull);
    expect(c.hasNumbers, isFalse);
  });

  test('picture.pipReason keeps a capability code and still reads the two older ones', () {
    LivePictureDto? pic(String? reason) => LivePictureDto.maybe({
      'main': {'ref': 'phone', 'name': 'Telefon', 'state': 'received'},
      'canPip': false,
      'pipReason': ?reason,
    });
    expect(pic('box_slow')!.pipReason, 'box_slow');
    expect(pic('android')!.pipReason, 'android');
    expect(pic('encoder')!.pipReason, 'encoder');
    expect(pic(null)!.pipReason, isNull);
  });
}
