// A job after the upload: the cloud reads it and the person may wait here or leave (mockup screen 4). The job is
// followed by its repository (every 3 s while it is queued or reading). When it turns ready this screen replaces itself
// with the review; when it failed it shows why (fail_view.dart). Cancelling asks the repository once; the file stays
// counted (K14).

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/router.dart';
import 'door_gate.dart';
import 'fail_view.dart';
import 'ki_common.dart';
import 'models.dart';
import 'no_cloud_view.dart';
import 'providers.dart';
import 'wait_view.dart';

class KuliahImportWaitScreen extends StatelessWidget {
  const KuliahImportWaitScreen({super.key, required this.jobId});

  final String jobId;

  @override
  Widget build(BuildContext context) => KiDoorGate(
    step: 1,
    builder: (context, repo) => [KiJobWait(key: ValueKey('kimp-job-$jobId'), jobId: jobId)],
  );
}

/// The body that follows one job. The cloud door must be open before this is built.
class KiJobWait extends ConsumerStatefulWidget {
  const KiJobWait({super.key, required this.jobId});

  final String jobId;

  @override
  ConsumerState<KiJobWait> createState() => _KiJobWaitState();
}

class _KiJobWaitState extends ConsumerState<KiJobWait> {
  bool _busy = false;
  KiError? _error;

  void _leave() => context.go(kiListPath);

  Future<void> _cancel() async {
    if (_busy) return;
    final repo = ref.read(kuliahImportRepositoryProvider);
    if (repo == null) return;
    setState(() => _busy = true);
    try {
      await repo.cancel(widget.jobId);
    } on KiError {
      // the job may have ended meanwhile: the list shows what is left
    }
    if (!mounted) return;
    _leave();
  }

  Future<void> _retry() async {
    if (_busy) return;
    final repo = ref.read(kuliahImportRepositoryProvider);
    if (repo == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await repo.retry(widget.jobId);
      if (!mounted) return;
      ref.invalidate(kuliahJobProvider(widget.jobId));
      setState(() => _busy = false);
    } on KiError catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e;
      });
    }
  }

  void _again() {
    ref.invalidate(kuliahJobProvider(widget.jobId));
    setState(() => _error = null);
  }

  Widget _errorView(KiError e, VoidCallback again) {
    if (e.code == 'offline' || e.code == 'waking') return KiOfflineView(onRetry: again);
    return KiFailView.error(e, onRetry: again, onPickOther: () => context.go(AppRoutes.kuliahImport));
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<AsyncValue<KiJob>>(kuliahJobProvider(widget.jobId), (prev, next) {
      final j = next.value;
      if (j == null) return;
      switch (j.status) {
        case KiJobStatus.ready:
          context.go(kiReviewPath(widget.jobId));
        case KiJobStatus.cancelled:
        case KiJobStatus.expired:
        case KiJobStatus.confirmed:
          _leave();
        case KiJobStatus.queued:
        case KiJobStatus.reading:
        case KiJobStatus.failed:
          break;
      }
    });
    final err = _error;
    if (err != null) return _errorView(err, _retry);
    final async = ref.watch(kuliahJobProvider(widget.jobId));
    final job = async.value;
    if (job != null && job.status == KiJobStatus.failed) {
      final f = job.failure ?? const KiFailure(code: 'not_complete', retryable: true);
      return KiFailView.job(
        f,
        expiresAt: job.expiresAt,
        onRetry: f.retryable && !_busy ? _retry : null,
        onPickOther: () => context.go(AppRoutes.kuliahImport),
      );
    }
    if (job == null && async.hasError) {
      final e = async.error;
      return _errorView(e is KiError ? e : const KiError.offline(), _again);
    }
    return KiWaitView.reading(stage: job?.stage ?? 'received', onClose: _leave, onCancel: _busy ? null : _cancel);
  }
}
