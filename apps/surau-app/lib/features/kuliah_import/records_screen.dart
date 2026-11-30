// Import records (mockup screen 10): every import of this surau with its counts, who and when, and "Batalkan import".
// An undo is confirmed first; one the cloud refuses (a lecture of the import was edited since) names the lecture, who
// changed it and when, and offers to open that lecture.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/router.dart';
import '../../app/shell.dart';
import '../../app/theme.dart';
import '../../features/prayer/prayer_names.dart' show monthShort;
import '../../l10n/generated/s.dart';
import '../../screens/widgets/pieces.dart';
import 'ki_common.dart' show kiComma, kiIso;
import 'models.dart';
import 'providers.dart';
import 'review_controller.dart' show kuliahDoorOpen;
import 'row_tile.dart';

/// The records of earlier imports. Open the door first (the screen does).
final kuliahImportRecordsProvider = FutureProvider.autoDispose<List<KiRecord>>(retry: (_, _) => null, (ref) async {
  final repo = await kuliahDoorOpen(ref);
  return repo.imports();
});

String _stamp(S s, DateTime t) {
  final l = t.toLocal();
  return kiIso(
    s,
    '${l.day} ${monthShort(s, l.month)} ${l.year}${kiComma(s)}${l.hour.toString().padLeft(2, '0')}:${l.minute.toString().padLeft(2, '0')}',
  );
}

class KuliahImportRecordsScreen extends ConsumerWidget {
  const KuliahImportRecordsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final list = ref.watch(kuliahImportRecordsProvider);
    return ShellPage(
      title: s.kimpRecordsLink,
      backTo: AppRoutes.contentFor('kuliah'),
      body: list.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  e is KiError && (e.code == 'offline' || e.code == 'waking') ? s.kimpOfflineTitle : s.errorUnknown,
                  style: text.titleMedium,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 12),
                FilledButton(
                  key: const ValueKey('kimp-retry'),
                  onPressed: () => ref.invalidate(kuliahImportRecordsProvider),
                  child: Text(s.kimpTryAgain),
                ),
              ],
            ),
          ),
        ),
        data: (records) => SurauTheme.page(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 0, 4, 12),
              child: Text(s.kimpRecIntro, style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
            ),
            for (final r in records) _RecordCard(record: r),
          ],
        ),
      ),
    );
  }
}

class _RecordCard extends ConsumerStatefulWidget {
  const _RecordCard({required this.record});

  final KiRecord record;

  @override
  ConsumerState<_RecordCard> createState() => _RecordCardState();
}

class _RecordCardState extends ConsumerState<_RecordCard> {
  bool _busy = false;

  Future<void> _undo() async {
    final s = S.of(context);
    final r = widget.record;
    if (_busy) return;
    final ok = await confirmDialog(
      context,
      title: s.kimpUndoTitle,
      body: s.kimpUndoBody(r.lectures, kiIso(s, r.fileName)),
      confirm: s.kimpRecUndo,
      destructive: true,
      extra: Text(s.kimpUndoBody2),
    );
    if (!ok || !mounted) return;
    await _doUndo();
  }

  Future<void> _doUndo() async {
    final s = S.of(context);
    final r = widget.record;
    setState(() => _busy = true);
    final repo = ref.read(kuliahImportRepositoryProvider);
    try {
      final out = await repo!.undo(r.id);
      ref.invalidate(kuliahImportRecordsProvider);
      ref.invalidate(kuliahImportStateProvider);
      if (mounted) toast(context, s.kimpUndoDone(out.lecturesRemoved, out.lecturersRemoved));
    } on KiError catch (e) {
      if (!mounted) return;
      if (e.code == 'undo_blocked') {
        await _showBlocked(e);
      } else if (e.code == 'already_undone') {
        ref.invalidate(kuliahImportRecordsProvider);
      } else {
        await _showFailed();
      }
    } on Object {
      if (mounted) await _showFailed();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// The undo did not go through (no connection, the cloud said no): its own line and "Cuba lagi", which asks again
  /// without the confirm. Nothing was undone.
  Future<void> _showFailed() async {
    final s = S.of(context);
    final again = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        key: const ValueKey('kimp-undo-failed'),
        title: Text(s.kimpUndoFailedTitle),
        content: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 420), child: Text(s.kimpUndoFailed)),
        actions: [
          TextButton(
            key: const ValueKey('kimp-undo-failed-close'),
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(s.actionClose),
          ),
          FilledButton(
            key: const ValueKey('kimp-undo-failed-retry'),
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(s.kimpTryAgain),
          ),
        ],
      ),
    );
    if (again == true && mounted) await _doUndo();
  }

  Future<void> _showBlocked(KiError e) async {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final date = e.detail['date'] is String ? e.detail['date'] as String : '';
    final by = e.detail['by'] is String ? e.detail['by'] as String : '';
    final atRaw = e.detail['at'];
    final at = atRaw is String ? DateTime.tryParse(atRaw) : null;
    final itemId = e.detail['itemId'] is String ? e.detail['itemId'] as String : null;
    final dateText = kiDateYear(s, date);
    final open = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        key: const ValueKey('kimp-undo-blocked'),
        title: Text(s.kimpUndoBlockedTitle),
        content: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(s.kimpUndoBlockedBody(dateText, kiIso(s, by), at == null ? '' : _stamp(s, at))),
              const SizedBox(height: 12),
              Text(s.kimpUndoBlockedBody2, style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
            ],
          ),
        ),
        actionsOverflowButtonSpacing: 8,
        actions: [
          if (itemId != null)
            TextButton(
              key: const ValueKey('kimp-undo-blocked-open'),
              onPressed: () => Navigator.of(context).pop(true),
              child: Text(s.kimpUndoBlockedOpen(dateText)),
            ),
          FilledButton(
            key: const ValueKey('kimp-undo-blocked-ok'),
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(s.kimpUnderstood),
          ),
        ],
      ),
    );
    if (open == true && itemId != null && mounted) context.go(AppRoutes.contentItemFor('kuliah', itemId));
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final r = widget.record;
    Widget row(String k, String v, {Key? key, bool bold = false}) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 130,
            child: Text(k, style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
          ),
          Expanded(
            child: Text(
              v,
              key: key,
              style: text.bodyMedium!.copyWith(fontWeight: bold ? FontWeight.w800 : FontWeight.w400),
            ),
          ),
        ],
      ),
    );
    return Opacity(
      opacity: r.undone ? 0.75 : 1,
      child: Card(
        key: ValueKey('kimp-record-${r.id}'),
        margin: const EdgeInsets.only(bottom: 12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(r.kind == 'pdf' ? Icons.picture_as_pdf_rounded : Icons.image_rounded, color: SurauColors.teal),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      r.fileName,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: text.titleSmall!.copyWith(fontWeight: FontWeight.w800),
                    ),
                  ),
                  const SizedBox(width: 8),
                  r.undone
                      ? KiChip(
                          s.kimpRecUndone(_stampDate(s, r.undoneAt!)),
                          color: SurauColors.paperDeep,
                          ink: SurauColors.muted,
                        )
                      : KiChip(s.kimpRecActive, color: SurauColors.successSoft, ink: SurauColors.success),
                ],
              ),
              const SizedBox(height: 8),
              row(s.kimpRecLectures, '${r.lectures}', bold: true),
              row(s.kimpRecNewLecturers, '${r.newLecturers}', bold: true),
              row(s.kimpRecRange, s.kimpConfirmRange(kiDateYear(s, r.dateFrom), kiDateYear(s, r.dateTo))),
              row(s.kimpRecBy, kiIso(s, r.byName)),
              row(s.kimpRecWhen, _stamp(s, r.createdAt)),
              if (!r.undone) ...[
                const SizedBox(height: 10),
                OutlinedButton(
                  key: ValueKey('kimp-undo-${r.id}'),
                  onPressed: _busy ? null : _undo,
                  child: Text(s.kimpRecUndo),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  String _stampDate(S s, DateTime t) {
    final l = t.toLocal();
    return kiIso(s, '${l.day} ${monthShort(s, l.month)} ${l.year}');
  }
}
