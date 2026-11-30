// "Cara masa kuliah dikira": that day's prayer time plus the gap, rounded UP to the rounding step, with the legend of
// the marks beside a time in the list.

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../app/router.dart';
import '../../app/theme.dart';
import '../../features/prayer/prayer_names.dart' show monthShort, prayerName, weekdayLong;
import '../../l10n/generated/s.dart';
import 'ki_common.dart' show kiIso, kiLtr;
import 'models.dart';
import 'row_tile.dart';

String _clock(int total) {
  final t = total % (24 * 60);
  return '${(t ~/ 60).toString().padLeft(2, '0')}:${(t % 60).toString().padLeft(2, '0')}';
}

int? _minutes(String hhmm) {
  final p = hhmm.split(':');
  if (p.length != 2) return null;
  final h = int.tryParse(p[0]);
  final m = int.tryParse(p[1]);
  return h == null || m == null ? null : h * 60 + m;
}

Future<void> showKiTimeHow(BuildContext context, KiDraft draft, KiRow row) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  showDragHandle: true,
  builder: (context) => KiTimeHowSheet(draft: draft, row: row),
);

class KiTimeHowSheet extends StatelessWidget {
  const KiTimeHowSheet({super.key, required this.draft, required this.row});

  final KiDraft draft;
  final KiRow row;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final prayer = row.prayerTime ?? (row.date == null ? null : draft.prayerByDate[row.date!]?[row.slot]);
    final base = prayer == null ? null : _minutes(prayer);
    final d = row.date == null ? null : DateTime.tryParse(row.date!);
    final sum = base == null ? null : _clock(base + draft.gapMinutes);

    Widget line(String left, String right, {bool strong = false, Key? key}) => Padding(
      key: key,
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Row(
        children: [
          Expanded(child: Text(left, style: text.bodyMedium)),
          Text(right, style: (strong ? text.titleMedium : text.bodyMedium)!.copyWith(fontWeight: FontWeight.w800)),
        ],
      ),
    );

    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(s.kimpHowTitle, style: text.titleLarge!.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            Text(s.kimpHowBody, style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
            if (prayer != null && sum != null && d != null) ...[
              const SizedBox(height: 16),
              Container(
                decoration: BoxDecoration(
                  color: SurauColors.paper,
                  borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
                  border: Border.all(color: SurauColors.line),
                ),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                child: Column(
                  children: [
                    line(
                      s.kimpHowPrayer(
                        prayerName(s, row.slot),
                        kiIso(s, '${weekdayLong(s, d.weekday)} ${d.day} ${monthShort(s, d.month)}'),
                      ),
                      kiLtr(s, prayer),
                      key: const ValueKey('kimp-how-prayer'),
                    ),
                    const Divider(height: 1),
                    line(s.kimpHowGap, kiLtr(s, s.ageMinutes(draft.gapMinutes)), key: const ValueKey('kimp-how-gap')),
                    const Divider(height: 1),
                    line(s.kimpHowTotal, kiLtr(s, sum), key: const ValueKey('kimp-how-sum')),
                    const Divider(height: 1),
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              draft.roundMinutes > 0 ? s.kimpHowRounded(draft.roundMinutes) : s.kimpHowTotal,
                              style: text.titleSmall!.copyWith(color: SurauColors.teal, fontWeight: FontWeight.w800),
                            ),
                          ),
                          Text(
                            kiLtr(s, row.time ?? sum),
                            key: const ValueKey('kimp-how-final'),
                            style: text.headlineSmall!.copyWith(color: SurauColors.teal, fontWeight: FontWeight.w800),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 16),
            _Legend(
              left: Wrap(
                spacing: 6,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(
                    kiLtr(s, '19:25'),
                    style: text.titleSmall!.copyWith(color: SurauColors.teal, fontWeight: FontWeight.w800),
                  ),
                  KiChip(s.kimpChipComputed),
                ],
              ),
              right: s.kimpHowLegendComputed,
            ),
            _Legend(
              left: Text(
                kiLtr(s, '20:30'),
                style: text.titleSmall!.copyWith(color: SurauColors.teal, fontWeight: FontWeight.w800),
              ),
              right: s.kimpHowLegendPoster,
            ),
            _Legend(
              left: Wrap(
                spacing: 6,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(
                    kiLtr(s, '20:00'),
                    style: text.titleSmall!.copyWith(color: SurauColors.teal, fontWeight: FontWeight.w800),
                  ),
                  KiChip(s.kimpChipSet),
                ],
              ),
              right: s.kimpHowLegendSet,
            ),
            _Legend(
              left: Wrap(
                spacing: 6,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  const Icon(Icons.error_rounded, size: 16, color: SurauColors.danger),
                  Text(
                    s.kimpEditTime,
                    style: text.titleSmall!.copyWith(color: SurauColors.danger, fontWeight: FontWeight.w800),
                  ),
                ],
              ),
              right: s.kimpHowLegendMissing,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    key: const ValueKey('kimp-how-gap-change'),
                    onPressed: () {
                      // The gap and the rounding are the settings of the lecture card.
                      final router = GoRouter.of(context);
                      Navigator.of(context).pop();
                      router.push(AppRoutes.settingsFor('kuliahCard'));
                    },
                    child: Text(s.kimpHowChangeGap),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: FilledButton(
                    key: const ValueKey('kimp-how-ok'),
                    onPressed: () => Navigator.of(context).pop(),
                    child: Text(s.kimpUnderstood),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend({required this.left, required this.right});

  final Widget left;
  final String right;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 4),
    child: Row(
      children: [
        SizedBox(
          width: 130,
          child: Align(alignment: AlignmentDirectional.centerStart, child: left),
        ),
        Expanded(child: Text(right, style: Theme.of(context).textTheme.bodyMedium)),
      ],
    ),
  );
}
