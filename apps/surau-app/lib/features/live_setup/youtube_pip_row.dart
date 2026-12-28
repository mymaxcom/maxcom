// The switch "Gambar kecil di YouTube" of the YouTube settings page (release 2026.12.2): both pictures on YouTube, not only
// the main one. Read from the Box's health answer (`videoPipYoutube` feature, `youtubePip {enabled, on, reason}`) and written
// with `PUT /api/live/youtube-pip {on}`. A Box that cannot shows the same switch grey with the reason; an older Box and the
// cloud, which send no field, show nothing. A live that runs follows at once.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../shell/capability_words.dart' show capabilityReasonWords;
import 'auto_frame_row.dart' show AutoFrameState;

/// Writes the switch; the value just chosen is shown until the health answer carries it (as the framing switch does).
class YoutubePipNotifier extends Notifier<AutoFrameState> {
  @override
  AutoFrameState build() => const AutoFrameState();

  /// True when the Box saved it. After a refusal or a failure the health answer says what the switch is.
  Future<bool> set(bool on) async {
    final gateway = ref.read(gatewayProvider);
    if (gateway == null || state.busy) return false;
    state = AutoFrameState(pending: on, busy: true);
    var saved = false;
    try {
      await gateway.put('/api/live/youtube-pip', {'on': on});
      saved = true;
    } on Object {
      // the health answer below tells whether the Box can still do it
    }
    try {
      await ref.read(healthProvider.notifier).refresh();
    } on Object {
      // the poller reads it again
    }
    if (ref.mounted) state = const AutoFrameState();
    return saved;
  }
}

final youtubePipProvider = NotifierProvider<YoutubePipNotifier, AutoFrameState>(YoutubePipNotifier.new);

/// Why the switch is grey, in plain words: the Box's own reason after the general sentence when this app has words for it.
String youtubePipReasonText(S s, String? reason) {
  if (reason == 'phone_sends') return s.liveYoutubePipPhone;
  if (reason == 'not_checked' || reason == 'not_measured') return s.liveAutoFrameChecking;
  final why = capabilityReasonWords(s, reason);
  return why == null ? s.liveYoutubePipNo : '${s.liveYoutubePipNo} $why';
}

class YoutubePipCard extends ConsumerWidget {
  const YoutubePipCard({super.key, this.readOnly = false});

  final bool readOnly;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final health = ref.watch(healthProvider).value?.value;
    final row = health?.youtubePip;
    if (health == null || row == null) return const SizedBox.shrink();
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final usable = row.enabled && health.supports('videoPipYoutube');
    final st = ref.watch(youtubePipProvider);
    // grey or not, the switch stands where it is saved; a saved ON can always be turned off
    final on = st.pending ?? row.on;

    Future<void> change(bool value) async {
      final ok = await ref.read(youtubePipProvider.notifier).set(value);
      if (!ok && context.mounted) {
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(SnackBar(content: Text(S.of(context).liveTvShowFailed)));
      }
    }

    return Padding(
      key: const ValueKey('youtube-pip'),
      padding: const EdgeInsets.only(bottom: 22),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Card(
            child: SwitchListTile(
              secondary: Icon(Icons.picture_in_picture_alt_rounded, color: usable ? SurauColors.teal : SurauColors.outline),
              value: on,
              onChanged: (usable || on) && !readOnly && !st.busy ? change : null,
              title: Text(s.liveYoutubePipTitle),
              subtitle: Text(
                !usable
                    ? youtubePipReasonText(s, row.reason)
                    : on
                    ? s.liveYoutubePipOn
                    : s.liveYoutubePipOff,
              ),
              contentPadding: const EdgeInsetsDirectional.fromSTEB(20, 8, 12, 8),
            ),
          ),
          if (row.reason != 'phone_sends')
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 10, 4, 0),
              child: Text(s.liveYoutubePipDirectNote, style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
            ),
          if (usable && on)
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 10, 4, 0),
              child: Text(s.liveYoutubePipNote, style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
            ),
        ],
      ),
    );
  }
}
