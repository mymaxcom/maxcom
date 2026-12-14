// "Keupayaan Box" inside "Butiran sistem" (2026.12.1, box capability levels part 3): the level this Box may work at in
// words, when it was measured, one plain reason for each level it does not reach, the admin's lower limit ("Had Box ini",
// holders of `settings:write`), "Ukur semula" (`system:write`) and the measured numbers behind "Butiran teknikal"
// (`system:write`). Away from the surau (the cloud) only the level, as the Box last reported it. Nothing is drawn when the
// Box sends no `capability` (an older Box): the caller leaves the section out.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../box/wire.dart';
import '../../l10n/generated/s.dart';
import '../common/error_text.dart';
import '../common/help_card.dart' show DetailRow, TechnicalDetails;
import '../common/time_words.dart';
import '../labels.dart' show appLangOfS;
import 'capability_words.dart';
import 'permissions.dart';

class BoxCapabilitySection extends ConsumerStatefulWidget {
  const BoxCapabilitySection({super.key, required this.capability});

  final CapabilityDto capability;

  @override
  ConsumerState<BoxCapabilitySection> createState() => _BoxCapabilitySectionState();
}

class _BoxCapabilitySectionState extends ConsumerState<BoxCapabilitySection> {
  bool _busy = false;

  /// "Ukur semula" was sent and the Box has not yet said it is measuring: the person still reads that it will run.
  bool _asked = false;
  String? _error;

  @override
  void didUpdateWidget(BoxCapabilitySection old) {
    super.didUpdateWidget(old);
    // The Box now says so itself (queued, running, or a new result): its word replaces ours.
    if (widget.capability.measuring != null || widget.capability.measuredAt != old.capability.measuredAt) _asked = false;
  }

  Future<void> _send(Future<void> Function() call) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await call();
      await ref.read(healthProvider.notifier).refresh();
    } catch (e) {
      if (mounted) setState(() => _error = errorText(S.of(context), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _setLimit(String? limit) async {
    final gateway = ref.read(gatewayProvider);
    if (gateway == null) return;
    await _send(() async {
      await gateway.put('/api/box/capability/limit', {'limit': limit});
    });
  }

  Future<void> _measure() async {
    final gateway = ref.read(gatewayProvider);
    if (gateway == null) return;
    await _send(() async {
      await gateway.post('/api/box/capability/measure', const <String, Object?>{});
      if (mounted) setState(() => _asked = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final c = widget.capability;
    final roles = ref.watch(rolesProvider);
    final deps = ref.watch(appDepsProvider);
    // The cloud only knows the level the Box last reported; the limit and the measurement are made at the surau.
    final cloud = ref.watch(isCloudGatewayProvider) || c.reported;
    final canLimit = canSee(roles, 'settings:write');
    final canSystem = canSee(roles, 'system:write') && !cloud;
    final levelWords = capabilityLevelWords(s, c.level);
    if (levelWords == null) return const SizedBox.shrink();

    final at = c.measuredAt;
    final measuredWords = at == null
        ? s.capNotMeasured
        : whenWords(deps.toLocal(at), today: deps.toLocal(deps.now()), lang: appLangOfS(s));
    final measuringWords = c.measuring == 'running'
        ? s.capMeasuring
        : (c.measuring == 'queued' || _asked)
        ? s.capMeasureQueued
        : null;

    // One reason for each level not reached; a code this app does not know is left out.
    final refused = <(String, String, String)>[
      if (!cloud)
        for (final r in c.refused)
          if (capabilityLevelWords(s, r.level) case final level?)
            if (capabilityReasonWords(s, r.reason) case final reason?) (r.level, level, reason),
    ];

    return Column(
      key: const ValueKey('capability-section'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(20, 14, 20, 6),
          child: Row(
            children: [
              const Icon(Icons.speed_rounded, size: 22, color: SurauColors.teal),
              const SizedBox(width: 14),
              Expanded(child: Text(s.capTitle, style: text.titleMedium)),
            ],
          ),
        ),
        _Line(label: s.capLevelLabel, value: levelWords, valueKey: const ValueKey('capability-level')),
        if (cloud)
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 0, 20, 8),
            child: Text(
              s.capReportedNote,
              key: const ValueKey('capability-reported'),
              style: text.bodyMedium!.copyWith(color: SurauColors.muted),
            ),
          )
        else
          _Line(label: s.capMeasuredLabel, value: measuredWords, valueKey: const ValueKey('capability-measured')),
        if (measuringWords != null)
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 0, 20, 8),
            child: Text(
              measuringWords,
              key: const ValueKey('capability-measuring'),
              style: text.bodyMedium!.copyWith(color: SurauColors.muted),
            ),
          ),
        if (refused.isNotEmpty) ...[
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 8, 20, 4),
            child: Text(s.capUnavailableHeading, style: text.titleSmall!.copyWith(color: SurauColors.muted, fontWeight: FontWeight.w700)),
          ),
          for (final (level, levelName, reason) in refused)
            Padding(
              key: ValueKey('capability-refused-$level'),
              padding: const EdgeInsetsDirectional.fromSTEB(20, 4, 20, 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(levelName, style: text.bodyLarge!.copyWith(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 2),
                  Text(reason, style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
                ],
              ),
            ),
        ],
        if (canLimit) _limit(context, s, text, c, cloud),
        if (canSystem)
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 14, 20, 4),
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: OutlinedButton.icon(
                key: const ValueKey('capability-measure'),
                style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
                onPressed: _busy || c.measuring != null ? null : _measure,
                icon: const Icon(Icons.speed_rounded),
                label: Text(s.capMeasureAgain),
              ),
            ),
          ),
        if (_error != null)
          Padding(
            key: const ValueKey('capability-error'),
            padding: const EdgeInsetsDirectional.fromSTEB(20, 8, 20, 0),
            child: Text(_error!, style: text.bodyMedium!.copyWith(color: SurauColors.danger)),
          ),
        if (canSystem && c.hasNumbers)
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(16, 12, 16, 4),
            child: TechnicalDetails(key: const ValueKey('capability-numbers'), rows: _numberRows(s, c)),
          ),
        const SizedBox(height: 12),
      ],
    );
  }

  /// "Had Box ini": the choices up to what was measured, and "Ikut ukuran". Away from the surau it is only said where
  /// it can be changed.
  Widget _limit(BuildContext context, S s, TextTheme text, CapabilityDto c, bool cloud) {
    final head = Padding(
      padding: const EdgeInsetsDirectional.fromSTEB(20, 8, 20, 6),
      child: Text(s.capLimitTitle, style: text.titleSmall!.copyWith(color: SurauColors.muted, fontWeight: FontWeight.w700)),
    );
    if (cloud) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          head,
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 0, 20, 4),
            child: Text(s.capLimitAtSurau, style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
          ),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        head,
        Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(20, 0, 20, 0),
          child: Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              for (final choice in capabilityLimitChoices(c.measuredLevel))
                ChoiceChip(
                  key: ValueKey('capability-limit-${choice ?? 'follow'}'),
                  label: Text(choice == null ? s.capLimitFollow : capabilityLevelWords(s, choice)!),
                  selected: c.limit == choice,
                  // the chosen one stays drawn as chosen, not greyed: tapping it again does nothing
                  onSelected: _busy ? null : (_) {
                    if (c.limit != choice) _setLimit(choice);
                  },
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(20, 6, 20, 0),
          child: Text(s.capLimitHelp, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
        ),
      ],
    );
  }

  /// A measured number as the Box gives it: whole when it is whole, else one decimal.
  static String _num(num n) => n == n.roundToDouble() ? '${n.round()}' : n.toStringAsFixed(1);

  static String _mb(int bytes) => '${(bytes / 1048576).round()} MB';

  List<DetailRow> _numberRows(S s, CapabilityDto c) {
    final f = c.facts;
    final rows = <DetailRow>[];
    if (f != null) {
      rows.add((label: s.capNumProcessors, value: '${f.processors}'));
      rows.add((label: s.capNumMemory, value: '${f.memoryMb} MB'));
      rows.add((
        label: s.capNumEncoder,
        value: switch (f.hardwareEncoder) {
          'none' => s.capNumNone,
          'unknown' => s.statusUnknown,
          final e => e,
        },
      ));
    }
    for (final (name, t) in [(s.capNumTrialReencode, c.reencodeTrial), (s.capNumTrialPip, c.pipTrial)]) {
      if (t == null) continue;
      DetailRow row(String what, String value) => (label: s.capNumRow(name, what), value: value);
      rows.add(row(
        s.capNumOutcome,
        switch (t.outcome) {
          'done' => s.capOutcomeDone,
          'timeout' => s.capOutcomeTimeout,
          'error' => s.capOutcomeError,
          final o => o,
        },
      ));
      if (t.framesOut != null && t.framesIn != null) rows.add(row(s.capNumFrames, '${t.framesOut} / ${t.framesIn}'));
      if (t.longestGapMs != null) rows.add(row(s.capNumGap, '${_num(t.longestGapMs!)} ms'));
      if (t.loopDelayP99Ms != null) rows.add(row(s.capNumLoop, '${_num(t.loopDelayP99Ms!)} ms'));
      if (t.healthWorstMs != null) rows.add(row(s.capNumHealth, '${_num(t.healthWorstMs!)} ms'));
      if (t.freeMemoryMinBytes != null) rows.add(row(s.capNumFree, _mb(t.freeMemoryMinBytes!)));
    }
    return rows;
  }
}

/// One label and its value on a line, the look of the other rows of "Butiran sistem".
class _Line extends StatelessWidget {
  const _Line({required this.label, required this.value, required this.valueKey});

  final String label;
  final String value;
  final Key valueKey;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 40),
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(20, 6, 20, 6),
        child: Row(
          children: [
            Expanded(child: Text(label, style: text.bodyLarge)),
            const SizedBox(width: 12),
            Expanded(
              child: KeyedSubtree(
                key: valueKey,
                child: Text(value, textAlign: TextAlign.end, style: text.titleMedium!.copyWith(fontWeight: FontWeight.w600)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
