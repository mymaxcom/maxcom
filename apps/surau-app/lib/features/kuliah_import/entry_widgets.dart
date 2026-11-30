// The way into the timetable import from the lecture list (mockup screen 1): the "Import jadual" card beside "Tambah
// kuliah", the "Rekod import" link, and a strip above them while a timetable is being read or waits to be checked.
// The strip is read quietly: only when the cloud can be asked without a PIN or a wake (see `kuliahImportStateProvider`),
// once when the list opens and again when the app comes back to the front. No phone notification (K15).

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/router.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import 'ki_common.dart';
import 'models.dart';
import 'providers.dart';

class KuliahImportEntry extends ConsumerStatefulWidget {
  const KuliahImportEntry({super.key, required this.addLabel, required this.onAdd});

  /// The words of the "Tambah kuliah" card ("Tambah kuliah").
  final String addLabel;
  final VoidCallback onAdd;

  @override
  ConsumerState<KuliahImportEntry> createState() => _KuliahImportEntryState();
}

class _KuliahImportEntryState extends ConsumerState<KuliahImportEntry> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) ref.invalidate(kuliahImportStateProvider);
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final st = ref.watch(kuliahImportStateProvider).value;
    final ready = st?.ready;
    final active = st?.active;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (ready != null) ...[
          KiReadyStrip(job: ready),
          const SizedBox(height: 12),
        ] else if (active != null) ...[
          _ReadingStrip(job: active),
          const SizedBox(height: 12),
        ],
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(
                child: _EntryCard(
                  key: const ValueKey('kimp-entry-button'),
                  icon: Icons.upload_rounded,
                  title: s.kimpEntryButton,
                  hint: s.kimpEntryButtonHint,
                  filled: true,
                  onTap: () => context.go(AppRoutes.kuliahImport),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _EntryCard(
                  key: const ValueKey('content-add'),
                  icon: Icons.add_rounded,
                  title: widget.addLabel,
                  hint: s.kimpAddHint,
                  filled: false,
                  onTap: widget.onAdd,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Card(
          margin: EdgeInsets.zero,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: const ValueKey('kimp-records-link'),
            onTap: () => context.go(AppRoutes.kuliahImportRecords),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: SurauTheme.minTapSize),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                child: Row(
                  children: [
                    const Icon(Icons.history_rounded, color: SurauColors.teal),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Text(s.kimpRecordsLink, style: text.titleSmall!.copyWith(color: SurauColors.teal)),
                    ),
                    const Icon(Icons.chevron_right_rounded, color: SurauColors.outline),
                  ],
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 16),
      ],
    );
  }
}

class _EntryCard extends StatelessWidget {
  const _EntryCard({
    super.key,
    required this.icon,
    required this.title,
    this.hint,
    required this.filled,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String? hint;
  final bool filled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final fg = filled ? SurauColors.ink : SurauColors.teal;
    return Material(
      color: filled ? SurauColors.gold : SurauColors.card,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(SurauTheme.radiusCard),
        side: filled ? BorderSide.none : const BorderSide(color: SurauColors.teal),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: SurauTheme.minTapSize),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(icon, color: fg),
                const SizedBox(height: 10),
                Text(title, style: text.titleSmall!.copyWith(color: fg)),
                if (hint != null) ...[
                  const SizedBox(height: 2),
                  Text(hint!, style: text.bodySmall!.copyWith(color: filled ? SurauColors.ink : SurauColors.muted)),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// "Jadual sedang dibaca": opens the job's own screen.
class _ReadingStrip extends ConsumerWidget {
  const _ReadingStrip({required this.job});

  final KiJob job;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    return Material(
      key: const ValueKey('kimp-strip-reading'),
      color: SurauColors.tealSoft.withValues(alpha: 0.7),
      borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.go(kiJobPath(job.id)),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Padding(padding: EdgeInsets.only(top: 2), child: KiSpinner(size: 22)),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(s.kimpStripReadingTitle, style: text.titleSmall),
                    const SizedBox(height: 2),
                    Text(
                      s.kimpStripReadingBody(kiIso(s, job.fileName), kiMomentWords(ref, s, job.createdAt)),
                      style: text.bodyMedium,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// "Jadual sudah dibaca": opens the review.
class KiReadyStrip extends ConsumerWidget {
  const KiReadyStrip({super.key, required this.job});

  final KiJob job;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final rows = job.draft?.rows.length ?? job.rowCount ?? 0;
    return Container(
      key: const ValueKey('kimp-strip-ready'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: SurauColors.goldSoft,
        borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
        border: Border.all(color: SurauColors.gold.withValues(alpha: 0.6)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Padding(
                padding: EdgeInsets.only(top: 2),
                child: Icon(Icons.check_rounded, color: SurauColors.teal),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(s.kimpStripReadyTitle, style: text.titleSmall),
                    const SizedBox(height: 2),
                    Text(
                      s.kimpStripReadyBody(kiIso(s, job.fileName), rows, kiMomentWords(ref, s, job.expiresAt)),
                      style: text.bodyMedium,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: FilledButton(
              key: const ValueKey('kimp-strip-ready-open'),
              onPressed: () => context.go(kiReviewPath(job.id)),
              child: Text(s.kimpStripReadyAction),
            ),
          ),
        ],
      ),
    );
  }
}
