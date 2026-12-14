// Choosing the timetable (mockup screens 2 and the start of 4): the target, the steps, the sources this phone has
// (camera, gallery, PDF), what the cloud takes, what is left of the balance, and where the file goes. A chosen file is
// shown with "Muat naik dan baca"; a file the phone refuses (size, type) says so and that it is not counted. The cloud
// door opens when the screen opens (see door_gate.dart). The upload runs here with its progress, then the job's own
// screen takes over.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/decode_size.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../../screens/widgets/pieces.dart' show SectionLabel;
import 'door_gate.dart';
import 'entry_widgets.dart' show KiReadyStrip;
import 'fail_view.dart';
import 'ki_common.dart';
import 'models.dart';
import 'no_cloud_view.dart';
import 'repository.dart';
import 'timetable_pick.dart';
import 'wait_view.dart';

/// Picks a file for [source]; replaceable in tests.
typedef KiPickFn = Future<Object?> Function(KiSource source);

/// The pickers of this phone ([pickTimetable]); a test puts its own here.
final kuliahPickProvider = Provider<KiPickFn>((ref) => pickTimetable);

/// The sources this phone offers ([kiAvailableSources]).
final kuliahPickSourcesProvider = Provider<Set<KiSource>>((ref) => kiAvailableSources());

class KuliahImportPickScreen extends StatelessWidget {
  const KuliahImportPickScreen({super.key});

  @override
  Widget build(BuildContext context) => KiDoorGate(step: 0, builder: (context, repo) => [KiPickBody(repo: repo)]);
}

/// The body of the pick screen. The cloud door must be open.
class KiPickBody extends ConsumerStatefulWidget {
  const KiPickBody({super.key, required this.repo});

  final KuliahImportRepository repo;

  @override
  ConsumerState<KiPickBody> createState() => _KiPickBodyState();
}

class _KiPickBodyState extends ConsumerState<KiPickBody> {
  KiState? _state;
  KiError? _loadError;
  KiPicked? _picked;
  KiPickRefused? _refused;
  bool _picking = false;
  bool _uploading = false;
  bool _abort = false;
  int _sent = 0;
  int _total = 0;
  KiError? _failure;

  @override
  void initState() {
    super.initState();
    // Starts the reading service while the member chooses; the answer is not waited for.
    unawaited(widget.repo.warm());
    _load();
  }

  Future<void> _load() async {
    setState(() => _loadError = null);
    try {
      final st = await widget.repo.state();
      if (!mounted) return;
      setState(() => _state = st);
    } on KiError catch (e) {
      if (!mounted) return;
      setState(() => _loadError = e);
    }
  }

  Future<void> _choose(KiSource source) async {
    if (_picking || _uploading) return;
    setState(() {
      _picking = true;
      _refused = null;
    });
    Object? r;
    try {
      r = await ref.read(kuliahPickProvider)(source);
    } on Object {
      r = null; // the same as backing out
    }
    if (!mounted) return;
    setState(() {
      _picking = false;
      if (r is KiPicked) {
        _picked = r;
        _failure = null;
      } else if (r is KiPickRefused) {
        _picked = null;
        _refused = r;
      }
    });
  }

  void _reset() => setState(() {
    _picked = null;
    _refused = null;
    _failure = null;
  });

  Future<void> _send() async {
    final file = _picked;
    if (file == null || _uploading) return;
    final repo = widget.repo;
    setState(() {
      _uploading = true;
      _abort = false;
      _failure = null;
      _sent = 0;
      _total = file.bytes.length;
    });
    try {
      final job = await repo.create(
        file.bytes,
        file.name,
        file.contentType,
        onProgress: (sent, total) {
          if (mounted) {
            setState(() {
              _sent = sent;
              _total = total;
            });
          }
        },
      );
      if (_abort) {
        // The person cancelled while it was going up: stop the reading now it has a job.
        try {
          await repo.cancel(job.id);
        } on KiError {
          // already over
        }
        return;
      }
      if (!mounted) return;
      context.go(kiJobPath(job.id));
    } on KiError catch (e) {
      if (!mounted) return;
      setState(() {
        _uploading = false;
        _failure = e;
      });
    }
  }

  void _leave() => context.go(kiListPath);

  void _cancelUpload() {
    _abort = true;
    _leave();
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    if (_uploading) {
      return KiWaitView.upload(
        fileName: _picked?.name ?? '',
        sent: _sent,
        total: _total,
        onClose: _leave,
        onCancel: _cancelUpload,
      );
    }
    final failure = _failure;
    if (failure != null) {
      if (failure.code == 'offline' || failure.code == 'waking') return KiOfflineView(onRetry: _send);
      return KiFailView.error(
        failure,
        limitMax: failure.code == 'limit_day' ? _state?.dayMax : _state?.monthMax,
        file: _picked == null ? null : _infoOf(_picked!),
        onRetry: _picked == null ? null : _send,
        onPickOther: _reset,
      );
    }
    final loadError = _loadError;
    if (loadError != null) {
      if (loadError.code == 'offline' || loadError.code == 'waking') return KiOfflineView(onRetry: _load);
      return KiFailView.error(loadError, onRetry: _load);
    }
    final st = _state;
    if (st == null) {
      return const Padding(
        padding: EdgeInsets.all(24),
        child: Center(child: CircularProgressIndicator()),
      );
    }
    if (!st.enabled) return const KiFailView(code: 'feature_off');
    final active = st.active;
    if (active != null) {
      return KiFailView(
        code: 'busy',
        detail: {
          'jobId': active.id,
          'fileName': active.fileName,
          'by': active.createdByName,
          'at': active.createdAt.toIso8601String(),
        },
      );
    }
    final refused = _refused;
    if (refused != null) {
      final sentence = switch (refused.reason) {
        'too_big' => refused.maxBytes == kiPdfMaxBytes ? s.kimpRefusedBigPdf : s.kimpRefusedBig,
        _ => s.kimpRefusedType,
      };
      return KiRefusedView(
        sentence: sentence,
        file: refused.name.isEmpty ? null : KiFileInfo(name: refused.name, isPdf: refused.isPdf, bytes: refused.bytes),
        onPickOther: _reset,
      );
    }
    final file = _picked;
    if (file != null) return _chosen(context, s, file);
    return _menu(context, s, st);
  }

  // ---- the menu of sources ----

  Widget _menu(BuildContext context, S s, KiState st) {
    final text = Theme.of(context).textTheme;
    final sources = ref.watch(kuliahPickSourcesProvider);
    final tiles = <Widget>[
      if (sources.contains(KiSource.camera))
        _SourceTile(
          key: const ValueKey('kimp-pick-camera'),
          icon: Icons.photo_camera_rounded,
          title: s.kimpPickCamera,
          hint: s.kimpPickCameraHint,
          onTap: _picking ? null : () => _choose(KiSource.camera),
        ),
      if (sources.contains(KiSource.gallery))
        _SourceTile(
          key: const ValueKey('kimp-pick-gallery'),
          icon: Icons.photo_library_rounded,
          title: s.kimpPickGallery,
          hint: s.kimpPickGalleryHint,
          onTap: _picking ? null : () => _choose(KiSource.gallery),
        ),
      if (sources.contains(KiSource.pdf) && st.pdf)
        _SourceTile(
          key: const ValueKey('kimp-pick-pdf'),
          icon: Icons.picture_as_pdf_rounded,
          title: s.kimpPickPdf,
          hint: s.kimpPickPdfHint,
          onTap: _picking ? null : () => _choose(KiSource.pdf),
        ),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(s.kimpIntroTitle, style: text.titleMedium),
                const SizedBox(height: 6),
                Text(s.kimpIntroBody, style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        if (st.ready != null) ...[KiReadyStrip(job: st.ready!), const SizedBox(height: 12)],
        if (_picking) ...[const LinearProgressIndicator(minHeight: 3), const SizedBox(height: 12)],
        for (final t in tiles) ...[t, const SizedBox(height: 10)],
        const SizedBox(height: 8),
        SectionLabel(s.kimpLimitsTitle),
        Card(
          key: const ValueKey('kimp-limits'),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                _limitRow(text, Icons.image_rounded, s.kimpLimitsImage),
                const Divider(height: 24),
                _limitRow(text, Icons.picture_as_pdf_rounded, s.kimpLimitsPdf),
                const Divider(height: 24),
                _limitRow(text, Icons.calendar_month_rounded, s.kimpLimitsNote),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        SectionLabel(s.kimpQuotaTitle),
        Card(
          key: const ValueKey('kimp-quota'),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: _Meter(
                    key: const ValueKey('kimp-quota-month'),
                    label: s.kimpQuotaMonth(st.monthLeft, st.monthMax),
                    used: st.monthUsed,
                    max: st.monthMax,
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: _Meter(
                    key: const ValueKey('kimp-quota-day'),
                    label: s.kimpQuotaDay(st.dayLeft, st.dayMax),
                    used: st.dayUsed,
                    max: st.dayMax,
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        Container(
          key: const ValueKey('kimp-privacy'),
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
          decoration: BoxDecoration(
            color: SurauColors.goldSoft,
            borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(Icons.shield_rounded, color: SurauColors.glass, size: 22),
              const SizedBox(width: 12),
              Expanded(child: Text(s.kimpPrivacy, style: text.bodyMedium)),
            ],
          ),
        ),
      ],
    );
  }

  Widget _limitRow(TextTheme text, IconData icon, String line) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Icon(icon, size: 22, color: SurauColors.teal),
      const SizedBox(width: 12),
      Expanded(child: Text(line, style: text.bodyMedium)),
    ],
  );

  KiFileInfo _infoOf(KiPicked f) =>
      KiFileInfo(name: f.name, isPdf: f.isPdf, bytes: f.bytes.length, width: f.width, height: f.height);

  // ---- a chosen file ----

  Widget _chosen(BuildContext context, S s, KiPicked file) {
    final text = Theme.of(context).textTheme;
    final meta = kiFileLine(s, _infoOf(file));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Card(
          key: const ValueKey('kimp-chosen'),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Icon(
                      file.isPdf ? Icons.picture_as_pdf_rounded : Icons.image_rounded,
                      color: SurauColors.teal,
                      size: 30,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            kiIso(s, file.name),
                            style: text.titleSmall,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                          Text(meta, style: text.bodySmall),
                        ],
                      ),
                    ),
                    TextButton(
                      key: const ValueKey('kimp-choose-other'),
                      onPressed: _reset,
                      child: Text(s.kimpChosenOther),
                    ),
                  ],
                ),
                if (!file.isPdf) ...[
                  const SizedBox(height: 12),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxHeight: 360),
                      child: Image.memory(
                        file.bytes,
                        key: const ValueKey('kimp-preview'),
                        fit: BoxFit.contain,
                        gaplessPlayback: true,
                        // Contain never draws taller than the box, so its height is enough to stay sharp.
                        cacheHeight: decodePx(context, 360),
                        errorBuilder: (_, _, _) => const SizedBox(height: 120),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Container(
          key: const ValueKey('kimp-chosen-info'),
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
          decoration: BoxDecoration(
            color: SurauColors.goldSoft,
            borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(Icons.info_outline_rounded, color: SurauColors.glass, size: 22),
              const SizedBox(width: 12),
              Expanded(child: Text(s.kimpChosenInfo, style: text.bodyMedium)),
            ],
          ),
        ),
        const SizedBox(height: 16),
        FilledButton.icon(
          key: const ValueKey('kimp-send'),
          onPressed: _send,
          icon: const Icon(Icons.upload_rounded),
          label: Text(s.kimpChosenSend),
        ),
      ],
    );
  }
}

class _SourceTile extends StatelessWidget {
  const _SourceTile({super.key, required this.icon, required this.title, required this.hint, required this.onTap});

  final IconData icon;
  final String title;
  final String hint;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: SurauTheme.minTapSize),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: const BoxDecoration(color: SurauColors.glass, shape: BoxShape.circle),
                  child: Icon(icon, color: SurauColors.gold, size: 24),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: text.titleMedium),
                      Text(hint, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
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

class _Meter extends StatelessWidget {
  const _Meter({super.key, required this.label, required this.used, required this.max});

  final String label;
  final int used;
  final int max;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final fraction = max <= 0 ? 1.0 : (used / max).clamp(0.0, 1.0);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: text.bodyMedium!.copyWith(fontWeight: FontWeight.w600)),
        const SizedBox(height: 8),
        ClipRRect(
          borderRadius: BorderRadius.circular(4),
          child: LinearProgressIndicator(
            value: fraction,
            minHeight: 6,
            color: fraction >= 1 ? SurauColors.danger : SurauColors.teal,
            backgroundColor: SurauColors.paperDeep,
          ),
        ),
      ],
    );
  }
}
