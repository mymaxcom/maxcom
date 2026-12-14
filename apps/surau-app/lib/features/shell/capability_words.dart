// The words of the Box's capability levels (2026.12.1): the level, the one plain reason a level is not reached, the
// limit choices, and the sentence that stands where a feature above the level is not offered. A level or a reason this
// app does not know has NO words (null): the screens then show nothing for it, never an error.

import '../../box/wire.dart';
import '../../l10n/generated/s.dart';

/// The level in words ("Asas", "Kod semula", "Dua gambar"); null for a level this app does not know.
String? capabilityLevelWords(S s, String level) => switch (level) {
  'basic' => s.capLevelBasic,
  'reencode' => s.capLevelReencode,
  'pip' => s.capLevelPip,
  _ => null,
};

/// The one plain reason a level is not reached, from the Box's reason code; null for a code this app does not know.
/// `android` is the older `picture.pipReason` word for the same cause as `android_no_encoder`.
String? capabilityReasonWords(S s, String? code) => switch (code) {
  'android_no_encoder' || 'android' => s.capReasonAndroidNoEncoder,
  'no_ffmpeg' => s.capReasonNoFfmpeg,
  'no_encoder' => s.capReasonNoEncoder,
  'no_hardware_encoder' => s.capReasonNoHardwareEncoder,
  'few_processors' => s.capReasonFewProcessors,
  'little_memory' => s.capReasonLittleMemory,
  'encoder_behind' => s.capReasonEncoderBehind,
  'box_slow' => s.capReasonBoxSlow,
  'memory_low' => s.capReasonMemoryLow,
  'not_measured' => s.capReasonNotMeasured,
  'unreliable' => s.capReasonUnreliable,
  'limited_by_admin' => s.capReasonLimitedByAdmin,
  _ => null,
};

/// The admin's choices for "Had Box ini", lowest first, from the level measured: `null` is "Ikut ukuran". Never a level
/// above what was measured, and never `pip` (the top of the ladder is "Ikut ukuran").
List<String?> capabilityLimitChoices(String measuredLevel) {
  final top = capabilityLevels.indexOf(measuredLevel);
  return [
    null,
    for (var i = 0; i < capabilityLevels.length - 1; i++)
      if (i <= top) capabilityLevels[i],
  ];
}

/// The reason of the Box's refusal of [level] in words; null when it is not refused or the code has no words.
String? capabilityRefusalWords(S s, CapabilityDto? c, String level) {
  if (c == null) return null;
  for (final r in c.refused) {
    if (r.level == level) return capabilityReasonWords(s, r.reason);
  }
  return null;
}

/// Where "Kod semula" is chosen and the Box does not reach that level: the sentence that says so, with the reason.
/// Null when the Box says nothing about it (an older Box, the cloud) or the reason has no words.
String? reencodeUnavailableWords(S s, CapabilityDto? c) {
  final reason = capabilityRefusalWords(s, c, 'reencode');
  return reason == null ? null : s.settingsReencodeUnavailable(reason);
}

/// Where two pictures are offered and the Box does not reach that level: the reason (`picture.pipReason`) in words.
String? pipUnavailableWords(S s, String? pipReason) => capabilityReasonWords(s, pipReason);
