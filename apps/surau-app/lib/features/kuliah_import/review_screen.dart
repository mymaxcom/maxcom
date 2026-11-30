// The review of a read timetable (mockup screen 6): the poster beside the rows on a wide screen, above them on a phone;
// selecting a row outlines its cell on the poster; rows grouped by week; filters all, needs attention, not a lecture;
// yellow rows need a choice or are low confidence; red rows block continuing.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/router.dart';
import '../../app/shell.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import 'confirm_dialog.dart';
import 'ki_common.dart' show KiSteps;
import 'models.dart';
import 'poster_view.dart';
import 'review_controller.dart';
import 'row_edit_sheet.dart';
import 'row_tile.dart';

/// Width from which the poster stands beside the rows.
const double kiWideFrom = 820;

class KuliahImportReviewScreen extends ConsumerWidget {
  const KuliahImportReviewScreen({super.key, required this.jobId});

  final String jobId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final job = ref.watch(kuliahReviewJobProvider(jobId));
    return ShellPage(
      title: s.kimpReviewTitle,
      backTo: AppRoutes.contentFor('kuliah'),
      body: job.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => _LoadFailed(jobId: jobId, error: e),
        data: (j) {
          if (j.status != KiJobStatus.ready || j.draft == null) {
            // Not ready (still reading, failed, saved or gone): the wait screen knows what to show.
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (context.mounted) context.go('/content/kuliah/import/$jobId');
            });
            return const Center(child: CircularProgressIndicator());
          }
          return _Review(jobId: jobId);
        },
      ),
    );
  }
}

class _LoadFailed extends ConsumerWidget {
  const _LoadFailed({required this.jobId, required this.error});

  final String jobId;
  final Object error;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final offline = error is KiError && ((error as KiError).code == 'offline' || (error as KiError).code == 'waking');
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.cloud_off_rounded, size: 40, color: SurauColors.muted),
              const SizedBox(height: 12),
              Text(offline ? s.kimpOfflineTitle : s.errorUnknown, style: text.titleMedium, textAlign: TextAlign.center),
              if (offline) ...[
                const SizedBox(height: 8),
                Text(s.kimpOfflineBody, style: text.bodyMedium, textAlign: TextAlign.center),
              ],
              const SizedBox(height: 16),
              FilledButton(
                key: const ValueKey('kimp-retry'),
                onPressed: () => ref.invalidate(kuliahReviewJobProvider(jobId)),
                child: Text(s.kimpTryAgain),
              ),
              TextButton(
                key: const ValueKey('kimp-back-kuliah'),
                onPressed: () => context.go(AppRoutes.contentFor('kuliah')),
                child: Text(s.kimpBackToKuliah),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A week of the poster: its days from [from] to [to] (clipped to the dates the poster has) and the rows in it.
class KiWeek {
  KiWeek(this.from, this.to, this.rows);

  final DateTime from;
  final DateTime to;
  final List<KiRow> rows;
}

DateTime _day(DateTime d) => DateTime(d.year, d.month, d.day);

/// Rows with a date grouped by Monday to Sunday week; the rows with no date come first with a null week. [bounds] are
/// the first and the last date of the whole poster.
({List<KiRow> undated, List<KiWeek> weeks}) kiGroupByWeek(List<KiRow> rows, List<KiRow> all) {
  final dated = [
    for (final r in all)
      if (r.date != null && DateTime.tryParse(r.date!) != null) DateTime.parse(r.date!),
  ];
  dated.sort();
  final first = dated.isEmpty ? null : _day(dated.first);
  final last = dated.isEmpty ? null : _day(dated.last);
  final undated = <KiRow>[];
  final byMonday = <DateTime, List<KiRow>>{};
  for (final r in rows) {
    final d = r.date == null ? null : DateTime.tryParse(r.date!);
    if (d == null) {
      undated.add(r);
      continue;
    }
    final day = _day(d);
    final monday = day.subtract(Duration(days: day.weekday - 1));
    byMonday.putIfAbsent(monday, () => []).add(r);
  }
  final mondays = byMonday.keys.toList()..sort();
  return (
    undated: undated,
    weeks: [
      for (final m in mondays)
        KiWeek(
          first != null && first.isAfter(m) ? first : m,
          last != null && last.isBefore(m.add(const Duration(days: 6))) ? last : m.add(const Duration(days: 6)),
          byMonday[m]!..sort((a, b) {
            final c = (a.date ?? '').compareTo(b.date ?? '');
            return c != 0 ? c : kiSlotOrder(a.slot).compareTo(kiSlotOrder(b.slot));
          }),
        ),
    ],
  );
}

int kiSlotOrder(String slot) {
  final i = kiSlots.indexOf(slot);
  return i < 0 ? kiSlots.length : i;
}

class _Review extends ConsumerStatefulWidget {
  const _Review({required this.jobId});

  final String jobId;

  @override
  ConsumerState<_Review> createState() => _ReviewState();
}

class _ReviewState extends ConsumerState<_Review> {
  int? _pageOverride;

  Future<void> _edit(String rowId) => showKiRowEditor(context, widget.jobId, rowId);

  @override
  Widget build(BuildContext context) {
    final st = ref.watch(kiReviewProvider(widget.jobId));
    return LayoutBuilder(
      builder: (context, c) {
        final wide = c.maxWidth >= kiWideFrom;
        final poster = _PosterCard(
          jobId: widget.jobId,
          st: st,
          pageOverride: _pageOverride,
          onPage: (p) => setState(() => _pageOverride = p),
        );
        final summary = _SummaryCard(st: st);
        final list = _RowList(
          jobId: widget.jobId,
          st: st,
          wide: wide,
          onEdit: _edit,
          onSelect: () => setState(() => _pageOverride = null),
        );
        if (wide) {
          return Column(
            children: [
              const Padding(padding: EdgeInsets.fromLTRB(16, 12, 16, 8), child: KiSteps(2)),
              Expanded(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(
                      width: c.maxWidth * 0.4,
                      child: ListView(
                        padding: const EdgeInsetsDirectional.fromSTEB(16, 4, 8, 16),
                        children: [poster, const SizedBox(height: 12), summary],
                      ),
                    ),
                    Expanded(
                      child: Column(
                        children: [
                          Expanded(
                            child: Padding(padding: const EdgeInsetsDirectional.fromSTEB(8, 4, 16, 0), child: list),
                          ),
                          _BottomBar(jobId: widget.jobId, st: st),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          );
        }
        return Column(
          children: [
            Expanded(
              child: list.withHeader([
                const Padding(padding: EdgeInsets.fromLTRB(16, 12, 16, 8), child: KiSteps(2)),
                poster,
                const SizedBox(height: 12),
                summary,
                const SizedBox(height: 12),
              ]),
            ),
            _BottomBar(jobId: widget.jobId, st: st),
          ],
        );
      },
    );
  }
}

class _PosterCard extends ConsumerWidget {
  const _PosterCard({required this.jobId, required this.st, required this.pageOverride, required this.onPage});

  final String jobId;
  final KiReviewState st;
  final int? pageOverride;
  final ValueChanged<int> onPage;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final pages = st.job.pages;
    if (pages.isEmpty) return const SizedBox.shrink();
    final sel = st.selected == null ? null : st.rowOf(st.selected!);
    final index = (pageOverride ?? ((sel?.page ?? 1) - 1)).clamp(0, pages.length - 1);
    final ring = sel != null && sel.page - 1 == index ? sel.face : null;
    return Card(
      key: const ValueKey('kimp-poster'),
      clipBehavior: Clip.antiAlias,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Icon(Icons.image_rounded, color: SurauColors.teal),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        st.job.fileName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: text.titleSmall!.copyWith(fontWeight: FontWeight.w800),
                      ),
                      Text(s.kimpPosterTapRow, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
                    ],
                  ),
                ),
                if (pages.length > 1) ...[
                  IconButton(
                    key: const ValueKey('kimp-poster-prev'),
                    icon: const Icon(Icons.chevron_left_rounded),
                    onPressed: index > 0 ? () => onPage(index - 1) : null,
                  ),
                  Text('${index + 1}/${pages.length}', style: text.bodySmall),
                  IconButton(
                    key: const ValueKey('kimp-poster-next'),
                    icon: const Icon(Icons.chevron_right_rounded),
                    onPressed: index < pages.length - 1 ? () => onPage(index + 1) : null,
                  ),
                ],
                TextButton.icon(
                  key: const ValueKey('kimp-poster-zoom'),
                  onPressed: () => showKiPosterZoom(
                    context,
                    jobId: jobId,
                    pageIndex: pages[index].index,
                    page: pages[index],
                    highlight: ring,
                  ),
                  icon: const Icon(Icons.zoom_in_rounded),
                  label: Text(s.kimpPosterZoom),
                ),
              ],
            ),
            const SizedBox(height: 8),
            KiPosterView(jobId: jobId, pageIndex: pages[index].index, page: pages[index], highlight: ring),
          ],
        ),
      ),
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({required this.st});

  final KiReviewState st;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final newNames = {
      for (final r in st.rows)
        if (r.isLecture && r.state != KiRowState.duplicate && r.lecturer.kind == 'new')
          kiNameKey(r.lecturer.name ?? ''),
    };
    return Card(
      key: const ValueKey('kimp-summary'),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              s.kimpSummaryFound(st.rows.length, st.countAll, st.countNotLecture),
              style: text.titleMedium!.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 4),
            Text(
              s.kimpSummaryRest(newNames.length, st.countDuplicates, st.countAttention),
              style: text.bodyMedium!.copyWith(color: SurauColors.muted),
            ),
          ],
        ),
      ),
    );
  }
}

class _RowList extends ConsumerWidget {
  const _RowList({
    required this.jobId,
    required this.st,
    required this.wide,
    required this.onEdit,
    required this.onSelect,
    this.header = const [],
  });

  final String jobId;
  final KiReviewState st;
  final bool wide;
  final Future<void> Function(String rowId) onEdit;
  final VoidCallback onSelect;
  final List<Widget> header;

  _RowList withHeader(List<Widget> h) =>
      _RowList(jobId: jobId, st: st, wide: wide, onEdit: onEdit, onSelect: onSelect, header: h);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final ctl = ref.read(kiReviewProvider(jobId).notifier);
    final stored = ref.watch(kiStoredLecturersProvider);

    String lecturerName(KiRow r) => switch (r.lecturer.kind) {
      'existing' => stored[r.lecturer.id]?.name ?? r.lecturerText,
      'new' => r.lecturer.name ?? r.lecturerText,
      'near' => r.lecturerText,
      _ => '',
    };

    Widget tile(KiRow r) => KiRowTile(
      row: r,
      ticked: st.isTicked(r),
      canTick: st.canTick(r),
      selected: st.selected == r.id,
      lecturerName: lecturerName(r),
      wide: wide,
      onTick: () => ctl.toggleTick(r.id),
      onTap: () {
        ctl.select(r.id);
        onSelect();
        // A phone has no room for a poster beside the rows: the tap opens the editor. A wide screen selects.
        if (!wide && kiCanEdit(r)) onEdit(r.id);
      },
      onEdit: () {
        ctl.select(r.id);
        onEdit(r.id);
      },
    );

    final items = <Widget>[...header];
    items.add(
      Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final (f, label, n) in [
              (KiFilter.all, s.kimpFilterAll, st.countAll),
              (KiFilter.attention, s.kimpFilterAttention, st.countAttention),
              (KiFilter.notLecture, s.kimpFilterNotLecture, st.countNotLecture),
            ])
              ChoiceChip(
                key: ValueKey('kimp-filter-${f.name}'),
                label: Text('$label $n'),
                selected: st.filter == f,
                onSelected: (_) => ctl.setFilter(f),
              ),
          ],
        ),
      ),
    );

    final groups = kiGroupByWeek(st.visible, st.rows);
    final blocks = <Widget>[];
    Widget head(String t, {Key? key}) => Container(
      key: key,
      color: SurauColors.paper,
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 6),
      child: Text(
        t,
        style: text.titleSmall!.copyWith(color: SurauColors.muted, fontWeight: FontWeight.w800),
      ),
    );
    for (final r in groups.undated) {
      blocks.add(tile(r));
    }
    // A week keeps its number whatever the filter hides.
    final weekNo = {for (final (i, w) in kiGroupByWeek(st.rows, st.rows).weeks.indexed) _iso(w.from): i + 1};
    for (final w in groups.weeks) {
      blocks.add(
        head(
          s.kimpWeekHead(weekNo[_iso(w.from)] ?? 1, kiShortDay(s, _iso(w.from)), kiShortDay(s, _iso(w.to))),
          key: ValueKey('kimp-week-${_iso(w.from)}'),
        ),
      );
      for (final r in w.rows) {
        blocks.add(tile(r));
      }
    }
    if (st.filter == KiFilter.all && st.countNotLecture > 0) {
      blocks.add(head(s.kimpFilterNotLecture, key: const ValueKey('kimp-notlecture-head')));
      for (final r in st.rows.where((r) => !r.isLecture)) {
        blocks.add(tile(r));
      }
    }
    items.add(
      Card(
        clipBehavior: Clip.antiAlias,
        margin: EdgeInsets.zero,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: blocks),
      ),
    );
    items.add(const SizedBox(height: 16));
    return ListView(
      key: const ValueKey('kimp-rows'),
      padding: EdgeInsets.fromLTRB(wide ? 0 : 16, 0, wide ? 0 : 16, 0),
      children: items,
    );
  }

  static String _iso(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
}

class _BottomBar extends ConsumerWidget {
  const _BottomBar({required this.jobId, required this.st});

  final String jobId;
  final KiReviewState st;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final blocked = st.blockedTicked;
    return Material(
      color: SurauColors.card,
      shape: const Border(top: BorderSide(color: SurauColors.line)),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      s.kimpTickedCount(st.toSave.length),
                      key: const ValueKey('kimp-ticked-count'),
                      style: text.titleSmall!.copyWith(fontWeight: FontWeight.w800),
                    ),
                    if (blocked > 0)
                      Text(
                        s.kimpContinueBlocked(blocked),
                        key: const ValueKey('kimp-continue-blocked'),
                        style: text.bodySmall!.copyWith(color: SurauColors.danger, fontWeight: FontWeight.w600),
                      ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              FilledButton(
                key: const ValueKey('kimp-continue'),
                onPressed: st.canContinue ? () => showKiConfirmDialog(context, jobId) : null,
                style: FilledButton.styleFrom(minimumSize: const Size(120, SurauTheme.minTapSize)),
                child: Text(s.kimpContinue),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
