// One row of the review: tick, date, lecture name and time (marked computed or set), the lecturer, the topic exactly as
// read, and the reasons that make it yellow or red. Red rows block continuing; yellow rows ask for a choice or are low
// confidence; "already entered" and "not a lecture" rows cannot be ticked.

import 'package:flutter/material.dart';

import '../../app/theme.dart';
import '../../features/prayer/prayer_names.dart' show monthShort, weekdayLong, weekdayShort;
import '../../l10n/generated/s.dart';
import 'ki_common.dart' show kiComma, kiIso, kiLtr;
import 'models.dart';
import 'review_controller.dart';

enum KiReasonKind { error, warn, info }

class KiReason {
  const KiReason(this.text, this.kind);

  final String text;
  final KiReasonKind kind;
}

/// The sentences under a row, most urgent first.
List<KiReason> kiReasons(S s, KiRow r) {
  if (!r.isLecture) return [KiReason(s.kimpWhyNotLecture, KiReasonKind.info)];
  if (r.state == KiRowState.duplicate) {
    return [
      KiReason(s.kimpWhyDup, KiReasonKind.info),
      if (r.slot == 'lain') KiReason(s.kimpDupOtherTime, KiReasonKind.info),
    ];
  }
  final f = r.flags;
  return [
    if (kiShortNewName(r)) KiReason(s.kimpNameShort, KiReasonKind.error),
    if (f.contains(KiFlag.badDate)) KiReason(s.kimpWhyBadDate, KiReasonKind.error),
    if (f.contains(KiFlag.noLecturer)) KiReason(s.kimpWhyNoLecturer, KiReasonKind.error),
    if (f.contains(KiFlag.noPrayerTime)) KiReason(s.kimpWhyNoTime, KiReasonKind.error),
    if (f.contains(KiFlag.chooseSlot)) KiReason(s.kimpWhyChooseSlot, KiReasonKind.warn),
    if (f.contains(KiFlag.nearMatch)) KiReason(s.kimpWhyNear, KiReasonKind.warn),
    if (f.contains(KiFlag.outsideMonth)) KiReason(s.kimpWhyOutside, KiReasonKind.warn),
    if (f.contains(KiFlag.newLecturer))
      KiReason(r.faceIndex != null ? s.kimpWhyNewFace : s.kimpWhyNewNoFace, KiReasonKind.warn),
  ];
}

const Set<String> _titles = {
  'ustaz',
  'ust',
  'ustazah',
  'dr',
  'dr.',
  'hj',
  'haji',
  'tuan',
  'syeikh',
  'sheikh',
  'datuk',
  'dato',
};

/// Two letters for the round avatar: the first letters of the first two words that are not a title.
String kiInitials(String name) {
  final words = name.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
  final core = words.where((w) => !_titles.contains(w.toLowerCase())).toList();
  final use = core.isEmpty ? words : core;
  final letters = [for (final w in use.take(2)) String.fromCharCode(w.runes.first).toUpperCase()];
  return letters.join();
}

/// The avatar of a lecturer: initials on a teal disc.
class KiAvatar extends StatelessWidget {
  const KiAvatar(this.name, {super.key, this.size = 28});

  final String name;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    alignment: Alignment.center,
    decoration: const BoxDecoration(color: SurauColors.teal, shape: BoxShape.circle),
    child: Text(
      kiInitials(name),
      style: TextStyle(color: Colors.white, fontSize: size * 0.38, fontWeight: FontWeight.w700),
    ),
  );
}

class KiChip extends StatelessWidget {
  const KiChip(this.text, {super.key, this.color = SurauColors.tealSoft, this.ink = SurauColors.teal});

  final String text;
  final Color color;
  final Color ink;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
    decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(8)),
    child: Text(
      text,
      style: TextStyle(color: ink, fontSize: 12, fontWeight: FontWeight.w600),
    ),
  );
}

class KiRowTile extends StatelessWidget {
  const KiRowTile({
    super.key,
    required this.row,
    required this.ticked,
    required this.canTick,
    required this.selected,
    required this.lecturerName,
    required this.onTick,
    required this.onTap,
    required this.onEdit,
    this.wide = false,
  });

  final KiRow row;
  final bool ticked;
  final bool canTick;
  final bool selected;

  /// The lecturer as shown: the stored name, the poster's name or the new name.
  final String lecturerName;
  final VoidCallback onTick;
  final VoidCallback onTap;
  final VoidCallback onEdit;
  final bool wide;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final blocked = row.state == KiRowState.blocked;
    final attention = row.state == KiRowState.attention;
    final dim = row.state == KiRowState.duplicate || row.state == KiRowState.notLecture;
    final bg = blocked
        ? SurauColors.dangerSoft
        : attention
        ? SurauColors.goldSoft
        : Colors.transparent;
    final reasons = kiReasons(s, row);
    final d = row.date == null ? null : DateTime.tryParse(row.date!);
    final dateColumn = d == null
        ? const Icon(Icons.error_outline_rounded, color: SurauColors.danger)
        : wide
        ? Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('${d.day} ${monthShort(s, d.month)}', style: text.titleSmall!.copyWith(fontWeight: FontWeight.w800)),
              Text(weekdayLong(s, d.weekday), style: text.bodySmall!.copyWith(color: SurauColors.muted)),
            ],
          )
        : Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                '${d.day}',
                style: text.titleLarge!.copyWith(fontWeight: FontWeight.w800, color: SurauColors.muted),
              ),
              Text(monthShort(s, d.month), style: text.bodySmall!.copyWith(color: SurauColors.muted)),
              Text(weekdayShort(s, d.weekday), style: text.bodySmall!.copyWith(color: SurauColors.muted)),
            ],
          );

    final timeWidget = row.time == null
        ? Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_rounded, size: 16, color: SurauColors.danger),
              const SizedBox(width: 4),
              Text(
                s.kimpEditTime,
                style: text.titleSmall!.copyWith(color: SurauColors.danger, fontWeight: FontWeight.w800),
              ),
            ],
          )
        : Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                kiLtr(s, row.time!),
                style: text.titleSmall!.copyWith(fontWeight: FontWeight.w800, color: SurauColors.teal),
              ),
              if (row.timeSource == KiTimeSource.computed) ...[const SizedBox(width: 6), KiChip(s.kimpChipComputed)],
              if (row.timeSource == KiTimeSource.manual) ...[const SizedBox(width: 6), KiChip(s.kimpChipSet)],
            ],
          );

    final content = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 10,
          runSpacing: 4,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(row.label, style: text.titleSmall!.copyWith(fontWeight: FontWeight.w700)),
            if (row.isLecture) timeWidget,
            if (row.state == KiRowState.duplicate)
              KiChip(s.kimpChipDup, color: SurauColors.paperDeep, ink: SurauColors.muted),
            if (row.flags.contains(KiFlag.lowTopic) || row.flags.contains(KiFlag.lowLecturer))
              KiChip(s.kimpChipLow, color: SurauColors.gold, ink: SurauColors.ink),
          ],
        ),
        if (row.isLecture && lecturerName.isNotEmpty) ...[
          const SizedBox(height: 6),
          Row(
            children: [
              KiAvatar(lecturerName),
              const SizedBox(width: 8),
              Flexible(
                child: Text(lecturerName, style: text.titleSmall!.copyWith(fontWeight: FontWeight.w700)),
              ),
              if (row.lecturer.kind == 'new') ...[const SizedBox(width: 6), KiChip(s.kimpChipNew)],
            ],
          ),
        ],
        if (row.topic.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text(row.topic, style: text.bodyMedium!.copyWith(color: dim ? SurauColors.muted : SurauColors.text)),
          ),
        for (final r in reasons)
          Padding(
            padding: const EdgeInsets.only(top: 3),
            child: Text(
              r.text,
              style: text.bodySmall!.copyWith(
                color: switch (r.kind) {
                  KiReasonKind.error => SurauColors.danger,
                  KiReasonKind.warn => SurauColors.dangerInk,
                  KiReasonKind.info => SurauColors.muted,
                },
              ),
            ),
          ),
      ],
    );

    return Material(
      color: bg,
      child: InkWell(
        key: ValueKey('kimp-row-${row.id}'),
        onTap: onTap,
        child: Container(
          decoration: BoxDecoration(
            border: BorderDirectional(
              start: BorderSide(
                color: selected
                    ? SurauColors.teal
                    : blocked
                    ? SurauColors.danger
                    : Colors.transparent,
                width: 4,
              ),
              bottom: const BorderSide(color: SurauColors.line),
            ),
          ),
          padding: const EdgeInsetsDirectional.fromSTEB(4, 8, 4, 8),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(
                width: 48,
                height: 48,
                child: Checkbox(
                  key: ValueKey('kimp-row-tick-${row.id}'),
                  value: ticked,
                  onChanged: canTick ? (_) => onTick() : null,
                ),
              ),
              SizedBox(
                width: wide ? 88 : 44,
                child: Padding(padding: const EdgeInsets.only(top: 6), child: dateColumn),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Padding(padding: const EdgeInsets.only(top: 4), child: content),
              ),
              if (kiCanEdit(row))
                IconButton(
                  key: ValueKey('kimp-row-edit-${row.id}'),
                  icon: Icon(wide ? Icons.edit_rounded : Icons.chevron_right_rounded),
                  tooltip: s.kimpEditTitle,
                  onPressed: onEdit,
                ),
              if (!kiCanEdit(row)) const SizedBox(width: 8),
            ],
          ),
        ),
      ),
    );
  }
}

/// Weekday and date used by the editor: "Selasa, 8 Disember 2026" in the language of the app.
String kiLongDate(BuildContext context, DateTime d) {
  final s = S.of(context);
  return kiIso(s, '${weekdayLong(s, d.weekday)}${kiComma(s)}${d.day} ${_monthLong(s, d.month)} ${d.year}');
}

String _monthLong(S s, int m) => switch (m) {
  1 => s.ra2Month1,
  2 => s.ra2Month2,
  3 => s.ra2Month3,
  4 => s.ra2Month4,
  5 => s.ra2Month5,
  6 => s.ra2Month6,
  7 => s.ra2Month7,
  8 => s.ra2Month8,
  9 => s.ra2Month9,
  10 => s.ra2Month10,
  11 => s.ra2Month11,
  _ => s.ra2Month12,
};

/// "6 Dis" style date of an ISO day; the text itself when it is not a date.
String kiShortDay(S s, String iso) {
  final d = DateTime.tryParse(iso);
  return d == null ? iso : kiIso(s, '${d.day} ${monthShort(s, d.month)}');
}

/// "4 Dis 2026" of an ISO day.
String kiDateYear(S s, String iso) {
  final d = DateTime.tryParse(iso);
  return d == null ? iso : kiIso(s, '${d.day} ${monthShort(s, d.month)} ${d.year}');
}

String kiMonthLong(S s, int m) => _monthLong(s, m);
