// The camera-lost picture's inputs: the box screen language from the settings (as core `tvLanguage` decides it) and
// the channel arguments.

import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/live/lost_card.dart';

void main() {
  group('boxScreenLanguage', () {
    test('an explicit language wins while the feature is on', () {
      for (final l in ['ms', 'en', 'ar']) {
        expect(
          boxScreenLanguage({
            'language': {'enabled': true, 'lang': l},
          }),
          l,
        );
      }
      // even outside Malaysia
      expect(
        boxScreenLanguage({
          'language': {'enabled': true, 'lang': 'ms'},
          'location': {'country': 'SG'},
        }),
        'ms',
      );
    });

    test('automatic, unknown, off or missing follows the location: BM in Malaysia or unknown, English elsewhere', () {
      expect(boxScreenLanguage(null), 'ms');
      expect(boxScreenLanguage(const {}), 'ms');
      expect(
        boxScreenLanguage({
          'language': {'enabled': true, 'lang': 'auto'},
        }),
        'ms',
      );
      expect(
        boxScreenLanguage({
          'language': {'enabled': true, 'lang': 'fr'},
          'location': {'country': 'MY'},
        }),
        'ms',
      );
      expect(
        boxScreenLanguage({
          'language': {'enabled': true, 'lang': 'auto'},
          'location': {'country': 'SG'},
        }),
        'en',
      );
      expect(
        boxScreenLanguage({
          'language': {'enabled': false, 'lang': 'ar'},
          'location': {'country': 'GB'},
        }),
        'en',
      );
      expect(
        boxScreenLanguage({
          'language': {'enabled': false, 'lang': 'ar'},
          'location': {'country': ''},
        }),
        'ms',
      );
      expect(boxScreenLanguage({'language': 'ar', 'location': 'SG'}), 'ms');
    });
  });

  group('LostCardInfo.toChannel', () {
    test(
      'carries language, name and logo; leaves the logo out when there is none',
      () {
        final logo = Uint8List.fromList([9, 9]);
        expect(LostCardInfo(lang: 'en', name: 'X', logo: logo).toChannel(), {
          'lang': 'en',
          'name': 'X',
          'logo': logo,
        });
        expect(const LostCardInfo().toChannel(), {'lang': 'ms', 'name': ''});
        expect(
          LostCardInfo(logo: Uint8List(0)).toChannel().containsKey('logo'),
          isFalse,
        );
        expect(const LostCardInfo(lang: 'zz').toChannel()['lang'], 'ms');
      },
    );
  });
}
