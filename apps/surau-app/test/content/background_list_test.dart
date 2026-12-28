// The background picker's sorting rule: ticked pictures stay in the main
// grid, unused TV-shaped pictures (width / height >= 1.3, missing or bad
// sizes suitable) stay there too, and content pictures (plain id or
// adjusted object) and square or portrait ones go to the other pictures,
// in server order.

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/content/background_list.dart';
import 'package:surau_app/content/image_ref.dart';

String hexId(String c) => c * 64;

void main() {
  final speaker = hexId('a');
  final poster = hexId('b');
  final cover = hexId('c');
  final other = hexId('d');

  BackgroundPicture pic(String id, [num? w = 160, num? h = 90]) =>
      BackgroundPicture(id, width: w, height: h);

  test('a picture used by content is hidden from the main grid', () {
    final used = backgroundUsedIds({
      'penceramah': {
        'items': [
          {'id': 'p1', 'photoAssetId': speaker},
        ],
      },
    });
    final split = splitBackgrounds(
      listed: [pic(speaker), pic(other)],
      used: used,
      ticked: const {},
    );
    expect(split.main.map((p) => p.id), [other]);
    expect(split.others.map((p) => p.id), [speaker]);
  });

  test('an adjusted-object reference is read as the same picture', () {
    final used = backgroundUsedIds({
      'poster': {
        'items': [
          {
            'id': 'o1',
            'assetId': {
              'asset': poster,
              'crop': {'x': 0.1, 'y': 0.1, 'w': 0.8, 'h': 0.8},
              'rotate': 90,
            },
          },
        ],
      },
    });
    final split = splitBackgrounds(
      listed: [pic(poster), pic(other)],
      used: used,
      ticked: const {},
    );
    expect(split.main.map((p) => p.id), [other]);
    expect(split.others.map((p) => p.id), [poster]);
  });

  test('every content kind reads its own picture field; a wrong-shaped list uses nothing', () {
    final used = backgroundUsedIds({
      'penceramah': {
        'items': [
          {'photoAssetId': speaker},
        ],
      },
      'petugas': {
        'items': [
          {'photoAssetId': hexId('1')},
        ],
      },
      'kitab': {
        'items': [
          {'coverAssetId': hexId('2')},
        ],
      },
      'poster': {
        'items': [
          {'assetId': hexId('3')},
        ],
      },
      'programKhas': {
        'items': [
          {'assetId': hexId('4')},
        ],
      },
      'takwim': {
        'items': [
          {'assetId': hexId('5')},
        ],
      },
      'pengumuman': {
        'items': [
          {'pictureAssetId': hexId('6')},
        ],
      },
      'not-a-kind': {
        'items': [
          {'assetId': hexId('7')},
        ],
      },
      'kuliah': {
        'items': [
          {'assetId': hexId('8')},
        ],
      },
    });
    expect(used, {
      speaker,
      for (final c in ['1', '2', '3', '4', '5', '6']) hexId(c),
    });
    expect(
      backgroundUsedIds({
        'penceramah': {'items': 'nope'},
        'kitab': {'items': 42},
      }),
      isEmpty,
    );
  });

  test('square and portrait pictures are hidden; 16:9 and 4:3 are kept', () {
    final split = splitBackgrounds(
      listed: [
        pic(hexId('1'), 100, 100),
        pic(hexId('2'), 90, 160),
        pic(hexId('3'), 160, 90),
        pic(hexId('4'), 160, 120),
        pic(hexId('5'), 130, 100),
      ],
      used: const {},
      ticked: const {},
    );
    expect(split.main.map((p) => p.id), [hexId('3'), hexId('4'), hexId('5')]);
    expect(split.others.map((p) => p.id), [hexId('1'), hexId('2')]);
  });

  test('missing, non-number and non-positive sizes count as suitable', () {
    final split = splitBackgrounds(
      listed: [
        BackgroundPicture(hexId('1')),
        BackgroundPicture(hexId('2'), width: 'wide', height: 90),
        BackgroundPicture(hexId('3'), width: 160, height: null),
        BackgroundPicture(hexId('4'), width: 0, height: 90),
        BackgroundPicture(hexId('5'), width: 160, height: -1),
      ],
      used: const {},
      ticked: const {},
    );
    expect(split.main, hasLength(5));
    expect(split.others, isEmpty);
  });

  test('a ticked picture is always kept, whatever its use or shape', () {
    final split = splitBackgrounds(
      listed: [
        pic(speaker, 100, 100),
        pic(cover, 90, 160),
        pic(other),
      ],
      used: {speaker, cover},
      ticked: {speaker, cover},
    );
    expect(split.main.map((p) => p.id), [speaker, cover, other]);
    expect(split.others, isEmpty);
  });

  test('ImageRef.parse reads whole and whole-double rotations and ignores non-finite ones', () {
    ImageRef parse(Object? rotate) => ImageRef.parse({'asset': hexId('a'), 'rotate': rotate})!;
    expect(parse(90).rotate, 90);
    expect(parse(90.0).rotate, 90);
    for (final bad in [double.infinity, double.nan]) {
      late ImageRef parsed;
      expect(() => parsed = parse(bad), returnsNormally);
      expect(parsed.rotate, 0);
    }
  });

  test('both lists keep the server order', () {
    final ids = [for (var i = 0; i < 8; i++) hexId('$i')];
    final split = splitBackgrounds(
      listed: [
        pic(ids[0]),
        pic(ids[1], 100, 100),
        pic(ids[2], 160, 90),
        pic(ids[3], 90, 160),
        pic(ids[4], 160, 120),
        pic(ids[5], 100, 100),
        pic(ids[6], 16, 9),
        pic(ids[7], 90, 160),
      ],
      used: const {},
      ticked: const {},
    );
    expect(split.main.map((p) => p.id), [ids[0], ids[2], ids[4], ids[6]]);
    expect(split.others.map((p) => p.id), [ids[1], ids[3], ids[5], ids[7]]);
  });
}
