// The waiting card of the import (mockup screen 4): the file going up, the cloud being woken (with a clock), and the
// reading with its four steps. "Tutup, saya semak nanti" leaves; "Batalkan bacaan" stops the job.

import 'package:flutter/material.dart';

import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import 'ki_common.dart';

/// How many of the four steps are done for a job stage (`received`, `pages`, `reading`, `matching`, `done`). The next
/// one is the step being worked on.
int kiStepsDone(String stage) => switch (stage) {
  'received' => 1,
  'pages' => 2,
  'reading' => 2,
  'matching' => 3,
  'done' => 4,
  _ => 1,
};

class KiWaitView extends StatelessWidget {
  const KiWaitView._({
    super.key,
    required this.mode,
    this.fileName,
    this.sent = 0,
    this.total = 0,
    this.seconds,
    this.stage = 'received',
    this.onClose,
    this.onCancel,
  });

  /// The file going up to the cloud.
  const KiWaitView.upload({
    Key? key,
    required String fileName,
    required int sent,
    required int total,
    VoidCallback? onClose,
    VoidCallback? onCancel,
  }) : this._(
         key: key,
         mode: KiWaitMode.upload,
         fileName: fileName,
         sent: sent,
         total: total,
         onClose: onClose,
         onCancel: onCancel,
       );

  /// The cloud is being woken; [seconds] is the clock once it is known.
  const KiWaitView.cloud({Key? key, int? seconds, VoidCallback? onClose, VoidCallback? onCancel})
    : this._(key: key, mode: KiWaitMode.cloud, seconds: seconds, onClose: onClose, onCancel: onCancel);

  /// The cloud is reading the job at [stage].
  const KiWaitView.reading({Key? key, required String stage, VoidCallback? onClose, VoidCallback? onCancel})
    : this._(key: key, mode: KiWaitMode.reading, stage: stage, onClose: onClose, onCancel: onCancel);

  final KiWaitMode mode;
  final String? fileName;
  final int sent;
  final int total;
  final int? seconds;
  final String stage;
  final VoidCallback? onClose;
  final VoidCallback? onCancel;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final title = switch (mode) {
      KiWaitMode.upload => s.kimpWaitUploadTitle,
      KiWaitMode.cloud => s.kimpWaitCloudTitle,
      KiWaitMode.reading => s.kimpWaitReadTitle,
    };
    return Column(
      key: ValueKey('kimp-wait-${mode.name}'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const KiGrid(),
                const SizedBox(height: 16),
                Text(title, textAlign: TextAlign.center, style: text.titleLarge),
                const SizedBox(height: 6),
                ..._detail(context, s, text),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        KiInfoBox(s.kimpWaitMayClose),
        const SizedBox(height: 12),
        if (onClose != null)
          OutlinedButton(key: const ValueKey('kimp-close'), onPressed: onClose, child: Text(s.kimpWaitClose)),
        if (onCancel != null)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: TextButton(
              key: const ValueKey('kimp-cancel-read'),
              onPressed: onCancel,
              child: Text(s.kimpWaitCancel),
            ),
          ),
      ],
    );
  }

  List<Widget> _detail(BuildContext context, S s, TextTheme text) {
    final muted = text.bodyMedium!.copyWith(color: SurauColors.muted);
    switch (mode) {
      case KiWaitMode.upload:
        final fraction = total <= 0 ? null : (sent / total).clamp(0.0, 1.0);
        return [
          Text(fileName ?? '', textAlign: TextAlign.center, style: muted),
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              key: const ValueKey('kimp-upload-bar'),
              value: fraction,
              minHeight: 8,
              color: SurauColors.teal,
              backgroundColor: SurauColors.line,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            s.kimpWaitUploadSize(kiLtr(s, kiSizeWords(sent)), kiLtr(s, kiSizeWords(total))),
            key: const ValueKey('kimp-upload-size'),
            textAlign: TextAlign.center,
            style: text.bodySmall,
          ),
        ];
      case KiWaitMode.cloud:
        return [
          Text(s.kimpWaitCloudBody, textAlign: TextAlign.center, style: muted),
          if (seconds != null) ...[
            const SizedBox(height: 12),
            Center(
              child: Container(
                key: const ValueKey('kimp-clock'),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                decoration: BoxDecoration(color: SurauColors.goldSoft, borderRadius: BorderRadius.circular(20)),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.timer_outlined, size: 18, color: kiGoldInk),
                    const SizedBox(width: 6),
                    Text(kiLtr(s, kiClockWords(seconds!)), style: text.titleSmall),
                  ],
                ),
              ),
            ),
          ],
        ];
      case KiWaitMode.reading:
        final done = kiStepsDone(stage);
        final names = [s.kimpWaitStep1, s.kimpWaitStep2, s.kimpWaitStep3, s.kimpWaitStep4];
        return [
          Text(s.kimpWaitReadBody, textAlign: TextAlign.center, style: muted),
          const SizedBox(height: 14),
          for (var i = 0; i < names.length; i++) ...[
            if (i > 0) const Divider(height: 1),
            _step(
              context,
              text,
              names[i],
              i < done ? _StepState.done : (i == done ? _StepState.now : _StepState.next),
              i + 1,
            ),
          ],
        ];
    }
  }

  Widget _step(BuildContext context, TextTheme text, String name, _StepState st, int n) {
    final Widget mark = switch (st) {
      _StepState.done => Container(
        width: 24,
        height: 24,
        decoration: const BoxDecoration(color: SurauColors.teal, shape: BoxShape.circle),
        child: const Icon(Icons.check_rounded, size: 16, color: Colors.white),
      ),
      _StepState.now => const KiSpinner(),
      _StepState.next => Container(
        width: 24,
        height: 24,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: SurauColors.line, width: 2),
        ),
      ),
    };
    return Padding(
      key: ValueKey('kimp-step-$n-${st.name}'),
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Row(
        children: [
          mark,
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              name,
              style: st == _StepState.next ? text.bodyMedium!.copyWith(color: SurauColors.outline) : text.bodyMedium,
            ),
          ),
        ],
      ),
    );
  }
}

enum KiWaitMode { upload, cloud, reading }

enum _StepState { done, now, next }
