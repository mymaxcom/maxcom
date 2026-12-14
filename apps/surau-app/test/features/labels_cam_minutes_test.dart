// The minute counts in labels_cam.dart: the noun form follows the number in English and Arabic.

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/features/labels_cam.dart';

void main() {
  group('liveCameraLostSeconds', () {
    test('English: 1 minute, otherwise minutes', () {
      expect(liveCameraLostSeconds(AppLang.en, 'Cam', 1), 'Cam has been unreachable for 1 minute');
      expect(liveCameraLostSeconds(AppLang.en, 'Cam', 2), 'Cam has been unreachable for 2 minutes');
      expect(liveCameraLostSeconds(AppLang.en, 'Cam', 10), 'Cam has been unreachable for 10 minutes');
    });

    test('Arabic: 1 singular, 2 dual, 3 to 10 plural, 11 and up singular accusative', () {
      String ar(int n) => liveCameraLostSeconds(AppLang.ar, 'Cam', n);
      expect(ar(1), 'تعذّر الوصول إلى Cam منذ دقيقة واحدة');
      expect(ar(2), 'تعذّر الوصول إلى Cam منذ دقيقتين');
      expect(ar(3), 'تعذّر الوصول إلى Cam منذ 3 دقائق');
      expect(ar(10), 'تعذّر الوصول إلى Cam منذ 10 دقائق');
      expect(ar(11), 'تعذّر الوصول إلى Cam منذ 11 دقيقة');
      expect(ar(25), 'تعذّر الوصول إلى Cam منذ 25 دقيقة');
    });

    test('BM needs no plural', () {
      expect(liveCameraLostSeconds(AppLang.ms, 'Cam', 1), 'Cam tidak dapat dihubungi selama 1 minit');
      expect(liveCameraLostSeconds(AppLang.ms, 'Cam', 5), 'Cam tidak dapat dihubungi selama 5 minit');
    });
  });

  group('liveCameraLostBody', () {
    String body(AppLang l, int n) => liveCameraLostBody(l, mic: false, source: 'S', minutesLeft: n);

    test('English: 1 minute, otherwise minutes', () {
      expect(body(AppLang.en, 1), contains('stops by itself in 1 minute if'));
      expect(body(AppLang.en, 4), contains('stops by itself in 4 minutes if'));
    });

    test('Arabic by number', () {
      expect(body(AppLang.ar, 1), contains('خلال دقيقة واحدة إذا'));
      expect(body(AppLang.ar, 2), contains('خلال دقيقتين إذا'));
      expect(body(AppLang.ar, 4), contains('خلال 4 دقائق إذا'));
      expect(body(AppLang.ar, 12), contains('خلال 12 دقيقة إذا'));
    });
  });
}
