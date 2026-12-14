// The editor of one row: date, slot, time, topic and lecturer. The member works on a copy; "Simpan" hands the copy back
// to the review. A lecturer is an existing one, one of the near matches the cloud offered (none chosen first), or a new
// one with the cropped face, a round preview as it will look on the TV, and accept or reject the picture.

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/decode_size.dart';
import '../../app/providers.dart' show appDepsProvider, rolesProvider;
import '../../app/router.dart';
import '../../app/theme.dart';
import '../../content/image_bg.dart' show pictureSize;
import '../../features/labels.dart' show appLangOf, contentChoiceLabel;
import '../../features/labels_content.dart' show slotLabelsMs;
import '../../features/prayer/prayer_names.dart' show monthShort, prayerName;
import '../../features/shell/permissions.dart' show canSee;
import '../../l10n/generated/s.dart';
import 'ki_common.dart' show kiComma, kiIso, kiLtr;
import 'lecturer_pick_sheet.dart';
import 'models.dart';
import 'poster_view.dart';
import 'review_controller.dart';
import 'row_tile.dart';
import 'time_how_sheet.dart';

/// A text button that starts where the text above it starts (no inset of its own), so the column stays aligned.
final ButtonStyle _flushButton = TextButton.styleFrom(
  alignment: AlignmentDirectional.centerStart,
  padding: const EdgeInsetsDirectional.symmetric(vertical: 12),
);

/// Opens the editor of [rowId] as a full screen page. The edit is committed to the review when the member saves.
Future<void> showKiRowEditor(BuildContext context, String jobId, String rowId) => Navigator.of(context).push<void>(
  MaterialPageRoute(
    fullscreenDialog: true,
    builder: (_) => KiRowEditPage(jobId: jobId, rowId: rowId),
  ),
);

class KiRowEditPage extends ConsumerStatefulWidget {
  const KiRowEditPage({super.key, required this.jobId, required this.rowId});

  final String jobId;
  final String rowId;

  @override
  ConsumerState<KiRowEditPage> createState() => _KiRowEditPageState();
}

class _KiRowEditPageState extends ConsumerState<KiRowEditPage> {
  late KiRow _original;
  late KiRow _row;
  late final TextEditingController _label;
  late final TextEditingController _time;
  late final TextEditingController _topic;
  late final TextEditingController _newName;
  bool _face = false;

  /// "Guna masa ini untuk ... baris": the time set here goes to the other rows of the month with no prayer times.
  bool _useForMonth = false;

  KiReviewState get _st => ref.read(kiReviewProvider(widget.jobId));

  @override
  void initState() {
    super.initState();
    final st = ref.read(kiReviewProvider(widget.jobId));
    _original = st.rowOf(widget.rowId)!;
    _row = _original;
    _face = st.faces.contains(widget.rowId);
    _label = TextEditingController(text: _row.label);
    _time = TextEditingController(text: _row.time ?? '');
    _topic = TextEditingController(text: _row.topic);
    _newName = TextEditingController(text: _row.lecturer.kind == 'new' ? _row.lecturer.name ?? '' : '');
  }

  @override
  void dispose() {
    _label.dispose();
    _time.dispose();
    _topic.dispose();
    _newName.dispose();
    super.dispose();
  }

  static String _yearMonth(DateTime d) => '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}';

  bool get _timeValid => _time.text.trim().isEmpty || kiValidTime(_time.text.trim());

  /// A new lecturer needs a name of at least [kiMinNameLength] characters: Simpan waits and the field says so.
  bool get _nameShort => _row.lecturer.kind == 'new' && kiNameTooShort(_newName.text);

  void _syncTime() {
    final t = _row.time ?? '';
    if (_time.text != t && (_row.timeSource == KiTimeSource.computed || _row.timeSource == KiTimeSource.missing)) {
      _time.text = t;
    }
  }

  Future<void> _pickDate() async {
    final d = _st.draft;
    final cur = _row.date == null ? null : DateTime.tryParse(_row.date!);
    final deps = ref.read(appDepsProvider);
    final w = kiDateWindow(deps.toLocal(deps.now()));
    final first = w.first;
    final last = w.last;
    final month = DateTime(d.year, d.month, 1);
    final initial = cur != null && !cur.isBefore(first) && !cur.isAfter(last)
        ? cur
        : (month.isBefore(first) ? first : (month.isAfter(last) ? last : month));
    final picked = await showDatePicker(context: context, initialDate: initial, firstDate: first, lastDate: last);
    if (picked == null || !mounted) return;
    final iso =
        '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    setState(() {
      _row = kiSetDate(d, _row, iso);
      _syncTime();
    });
  }

  void _slot(String slot) => setState(() {
    _row = kiSetSlot(_st.draft, _row, slot);
    _syncTime();
  });

  void _onTime(String v) => setState(() {
    final t = v.trim();
    if (t.isEmpty || kiValidTime(t)) _row = kiSetTime(_row, t);
  });

  Future<void> _pickOther() async {
    final stored = ref.read(kiStoredLecturersProvider);
    final id = await showKiLecturerPicker(context, stored.values);
    if (id == null || !mounted) return;
    setState(() {
      _row = kiChooseExisting(_row, id);
      _face = false;
    });
  }

  void _save() {
    var r = _row;
    final label = _label.text.trim();
    if (label.isNotEmpty && label != _original.label) r = kiSetLabel(r, label);
    final topic = _topic.text.trim();
    if (topic != _original.topic.trim()) r = kiSetTopic(r, topic);
    if (r.lecturer.kind == 'new') {
      final name = _newName.text.trim();
      if (name.isNotEmpty && name != (r.lecturer.name ?? '')) r = kiChooseNew(r, name);
    }
    final ctl = ref.read(kiReviewProvider(widget.jobId).notifier);
    ctl.commit(r, faceAccepted: r.lecturer.kind == 'new' ? _face : false);
    final date = r.date == null ? null : DateTime.tryParse(r.date!);
    if (_useForMonth && date != null && r.time != null && r.timeSource == KiTimeSource.manual) {
      ctl.setTimeForMissing(_yearMonth(date), r.time!);
    }
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final st = ref.watch(kiReviewProvider(widget.jobId));
    final draft = st.draft;
    final d = _row.date == null ? null : DateTime.tryParse(_row.date!);
    final noPrayer = _row.flags.contains(KiFlag.noPrayerTime);
    final pendingSlot = _row.flags.contains(KiFlag.chooseSlot);

    Widget section(String title, Widget child, {Color? tint, Color? bar, Key? key}) => Container(
      key: key,
      decoration: BoxDecoration(
        color: tint ?? SurauColors.card,
        border: BorderDirectional(
          start: BorderSide(color: bar ?? Colors.transparent, width: 4),
          bottom: const BorderSide(color: SurauColors.line),
        ),
      ),
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: text.titleSmall!.copyWith(color: SurauColors.muted, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          child,
        ],
      ),
    );

    // The row started without prayer times: the time titles, the month control and the button keep that while typing.
    final needsTime = _original.flags.contains(KiFlag.noPrayerTime);
    final monthMissing = needsTime && d != null
        ? st.rows
              .where(
                (r) =>
                    r.isLecture &&
                    r.state != KiRowState.duplicate &&
                    r.time == null &&
                    r.date != null &&
                    r.date!.startsWith(_yearMonth(d)) &&
                    !r.flags.contains(KiFlag.chooseSlot),
              )
              .length
        : 0;
    final lecturerBody = _lecturerSection(context, st);
    final lastDay = draft.prayerByDate.keys.isEmpty ? null : (draft.prayerByDate.keys.toList()..sort()).last;

    return Scaffold(
      appBar: AppBar(title: Text(s.kimpEditTitle)),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: SurauTheme.contentMaxWidth),
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                    children: [
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                s.kimpFromPoster,
                                key: const ValueKey('kimp-from-poster'),
                                style: text.titleSmall!.copyWith(fontWeight: FontWeight.w800),
                              ),
                              if (d != null) Text(kiLongDate(context, d), style: text.titleSmall),
                              Text(_original.label, style: text.bodyMedium),
                              if (_original.lecturerText.isNotEmpty)
                                Text(
                                  s.kimpPosterName(kiIso(s, _original.lecturerText)),
                                  style: text.bodyMedium!.copyWith(color: SurauColors.muted),
                                ),
                              if (_original.topic.isNotEmpty)
                                Text(_original.topic, style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
                            ],
                          ),
                        ),
                      ),
                      if (noPrayer && d != null) ...[
                        const SizedBox(height: 12),
                        Container(
                          key: const ValueKey('kimp-noprayer'),
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: SurauColors.dangerSoft,
                            borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
                          ),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Icon(Icons.error_rounded, color: SurauColors.danger),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  s.kimpNoPrayerBody(
                                    kiLongDate(context, d),
                                    lastDay == null ? '' : kiDateYear(s, lastDay),
                                  ),
                                  style: text.bodyMedium!.copyWith(color: SurauColors.dangerInk),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                      const SizedBox(height: 12),
                      Card(
                        clipBehavior: Clip.antiAlias,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            section(
                              s.kimpEditDate,
                              OutlinedButton.icon(
                                key: const ValueKey('kimp-edit-date'),
                                onPressed: _pickDate,
                                icon: const Icon(Icons.calendar_month_rounded),
                                label: Align(
                                  alignment: AlignmentDirectional.centerStart,
                                  child: Text(d == null ? '' : kiLongDate(context, d)),
                                ),
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size.fromHeight(SurauTheme.minTapSize),
                                ),
                              ),
                            ),
                            section(
                              s.kimpEditLabel,
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  TextField(
                                    key: const ValueKey('kimp-edit-label'),
                                    controller: _label,
                                    maxLength: 60,
                                    decoration: const InputDecoration(isDense: true, counterText: ''),
                                  ),
                                  const SizedBox(height: 8),
                                  Wrap(
                                    spacing: 8,
                                    runSpacing: 8,
                                    children: [
                                      for (final slot in kiSlots)
                                        ChoiceChip(
                                          key: ValueKey('kimp-slot-$slot'),
                                          label: Text(
                                            contentChoiceLabel(
                                              'kuliah',
                                              'slot',
                                              slot,
                                              appLangOf(context),
                                              ms: slotLabelsMs[slot] ?? slot,
                                            ),
                                          ),
                                          selected: !pendingSlot && _row.slot == slot,
                                          onSelected: (_) => _slot(slot),
                                        ),
                                    ],
                                  ),
                                  if (pendingSlot)
                                    Padding(
                                      padding: const EdgeInsets.only(top: 8),
                                      child: Text(
                                        s.kimpWhyChooseSlot,
                                        style: text.bodySmall!.copyWith(color: SurauColors.dangerInk),
                                      ),
                                    ),
                                ],
                              ),
                              tint: pendingSlot ? SurauColors.goldSoft : null,
                              bar: pendingSlot ? SurauColors.gold : null,
                            ),
                            section(
                              needsTime ? s.kimpEditTimeRequired : s.kimpEditTime,
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      SizedBox(
                                        width: 170,
                                        child: TextField(
                                          key: const ValueKey('kimp-edit-time'),
                                          controller: _time,
                                          keyboardType: TextInputType.datetime,
                                          inputFormatters: [
                                            FilteringTextInputFormatter.allow(RegExp(r'[0-9:]')),
                                            LengthLimitingTextInputFormatter(5),
                                          ],
                                          onChanged: _onTime,
                                          decoration: InputDecoration(
                                            hintText: s.kimpEditTimeHint,
                                            isDense: true,
                                            errorText: _timeValid ? null : ' ',
                                            errorStyle: const TextStyle(height: 0, fontSize: 0),
                                          ),
                                          style: text.titleMedium!.copyWith(fontWeight: FontWeight.w800),
                                        ),
                                      ),
                                      const SizedBox(width: 12),
                                      if (_row.timeSource == KiTimeSource.computed && _row.prayerTime != null)
                                        Expanded(
                                          child: Text(
                                            s.kimpEditTimeComputed(
                                              prayerName(s, _row.slot),
                                              kiLtr(s, _row.prayerTime!),
                                              draft.gapMinutes,
                                              draft.roundMinutes,
                                            ),
                                            key: const ValueKey('kimp-time-computed'),
                                            style: text.bodySmall!.copyWith(color: SurauColors.muted),
                                          ),
                                        ),
                                    ],
                                  ),
                                  TextButton(
                                    key: const ValueKey('kimp-time-how'),
                                    style: _flushButton,
                                    onPressed: () => showKiTimeHow(context, draft, _row),
                                    child: Text(s.kimpEditTimeHow),
                                  ),
                                  if (needsTime && d != null && monthMissing >= 2)
                                    Padding(
                                      padding: const EdgeInsets.only(top: 4),
                                      child: Row(
                                        children: [
                                          Expanded(
                                            child: Text(
                                              s.kimpUseTimeForMissing(monthMissing, kiMonthLong(s, d.month)),
                                              style: text.titleSmall!.copyWith(fontWeight: FontWeight.w700),
                                            ),
                                          ),
                                          const SizedBox(width: 8),
                                          Switch(
                                            key: const ValueKey('kimp-use-time-month'),
                                            value: _useForMonth,
                                            onChanged: (v) => setState(() => _useForMonth = v),
                                          ),
                                        ],
                                      ),
                                    ),
                                  if (noPrayer && d != null) ...[
                                    const SizedBox(height: 4),
                                    // Only a person who may import prayer times is sent there.
                                    if (canSee(ref.watch(rolesProvider), 'prayer:import')) ...[
                                      OutlinedButton(
                                        key: const ValueKey('kimp-noprayer-import'),
                                        onPressed: () => context.go(AppRoutes.prayerImport),
                                        child: Text(s.kimpNoPrayerAction('${d.year}')),
                                      ),
                                      Padding(
                                        padding: const EdgeInsets.only(top: 6),
                                        child: Text(
                                          s.kimpNoPrayerActionHint(_expiry(s, st.job.expiresAt)),
                                          style: text.bodySmall!.copyWith(color: SurauColors.muted),
                                        ),
                                      ),
                                    ],
                                  ],
                                ],
                              ),
                              tint: noPrayer ? SurauColors.dangerSoft : null,
                              bar: noPrayer ? SurauColors.danger : null,
                            ),
                            section(
                              s.kimpEditTopic,
                              TextField(
                                key: const ValueKey('kimp-edit-topic'),
                                controller: _topic,
                                minLines: 1,
                                maxLines: 4,
                                maxLength: 200,
                                decoration: const InputDecoration(isDense: true, counterText: ''),
                              ),
                              tint: _row.flags.contains(KiFlag.lowTopic) ? SurauColors.goldSoft : null,
                              bar: _row.flags.contains(KiFlag.lowTopic) ? SurauColors.gold : null,
                            ),
                            lecturerBody,
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
              child: FilledButton(
                key: const ValueKey('kimp-edit-save'),
                onPressed: _timeValid && !_nameShort ? _save : null,
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(SurauTheme.minTapSize)),
                child: Text(needsTime ? s.kimpEditTimeSave : s.kimpConfirmSave),
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _expiry(S s, DateTime t) {
    final l = t.toLocal();
    return kiIso(
      s,
      '${l.day} ${monthShort(s, l.month)}${kiComma(s)}${l.hour.toString().padLeft(2, '0')}:${l.minute.toString().padLeft(2, '0')}',
    );
  }

  Widget _lecturerSection(BuildContext context, KiReviewState st) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final stored = ref.watch(kiStoredLecturersProvider);
    final l = _row.lecturer;
    final low = _row.flags.contains(KiFlag.lowLecturer);

    Widget wrap(Widget child, {bool yellow = false}) => Container(
      key: const ValueKey('kimp-edit-lecturer'),
      color: yellow || low ? SurauColors.goldSoft : SurauColors.card,
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            s.kimpEditLecturer,
            style: text.titleSmall!.copyWith(color: SurauColors.muted, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          child,
        ],
      ),
    );

    Widget otherButton() => TextButton.icon(
      key: const ValueKey('kimp-pick-other'),
      style: _flushButton,
      onPressed: _pickOther,
      icon: const Icon(Icons.search_rounded),
      label: Text(s.kimpNearPickOther),
    );

    switch (l.kind) {
      case 'existing':
        final name = stored[l.id]?.name ?? _row.lecturerText;
        return wrap(
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  KiAvatar(name, size: 36),
                  const SizedBox(width: 10),
                  Flexible(
                    child: Text(name, style: text.titleSmall!.copyWith(fontWeight: FontWeight.w700)),
                  ),
                ],
              ),
              otherButton(),
            ],
          ),
        );
      case 'near':
        return wrap(
          yellow: true,
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(s.kimpNearTitle, style: text.titleSmall!.copyWith(fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              Text(s.kimpWhyNear, style: text.bodySmall!.copyWith(color: SurauColors.dangerInk)),
              const SizedBox(height: 8),
              for (final id in l.candidates)
                _Choice(
                  key: ValueKey('kimp-near-$id'),
                  selected: false,
                  title: stored[id]?.name ?? id,
                  subtitle: s.kimpNearExisting,
                  avatar: stored[id]?.name ?? id,
                  onTap: () => setState(() => _row = kiChooseExisting(_row, id)),
                ),
              _Choice(
                key: const ValueKey('kimp-near-new'),
                selected: false,
                title: s.kimpNearNew(l.name ?? _row.lecturerText),
                subtitle: s.kimpNewNote,
                avatar: l.name ?? _row.lecturerText,
                onTap: () => setState(() {
                  _row = kiChooseNew(_row, l.name ?? _row.lecturerText);
                  _newName.text = _row.lecturer.name ?? '';
                }),
              ),
              otherButton(),
            ],
          ),
        );
      case 'new':
        return wrap(
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(s.kimpNewNote, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
              const SizedBox(height: 8),
              TextField(
                key: const ValueKey('kimp-new-name'),
                controller: _newName,
                maxLength: 80,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  isDense: true,
                  counterText: '',
                  errorText: _nameShort ? s.kimpNameShort : null,
                ),
              ),
              if (_row.faceIndex != null) _faceCard(context, st),
              otherButton(),
            ],
          ),
        );
      default:
        return wrap(
          yellow: true,
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(s.kimpWhyNoLecturer, style: text.bodyMedium!.copyWith(color: SurauColors.danger)),
              const SizedBox(height: 8),
              TextField(
                key: const ValueKey('kimp-new-name'),
                controller: _newName,
                maxLength: 80,
                decoration: InputDecoration(isDense: true, counterText: '', hintText: s.kimpNearNew('')),
                onSubmitted: (v) => setState(() => _row = kiChooseNew(_row, v)),
                onChanged: (v) {
                  if (v.trim().isNotEmpty) setState(() => _row = kiChooseNew(_row, v));
                },
              ),
              otherButton(),
            ],
          ),
        );
    }
  }

  Widget _faceCard(BuildContext context, KiReviewState st) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final bytes = ref.watch(kiFaceBytesProvider((widget.jobId, _row.faceIndex!)));
    Widget img(double size, {bool round = false}) {
      final child = bytes.when(
        loading: () => const Center(child: CircularProgressIndicator(strokeWidth: 2)),
        error: (_, _) => const Center(child: Icon(Icons.broken_image_outlined, color: SurauColors.muted)),
        data: (b) => Image.memory(b, fit: BoxFit.cover, gaplessPlayback: true, cacheWidth: coverDecodePx(context, Size(size, size), pictureSize(b))),
      );
      return SizedBox(
        width: size,
        height: size,
        child: round ? ClipOval(child: child) : ClipRRect(borderRadius: BorderRadius.circular(8), child: child),
      );
    }

    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Container(
        key: const ValueKey('kimp-face-card'),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          border: Border.all(color: _face ? SurauColors.teal : SurauColors.line),
          borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
          color: _face ? SurauColors.tealSoft : SurauColors.paper,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(s.kimpFaceTitle, style: text.titleSmall!.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 10),
            Row(
              children: [
                img(96),
                const SizedBox(width: 16),
                Column(
                  children: [
                    img(72, round: true),
                    const SizedBox(height: 4),
                    Text(s.kimpFaceOnTv, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
                  ],
                ),
              ],
            ),
            if (_row.date != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  s.kimpFaceFrom(kiDateYear(s, _row.date!)),
                  style: text.bodySmall!.copyWith(color: SurauColors.muted),
                ),
              ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _face
                    ? FilledButton.icon(
                        key: const ValueKey('kimp-face-accept'),
                        onPressed: () => setState(() => _face = true),
                        icon: const Icon(Icons.check_rounded),
                        label: Text(s.kimpFaceAccept),
                      )
                    : OutlinedButton(
                        key: const ValueKey('kimp-face-accept'),
                        onPressed: () => setState(() => _face = true),
                        child: Text(s.kimpFaceAccept),
                      ),
                TextButton(
                  key: const ValueKey('kimp-face-reject'),
                  style: _flushButton,
                  onPressed: () => setState(() => _face = false),
                  child: Text(s.kimpFaceReject),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _Choice extends StatelessWidget {
  const _Choice({
    super.key,
    required this.selected,
    required this.title,
    required this.subtitle,
    required this.avatar,
    required this.onTap,
  });

  final bool selected;
  final String title;
  final String subtitle;
  final String avatar;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: SurauColors.card,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
          side: BorderSide(color: selected ? SurauColors.teal : SurauColors.line, width: selected ? 2 : 1),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                Icon(
                  selected ? Icons.radio_button_checked_rounded : Icons.radio_button_unchecked_rounded,
                  color: SurauColors.teal,
                ),
                const SizedBox(width: 10),
                KiAvatar(avatar, size: 36),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: text.titleSmall!.copyWith(fontWeight: FontWeight.w700)),
                      Text(subtitle, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
