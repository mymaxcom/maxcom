// What the person sees when the import did not go through (mockup screen 5), by the cloud's reason code. A code comes
// from a job that failed (`KiFailure`) or from a refused upload (`KiError`); the view is the same.
//
//   no_timetable                       reasons, "Pilih fail lain"
//   not_complete                       "Cuba lagi" on the same job (not counted again)
//   pdf_pages                          the pages sentence from `detail.pages`
//   pdf_unreadable, pdf_encrypted,
//   image_unreadable, unsupported_type the file is not one that can be read
//   too_large                          the size limit sentence
//   limit_month, limit_day             the moment it can be used again, `detail.resetAt` in the phone's own time
//   busy                               "Lihat bacaan itu" opens `detail.jobId`
//   feature_off                        the maintenance sentence
//   too_many                           the generic rate limit: "Terlalu banyak percubaan" and the wait in seconds
//   anything else (reader_unavailable, server_busy, limit_global, ...) "Bacaan tidak selesai" without the file sentence

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../../screens/widgets/pieces.dart' show ErrorLine;
import 'ki_common.dart';
import 'models.dart';

class KiFailView extends ConsumerWidget {
  const KiFailView({
    super.key,
    required this.code,
    this.detail = const {},
    this.expiresAt,
    this.limitMax,
    this.retryAfterSec,
    this.file,
    this.onRetry,
    this.onPickOther,
  });

  /// From a failed job.
  factory KiFailView.job(
    KiFailure f, {
    Key? key,
    DateTime? expiresAt,
    VoidCallback? onRetry,
    VoidCallback? onPickOther,
  }) => KiFailView(
    key: key,
    code: f.code,
    detail: {...f.detail},
    expiresAt: expiresAt,
    onRetry: onRetry,
    onPickOther: onPickOther,
  );

  /// From a refused upload.
  factory KiFailView.error(
    KiError e, {
    Key? key,
    int? limitMax,
    KiFileInfo? file,
    VoidCallback? onRetry,
    VoidCallback? onPickOther,
  }) => KiFailView(
    key: key,
    code: e.code,
    detail: e.detail,
    limitMax: limitMax,
    retryAfterSec: e.retryAfterSec,
    file: file,
    onRetry: onRetry,
    onPickOther: onPickOther,
  );

  final String code;
  final Map<String, Object?> detail;

  /// When the kept file goes (`job.expiresAt`), for the retry sentence.
  final DateTime? expiresAt;

  /// The limit of files for the period, when the code is a limit (the state of the feature says it).
  final int? limitMax;

  /// The wait the cloud asked for (`Retry-After`), for `too_many`.
  final int? retryAfterSec;

  /// The file that was sent, for the refusals that are about it.
  final KiFileInfo? file;

  /// "Cuba lagi": sends the same job again, or the same file again.
  final VoidCallback? onRetry;

  /// "Pilih fail lain".
  final VoidCallback? onPickOther;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return switch (code) {
      'no_timetable' => _none(context, s),
      'not_complete' => _retry(context, ref, s, withFile: true),
      'pdf_pages' => _refused(context, s, s.kimpRefusedPages(_int('pages') ?? 0)),
      'pdf_unreadable' ||
      'pdf_encrypted' ||
      'image_unreadable' ||
      'unsupported_type' ||
      'empty' => _refused(context, s, s.kimpRefusedType),
      'too_large' => _refused(context, s, s.kimpRefusedBig),
      'limit_month' => _limit(context, ref, s, month: true),
      'limit_day' => _limit(context, ref, s, month: false),
      'busy' => _busy(context, ref, s),
      'feature_off' => _off(context, s),
      'too_many' => _retry(context, ref, s, withFile: false, body: s.errorTooMany, waitSec: retryAfterSec),
      _ => _retry(context, ref, s, withFile: false),
    };
  }

  int? _int(String key) {
    final v = detail[key];
    return v is num ? v.toInt() : null;
  }

  DateTime? _moment(String key) {
    final v = detail[key];
    if (v is String) return DateTime.tryParse(v);
    if (v is num) return DateTime.fromMillisecondsSinceEpoch(v.toInt(), isUtc: true);
    return null;
  }

  Widget _frame(List<Widget> children) =>
      Column(key: ValueKey('kimp-fail-$code'), crossAxisAlignment: CrossAxisAlignment.stretch, children: children);

  Widget _pickOther(S s, {bool primary = true}) {
    final cb = onPickOther;
    if (cb == null) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: primary
          ? FilledButton(key: const ValueKey('kimp-pick-other'), onPressed: cb, child: Text(s.kimpChosenOther))
          : OutlinedButton(key: const ValueKey('kimp-pick-other'), onPressed: cb, child: Text(s.kimpChosenOther)),
    );
  }

  Widget _none(BuildContext context, S s) {
    final text = Theme.of(context).textTheme;
    final why = [s.kimpFailNoneWhy1, s.kimpFailNoneWhy2, s.kimpFailNoneWhy3, s.kimpFailNoneWhy4];
    return _frame([
      KiStateHeader(
        icon: Icons.priority_high_rounded,
        title: s.kimpFailNoneTitle,
        body: s.kimpFailNoneBody,
        tint: SurauColors.dangerSoft,
        iconColor: SurauColors.danger,
      ),
      Card(
        key: const ValueKey('kimp-fail-why'),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(s.kimpFailNoneWhy, style: text.titleSmall),
              const SizedBox(height: 6),
              for (final w in why)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 3),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const SizedBox(width: 18, child: Text('•')),
                      Expanded(child: Text(w, style: text.bodyMedium)),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
      const SizedBox(height: 12),
      _pickOther(s),
      const KiAddOneButton(),
    ]);
  }

  Widget _refused(BuildContext context, S s, String sentence) => KiRefusedView(
    key: ValueKey('kimp-fail-$code'),
    sentence: sentence,
    file: file?.withPages(_int('pages')),
    onPickOther: onPickOther,
  );

  Widget _retry(BuildContext context, WidgetRef ref, S s, {required bool withFile, String? body, int? waitSec}) {
    final text = Theme.of(context).textTheme;
    final until = expiresAt;
    final canSay = withFile && until != null;
    return _frame([
      KiStateHeader(
        icon: Icons.refresh_rounded,
        title: s.kimpFailRetryTitle,
        body: canSay ? s.kimpFailRetryBody(kiMomentWords(ref, s, until)) : (body ?? s.kimpFailRetryBodyPlain),
        tint: SurauColors.goldSoft,
        iconColor: kiGoldInk,
      ),
      if (waitSec != null && waitSec > 0)
        Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: Text(
            kiLtr(s, s.ageSeconds(waitSec)),
            key: const ValueKey('kimp-wait-seconds'),
            textAlign: TextAlign.center,
            style: text.bodySmall,
          ),
        ),
      if (withFile)
        Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: Text(s.kimpFailRetryNote, textAlign: TextAlign.center, style: text.bodySmall),
        ),
      if (onRetry != null)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: FilledButton.icon(
            key: const ValueKey('kimp-retry'),
            onPressed: onRetry,
            icon: const Icon(Icons.refresh_rounded),
            label: Text(s.kimpTryAgain),
          ),
        ),
      const KiAddOneButton(),
    ]);
  }

  Widget _limit(BuildContext context, WidgetRef ref, S s, {required bool month}) {
    final max = _int('max') ?? limitMax;
    final at = _moment('resetAt');
    final when = at == null ? '' : kiMomentWords(ref, s, at);
    final title = month ? s.kimpFailMonthTitle : s.kimpFailDayTitle;
    final body = max == null || at == null
        ? null
        : (month ? s.kimpFailMonthBody(max, when) : s.kimpFailDayBody(max, when));
    final text = Theme.of(context).textTheme;
    return _frame([
      KiStateHeader(
        icon: Icons.block_rounded,
        title: title,
        body: body,
        tint: SurauColors.goldSoft,
        iconColor: kiGoldInk,
      ),
      if (max != null)
        Card(
          key: const ValueKey('kimp-fail-meter'),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(month ? s.kimpQuotaMonth(max, max) : s.kimpQuotaDay(max, max), style: text.titleSmall),
                const SizedBox(height: 8),
                ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: const LinearProgressIndicator(
                    value: 1,
                    minHeight: 8,
                    color: SurauColors.danger,
                    backgroundColor: SurauColors.paperDeep,
                  ),
                ),
              ],
            ),
          ),
        ),
      const SizedBox(height: 12),
      const KiAddOneButton(),
      const KiBackButton(),
    ]);
  }

  Widget _busy(BuildContext context, WidgetRef ref, S s) {
    final by = detail['by'];
    final file = detail['fileName'];
    final at = _moment('at');
    final id = detail['jobId'];
    final body = by is String && file is String && at != null
        ? s.kimpFailBusyBody(kiIso(s, by), kiIso(s, file), kiMomentWords(ref, s, at))
        : null;
    return _frame([
      KiStateHeader(
        icon: Icons.timer_outlined,
        title: s.kimpFailBusyTitle,
        body: body,
        tint: SurauColors.goldSoft,
        iconColor: kiGoldInk,
      ),
      if (id is String && kiIsJobId(id))
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: FilledButton(
            key: const ValueKey('kimp-busy-open'),
            onPressed: () => context.go(kiJobPath(id)),
            child: Text(s.kimpFailBusyOpen),
          ),
        ),
      const KiBackButton(),
    ]);
  }

  Widget _off(BuildContext context, S s) => _frame([
    KiStateHeader(
      icon: Icons.build_circle_outlined,
      title: s.kimpFailOffTitle,
      body: s.kimpFailOffBody,
      tint: SurauColors.goldSoft,
      iconColor: kiGoldInk,
    ),
    const KiAddOneButton(),
    const KiBackButton(),
  ]);
}

/// A file the cloud (or the phone) could not take: a red line and the note that it was not counted, with "Pilih fail
/// lain".
class KiRefusedView extends StatelessWidget {
  const KiRefusedView({super.key, required this.sentence, this.file, this.onPickOther});

  final String sentence;

  /// The refused file: its name and its kind, pages and size.
  final KiFileInfo? file;
  final VoidCallback? onPickOther;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: 8),
        if (file != null) ...[
          Card(
            key: const ValueKey('kimp-refused-file'),
            margin: EdgeInsets.zero,
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  Icon(
                    file!.isPdf ? Icons.picture_as_pdf_rounded : Icons.image_rounded,
                    color: SurauColors.teal,
                    size: 30,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          kiIso(s, file!.name),
                          style: text.titleSmall,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                        Text(kiFileLine(s, file!), style: text.bodySmall),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
        ],
        ErrorLine(sentence),
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 10, 4, 14),
          child: Text(s.kimpRefusedNotCounted, key: const ValueKey('kimp-not-counted'), style: text.bodySmall),
        ),
        if (onPickOther != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: FilledButton(
              key: const ValueKey('kimp-pick-other'),
              onPressed: onPickOther,
              child: Text(s.kimpChosenOther),
            ),
          ),
        const KiAddOneButton(),
      ],
    );
  }
}
