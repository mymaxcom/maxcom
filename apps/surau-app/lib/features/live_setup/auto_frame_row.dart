// The automatic framing row of the live gear page (release 2026.12.1): one switch under the video sources, read from the
// Box's health answer (`videoAutoFrame` feature, `autoFrame {enabled, on, reason}`) and written with
// `PUT /api/live/auto-frame {on}`. A Box that cannot shows the same row grey with the one reason; an older Box, the cloud
// and a Box that sends no field show no row. It applies from the next live, as the page already says.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';

/// What the switch knows while a write is out: the value just chosen, shown until the health answer carries it.
class AutoFrameState {
  const AutoFrameState({this.pending, this.busy = false});

  final bool? pending;
  final bool busy;
}

class AutoFrameNotifier extends Notifier<AutoFrameState> {
  @override
  AutoFrameState build() => const AutoFrameState();

  /// Writes the switch. True when the Box saved it. A refusal (409 `auto_frame_unavailable`) or a failure leaves the Box's
  /// own answer to say what the row is: the health is read again either way.
  Future<bool> set(bool on) async {
    final gateway = ref.read(gatewayProvider);
    if (gateway == null || state.busy) return false;
    state = AutoFrameState(pending: on, busy: true);
    var saved = false;
    try {
      await gateway.put('/api/live/auto-frame', {'on': on});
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

final autoFrameProvider = NotifierProvider<AutoFrameNotifier, AutoFrameState>(AutoFrameNotifier.new);

/// The words of a grey row: the reason the Box gave, or the general sentence for a code this app does not know.
String autoFrameReasonText(S s, String? reason) => switch (reason) {
  'android' || 'platform' => s.liveAutoFrameNoAndroid,
  'level' => s.liveAutoFrameNoLevel,
  'weak' => s.liveAutoFrameNoWeak,
  'not_checked' => s.liveAutoFrameChecking,
  'detector_missing' || 'detector_slow' || 'detector_failed' => s.liveAutoFrameNoDetector,
  _ => s.liveAutoFrameNo,
};

class AutoFrameRow extends ConsumerWidget {
  const AutoFrameRow({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final health = ref.watch(healthProvider).value?.value;
    final af = health?.autoFrame;
    if (health == null || af == null) return const SizedBox.shrink();
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final usable = af.enabled && health.supports('videoAutoFrame');
    final st = ref.watch(autoFrameProvider);
    final on = usable && (st.pending ?? af.on);
    final tint = usable ? SurauColors.teal : SurauColors.outline;

    Future<void> change(bool value) async {
      final ok = await ref.read(autoFrameProvider.notifier).set(value);
      if (!ok && context.mounted) {
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(SnackBar(content: Text(S.of(context).liveTvShowFailed)));
      }
    }

    return InkWell(
      key: const ValueKey('live-auto-frame'),
      onTap: usable && !st.busy ? () => change(!on) : null,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 64),
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(20, 10, 12, 10),
          child: Row(
            children: [
              Icon(Icons.center_focus_strong_rounded, color: tint),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(s.liveAutoFrameTitle, style: usable ? text.titleSmall : text.titleSmall!.copyWith(color: SurauColors.outline)),
                    Text(
                      usable ? s.liveAutoFrameHint : autoFrameReasonText(s, af.reason),
                      style: text.bodySmall!.copyWith(color: SurauColors.muted),
                    ),
                  ],
                ),
              ),
              Switch(value: on, onChanged: usable && !st.busy ? change : null),
            ],
          ),
        ),
      ),
    );
  }
}
