// The words of the two phone notifications (a live running, a recording going
// up), in the language the person chose in the app. The phone's own language
// is not used: the app has its own switch. Android keeps what is sent here, so
// an upload that outlives the app still shows the same language. Both
// `my.maxcom/live` `start` and `my.maxcom/upload` `enqueue` carry the map under
// the argument `notificationTexts`.

import 'generated/s.dart';

// A part line has numbers in it, so Android needs the template: the numbers
// are filled in here with marks that cannot occur in a text, then swapped for
// the {i}, {n} and {pct} Android fills in on each progress tick.
const int _markI = 910001;
const int _markN = 910002;
const int _markPct = 910003;

/// The ready texts of [s] for the notifications. The stop label, the channel
/// name and the part line reuse the words the screens already show.
Map<String, String> notificationTextsOf(S s) => {
      'liveTitle': s.liveNotifTitle,
      'liveStop': s.liveNotifStop,
      'liveChannel': s.liveTitle,
      'uploadTitle': s.uploadNotifTitle,
      'uploadCancel': s.actionCancel,
      'uploadChannel': s.uploadNotifChannel,
      'uploadPart': s
          .uploadPart(_markI, _markN, _markPct)
          .replaceAll('$_markI', '{i}')
          .replaceAll('$_markN', '{n}')
          .replaceAll('$_markPct', '{pct}'),
    };
