// "Sumber audio" behind the gear (revision 3, N4, decision S6): what the live screen's Audio card used to carry for the
// set-up and not for the day itself. The choice of the MAXCOM microphone with its 5 second test, and the switch "Naikkan
// bunyi perlahan" of each source. The live screen keeps the closed row Audio with its list and its one volume.
// The permission is the one of the other live forms: `live:settings` (menu.dart), as the microphone choice always was.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';
import '../../app/shell.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../labels.dart' show appLangOf;
import '../labels_cam.dart';
import '../live/audio_inputs.dart';
import '../live/box_mic_test.dart';
import '../common/error_text.dart' show errorText;
import '../live/live_controller.dart' show liveBoxProvider, saveCameraOffset;
import '../live/live_source.dart';
import '../live/mic_watch.dart';
import '../shell/permissions.dart';

class LiveAudioSetupPage extends ConsumerStatefulWidget {
  const LiveAudioSetupPage({super.key, this.backTo});

  /// Where Back goes when the page was opened by an address (the live screen or Konfigurasi).
  final String? backTo;

  @override
  ConsumerState<LiveAudioSetupPage> createState() => _LiveAudioSetupPageState();
}

class _LiveAudioSetupPageState extends ConsumerState<LiveAudioSetupPage> {
  @override
  void initState() {
    super.initState();
    // the same reading and 5 second test the start screen used to run on its own
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      final n = ref.read(boxMicTestProvider.notifier);
      await n.loadDevices();
      if (mounted) await n.test();
    });
  }

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final canPick = canSee(ref.watch(rolesProvider), 'live:settings');
    return ShellPage(
      key: const ValueKey('live-audio-setup-page'),
      backTo: widget.backTo,
      title: liveSettingsAudioRow(lang),
      body: ContentColumn(
        child: ListView(
          padding: const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 24),
          children: [
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(4, 0, 4, 8),
              child: Text(liveAudioSetupMicTitle(lang), style: text.titleSmall),
            ),
            BoxMicTestSection(canPick: canPick),
            const SizedBox(height: 20),
            const _LiftCard(),
            const _LipSyncCard(),
          ],
        ),
      ),
    );
  }
}

/// The 5 second test of every MAXCOM microphone, with the choice of the one the live uses. Without a microphone the
/// box can test (an older box, or none plugged in) one plain line says so.
class BoxMicTestSection extends ConsumerWidget {
  const BoxMicTestSection({super.key, required this.canPick});

  final bool canPick;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final st = ref.watch(boxMicTestProvider);
    if (st.testUnavailable || st.devices.isEmpty) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Text(
            liveAudioSetupNoMic(appLangOf(context)),
            key: const ValueKey('live-audio-no-mic'),
            style: Theme.of(context).textTheme.bodyMedium!
                .copyWith(color: SurauColors.muted),
          ),
        ),
      );
    }
    final s = S.of(context);
    final notifier = ref.read(boxMicTestProvider.notifier);
    MicTestState stateOf(BoxMicDevice d) {
      if (st.testing) return MicTestState.testing;
      return switch (d.code) {
        'ok' => MicTestState.sound,
        'silent' => MicTestState.silent,
        null => MicTestState.none,
        _ => MicTestState.failed,
      };
    }

    final at = st.testedAt;
    return BoxMicTestCard(
      rows: [
        for (final d in st.devices)
          MicTestRow(
            name: d.name,
            selected: d.selected,
            state: stateOf(d),
            meter: micMeterOf(d.meanDb),
          ),
      ],
      texts: MicTestTexts(
        hint: s.liveMicTestHint,
        testing: s.liveMicTestBusy,
        sound: s.liveMicTestSound,
        silent: s.liveMicTestSilent,
        failed: s.liveMicTestFailed,
        none: s.liveMicTestNone,
        again: s.liveMicTestAgain,
        testedAt: at == null
            ? null
            : s.liveMicTestAt(
                TimeOfDay.fromDateTime(at.toLocal()).format(context),
              ),
        silentTitle: s.liveMicTestSilentTitle,
        silentBody: s.liveMicTestSilentBody,
      ),
      testing: st.testing,
      onPick: canPick ? (name) => unawaited(notifier.pick(name)) : null,
      onTestAgain: () => unawaited(notifier.test()),
    );
  }
}

/// "Naikkan bunyi perlahan": one switch per source that can be lifted (the camera's sound on a phone, each phone input).
/// What is set is kept on this phone, per source, and reaches the engine as before ([AudioPrefsNotifier]).
class _LiftCard extends ConsumerWidget {
  const _LiftCard();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final prefs = ref.watch(audioPrefsProvider);
    final notifier = ref.read(audioPrefsProvider.notifier);
    final ipad = ref.watch(liveDeviceKindProvider) == 'ipad';
    final inputs = phoneInputs(ref.watch(micAutoProvider), lang: lang);
    final rows = <({String key, String name})>[
      if (!ipad) (key: 'camera', name: liveAudioCameraRow(lang)),
      if (inputs.isEmpty)
        (key: '${micRowPrefix}own', name: liveAudioPhoneMicRow(lang))
      else
        for (final i in inputs) (key: i.liftKey, name: i.name),
    ];
    Future<void> set(String key, bool on) async {
      await notifier.setLift(key, on);
      await notifier.sync(notifier.currentActiveKey());
    }

    return Card(
      key: const ValueKey('live-audio-lift-card'),
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(16, 14, 8, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(liveAudioLift(lang), style: text.titleSmall),
            const SizedBox(height: 4),
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 8),
              child: Text(
                liveAudioSetupLiftHelp(lang),
                style: text.bodySmall!.copyWith(color: SurauColors.muted),
              ),
            ),
            const SizedBox(height: 4),
            for (final r in rows)
              SwitchListTile(
                key: ValueKey('audio-lift-${r.key}'),
                contentPadding: EdgeInsets.zero,
                title: Text(r.name, style: text.bodyMedium),
                value: prefs.liftOf(r.key),
                onChanged: (on) => unawaited(set(r.key, on)),
              ),
          ],
        ),
      ),
    );
  }
}

/// "Padankan bunyi dengan gambar": the sound against the picture as two plain buttons. Only where a microphone is joined to a
/// camera picture (the MAXCOM microphone or the phone microphone with a saved camera as the picture). Each press holds the
/// sound back 50 ms more ("terlalu awal") or 50 ms less ("terlalu lewat"), kept for that microphone in `liveCamera.avOffsetMs`
/// (0 to 2000, 400 until set). No number is shown: it is the Box's to keep, not the person's to read.
class _LipSyncCard extends ConsumerStatefulWidget {
  const _LipSyncCard();

  @override
  ConsumerState<_LipSyncCard> createState() => _LipSyncCardState();
}

class _LipSyncCardState extends ConsumerState<_LipSyncCard> {
  bool _measuring = false;

  /// What the last measure said in words (its result or the reason it did not work).
  String? _note;

  static const int _start = 400;
  static const int _step = 50;
  static const int _max = 2000;

  /// The Box listens to the room for about 10 seconds and answers the delay to keep; it is saved as the buttons save it.
  Future<void> _measure() async {
    final gateway = ref.read(gatewayProvider);
    if (gateway == null || _measuring) return;
    setState(() {
      _measuring = true;
      _note = null;
    });
    String? note;
    try {
      final answer = await gateway.postSlow('/api/live/audio/measure', {
        'mic': idBoxInput,
      }, read: const Duration(seconds: 45));
      final ms = answer['avOffsetMs'] is num
          ? (answer['avOffsetMs'] as num).toInt()
          : null;
      if (ms != null) {
        await saveCameraOffset(
          gateway,
          ref.read(settingsProvider).value?.value,
          idBoxInput,
          ms.clamp(0, _max),
        );
        ref.invalidate(settingsProvider);
        if (mounted) note = S.of(context).liveMeasureDone;
      } else if (mounted) {
        // the Box answered without a number: say so, never a silent end
        note = S.of(context).errcMeasureFailed;
      }
    } on Object catch (e) {
      if (mounted) note = errorText(S.of(context), e);
    }
    if (mounted) {
      setState(() {
        _measuring = false;
        _note = note;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final source = ref.watch(liveSourceProvider);
    final mic = source.mix.boxInput.enabled
        ? idBoxInput
        : (source.mix.deviceMic.enabled ? idDeviceMic : null);
    if (!source.external || mic == null) return const SizedBox.shrink();
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final stored = ref.watch(settingsProvider).value?.value['liveCamera'];
    final offsets = stored is Map && stored['avOffsetMs'] is Map
        ? stored['avOffsetMs'] as Map
        : const <dynamic, dynamic>{};
    final ms = offsets[mic] is int ? offsets[mic] as int : _start;
    Future<void> move(int to) async {
      await saveCameraOffset(
        ref.read(gatewayProvider),
        ref.read(settingsProvider).value?.value,
        mic,
        to,
      );
      ref.invalidate(settingsProvider);
    }

    // the Box measures it itself (a Box with the route, the MAXCOM microphone, no live running)
    final measurable =
        mic == idBoxInput &&
        ref.watch(
          liveBoxProvider.select(
            (b) => b.audioMeasure != null && b.sessionId == null,
          ),
        );
    return Padding(
      padding: const EdgeInsets.only(top: 20),
      child: Card(
        key: const ValueKey('live-lipsync-card'),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(liveLipSyncTitle(lang), style: text.titleSmall),
              const SizedBox(height: 4),
              Text(
                liveLipSyncHelp(lang),
                style: text.bodySmall!.copyWith(color: SurauColors.muted),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 12,
                runSpacing: 8,
                children: [
                  OutlinedButton(
                    key: const ValueKey('live-lipsync-later'),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(48, 48),
                    ),
                    // the sound comes before the lips: it is held back a little more
                    onPressed: ms >= _max
                        ? null
                        : () => unawaited(move((ms + _step).clamp(0, _max))),
                    child: Text(liveLipSyncEarly(lang)),
                  ),
                  OutlinedButton(
                    key: const ValueKey('live-lipsync-earlier'),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(48, 48),
                    ),
                    onPressed: ms <= 0
                        ? null
                        : () => unawaited(move((ms - _step).clamp(0, _max))),
                    child: Text(liveLipSyncLate(lang)),
                  ),
                  if (measurable)
                    FilledButton.tonal(
                      key: const ValueKey('live-lipsync-measure'),
                      style: FilledButton.styleFrom(
                        minimumSize: const Size(48, 48),
                      ),
                      onPressed: _measuring
                          ? null
                          : () => unawaited(_measure()),
                      child: Text(S.of(context).liveMeasureButton),
                    ),
                ],
              ),
              if (_measuring || _note != null) ...[
                const SizedBox(height: 10),
                Text(
                  _measuring ? S.of(context).liveMeasureRunning : _note!,
                  key: const ValueKey('live-lipsync-note'),
                  style: text.bodySmall!.copyWith(color: SurauColors.muted),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
