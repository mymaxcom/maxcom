// What the phone's live engine needs to draw the camera-lost picture (decision 2026-11-29, option C): the words in
// the language of the MAXCOM Kiosk Box SCREEN (one language, never the app's), the surau's name and its logo. The
// engine draws a small pill for ten seconds and then a full card over the held last picture; it is the same picture on
// the TV, on YouTube and in the recording.

import 'dart:typed_data';

/// The three languages of the box screen.
const List<String> lostCardLangs = ['ms', 'en', 'ar'];

/// The box screen language from the box's settings, as core `tvLanguage` decides it: an explicit `ms`, `en` or `ar`
/// wins while the `language` feature is on; otherwise (automatic, unknown, feature off, no settings) it follows the
/// surau's country: BM in Malaysia or when the country is not known, English elsewhere. The per-TV choices of
/// `tvProfiles` are not read: the camera-lost picture is one picture for all outputs.
String boxScreenLanguage(Map<String, dynamic>? settings) {
  final language = settings?['language'];
  if (language is Map && language['enabled'] == true) {
    final lang = language['lang'];
    if (lang is String && lostCardLangs.contains(lang)) return lang;
  }
  final location = settings?['location'];
  final country = location is Map ? location['country'] : null;
  return country is String && country != '' && country != 'MY' ? 'en' : 'ms';
}

/// The arguments of the `setLostCard` channel call. [name] is always the surau's name; [nameWithLogo] false says the
/// surau's logo already carries it (a wordmark), so the engine leaves the name out only when it really draws that logo
/// (bytes that do not decode as a picture draw the name). [logo] null draws the MAXCOM mark instead.
class LostCardInfo {
  const LostCardInfo({this.lang = 'ms', this.name = '', this.logo, this.nameWithLogo = true});

  final String lang;
  final String name;
  final Uint8List? logo;
  final bool nameWithLogo;

  Map<String, Object?> toChannel() => {
    'lang': lostCardLangs.contains(lang) ? lang : 'ms',
    'name': name,
    if (!nameWithLogo) 'nameWithLogo': false,
    if (logo != null && logo!.isNotEmpty) 'logo': logo,
  };
}
