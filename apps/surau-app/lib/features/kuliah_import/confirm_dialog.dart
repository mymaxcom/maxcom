// Confirm: what will be saved (counts, date range, new lecturers), then saving, then success with "it will appear on the
// TV within about two minutes". A second tap while saving does nothing; a repeated answer (`repeated: true`) is shown as
// success like the first one.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/router.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import 'ki_common.dart' show kiArabic, kiIso;
import 'models.dart';
import 'providers.dart';
import 'review_controller.dart';
import 'row_tile.dart';

Future<void> showKiConfirmDialog(BuildContext context, String jobId) => showDialog<void>(
  context: context,
  barrierDismissible: false,
  builder: (_) => KiConfirmDialog(jobId: jobId),
);

enum _Phase { summary, saving, done }

class KiConfirmDialog extends ConsumerStatefulWidget {
  const KiConfirmDialog({super.key, required this.jobId});

  final String jobId;

  @override
  ConsumerState<KiConfirmDialog> createState() => _KiConfirmDialogState();
}

class _KiConfirmDialogState extends ConsumerState<KiConfirmDialog> {
  _Phase _phase = _Phase.summary;
  KiConfirmResult? _result;
  bool _failed = false;

  Future<void> _save() async {
    if (_phase != _Phase.summary) return; // a second tap while saving does nothing
    final repo = ref.read(kuliahImportRepositoryProvider);
    if (repo == null) return;
    final ctl = ref.read(kiReviewProvider(widget.jobId).notifier);
    final body = ctl.toConfirm();
    setState(() {
      _phase = _Phase.saving;
      _failed = false;
    });
    ctl.setSaving(true);
    try {
      final r = await repo.confirm(widget.jobId, body);
      ref.invalidate(kuliahImportStateProvider);
      if (!mounted) return;
      setState(() {
        _result = r;
        _phase = _Phase.done;
      });
    } on Object catch (e) {
      if (kiIsShaMismatch(e)) {
        // The file changed under the review: read the job again, which rebuilds the review.
        ref.invalidate(kuliahReviewJobProvider(widget.jobId));
        if (mounted) Navigator.of(context).pop();
        return;
      }
      if (!mounted) return;
      setState(() {
        _phase = _Phase.summary;
        _failed = true;
      });
    } finally {
      try {
        ctl.setSaving(false);
      } on Object {
        // The review was rebuilt meanwhile (the file changed): nothing to reset.
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final st = ref.watch(kiReviewProvider(widget.jobId));

    if (_phase == _Phase.saving) {
      return PopScope(
        canPop: false,
        child: AlertDialog(
          key: const ValueKey('kimp-saving'),
          content: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(width: 28, height: 28, child: CircularProgressIndicator(strokeWidth: 3)),
              const SizedBox(width: 16),
              Text(s.kimpSaving, style: text.titleMedium),
            ],
          ),
        ),
      );
    }

    if (_phase == _Phase.done) {
      final r = _result!;
      return AlertDialog(
        key: const ValueKey('kimp-done'),
        icon: const Icon(Icons.check_circle_rounded, color: SurauColors.success, size: 40),
        title: Text(s.kimpDoneTitle(r.lectures)),
        content: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 420), child: Text(s.kimpDoneTv)),
        actionsOverflowButtonSpacing: 8,
        actions: [
          TextButton(
            key: const ValueKey('kimp-done-records'),
            onPressed: () {
              Navigator.of(context).pop();
              context.go(AppRoutes.kuliahImportRecords);
            },
            child: Text(s.kimpDoneRecords),
          ),
          FilledButton(
            key: const ValueKey('kimp-done-see'),
            onPressed: () {
              Navigator.of(context).pop();
              context.go(AppRoutes.contentFor('kuliah'));
            },
            child: Text(s.kimpDoneSee),
          ),
        ],
      );
    }

    final rows = st.toSave;
    final dates = [for (final r in rows) r.date!]..sort();
    final names = <String, ({String name, bool face})>{};
    for (final r in rows) {
      if (r.lecturer.kind != 'new') continue;
      final name = (r.lecturer.name ?? '').trim();
      final k = kiNameKey(name);
      final had = names[k];
      names[k] = (name: had?.name ?? name, face: (had?.face ?? false) || st.faces.contains(r.id));
    }

    Widget line(String title, int count, {String? sub, Key? key}) => Padding(
      key: key,
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: text.bodyMedium),
                if (sub != null) Text(sub, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
              ],
            ),
          ),
          Text('$count', style: text.titleMedium!.copyWith(fontWeight: FontWeight.w800)),
        ],
      ),
    );

    return AlertDialog(
      key: const ValueKey('kimp-confirm'),
      title: Text(s.kimpConfirmTitle),
      content: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
                decoration: BoxDecoration(
                  color: SurauColors.paper,
                  borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
                ),
                child: Column(
                  children: [
                    line(
                      s.kimpConfirmNew,
                      rows.length,
                      key: const ValueKey('kimp-confirm-new'),
                      sub: dates.isEmpty
                          ? null
                          : s.kimpConfirmRange(kiDateYear(s, dates.first), kiDateYear(s, dates.last)),
                    ),
                    const Divider(height: 1),
                    line(
                      s.kimpConfirmLecturers,
                      names.length,
                      key: const ValueKey('kimp-confirm-lecturers'),
                      sub: names.isEmpty
                          ? null
                          : names.values
                                .map(
                                  (n) => n.face
                                      ? s.kimpConfirmLecturerFace(kiIso(s, n.name))
                                      : s.kimpConfirmLecturerNoFace(kiIso(s, n.name)),
                                )
                                .join(kiArabic(s) ? '، ' : ', '),
                    ),
                    const Divider(height: 1),
                    line(s.kimpConfirmSkipDup, st.countDuplicates, key: const ValueKey('kimp-confirm-dup')),
                    const Divider(height: 1),
                    line(s.kimpConfirmSkipOther, st.countNotLecture, key: const ValueKey('kimp-confirm-other')),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Text(s.kimpConfirmNote, style: text.bodyMedium),
              if (_failed) ...[
                const SizedBox(height: 8),
                Text(
                  s.kimpConfirmFailed,
                  key: const ValueKey('kimp-confirm-error'),
                  style: text.bodyMedium!.copyWith(color: SurauColors.danger),
                ),
              ],
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          key: const ValueKey('kimp-confirm-cancel'),
          onPressed: () => Navigator.of(context).pop(),
          child: Text(s.actionCancel),
        ),
        FilledButton(
          key: const ValueKey('kimp-confirm-save'),
          onPressed: _save,
          child: Text(_failed ? s.kimpTryAgain : s.kimpConfirmSave),
        ),
      ],
    );
  }
}
