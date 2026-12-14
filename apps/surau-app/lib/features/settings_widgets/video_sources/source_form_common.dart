// Pieces the pull and push forms share: the card that says what was picked (with "Tukar"), the name field, the
// "Simpan" button, the result of a test, and the copy row.

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show Clipboard, ClipboardData, LengthLimitingTextInputFormatter;

import '../../../app/theme.dart';
import '../../labels.dart';
import '../../labels_cam.dart';
import '../../labels_src.dart';
import '../../../l10n/s_lookup.dart' show sFor;
import '../../shell/live_camera_gateway.dart' show CameraTestOutcome;
import '../../shell/video_sources_gateway.dart';
import '../../live/camera_url.dart' show cameraReasonText;
import 'source_widgets.dart';

/// "Kamera IP atau CCTV, RTSP    Tukar": what the person picked, and a way back to the pick.
class SourceKindHeader extends StatelessWidget {
  const SourceKindHeader({super.key, required this.kind, required this.protocols, this.onChange});

  final VideoSourceKind kind;

  /// The protocol words under the kind: "RTSP", "SRT atau RTMP".
  final String protocols;
  final VoidCallback? onChange;

  @override
  Widget build(BuildContext context) {
    final l = appLangOf(context);
    final text = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsetsDirectional.fromSTEB(20, 14, 12, 14),
      child: Row(
        children: [
          SourceIcon(kind),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(sourceKindName(l, kind), style: text.titleMedium),
                Text(protocols, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
              ],
            ),
          ),
          if (onChange != null)
            TextButton(key: const ValueKey('src-change-kind'), onPressed: onChange, child: Text(srcChange(l))),
        ],
      ),
    );
  }
}

/// "Nama sumber" with its help line; [error] is the box's `name_taken` or the empty name.
class SourceNameField extends StatelessWidget {
  const SourceNameField({super.key, required this.controller, required this.error, required this.onChanged, this.enabled = true});

  final TextEditingController controller;
  final String? error;
  final VoidCallback onChanged;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final l = appLangOf(context);
    final text = Theme.of(context).textTheme;
    return sourceSection([
      Text(srcName(l), style: text.titleSmall),
      const SizedBox(height: 8),
      TextField(
        key: const ValueKey('src-name'),
        controller: controller,
        enabled: enabled,
        maxLength: 40,
        inputFormatters: [LengthLimitingTextInputFormatter(40)],
        onChanged: (_) => onChanged(),
        decoration: InputDecoration(counterText: '', errorText: error, errorMaxLines: 3),
      ),
      const SizedBox(height: 6),
      Text(srcNameHint(l), style: text.bodySmall!.copyWith(color: SurauColors.muted)),
    ]);
  }
}

/// "Simpan": the same button as the settings pages.
class SourceSaveButton extends StatelessWidget {
  const SourceSaveButton({super.key, required this.onPressed});

  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => FilledButton.icon(
    key: const ValueKey('src-save'),
    onPressed: onPressed,
    icon: const Icon(Icons.check_rounded),
    label: Text(sFor(appLangOf(context)).settingsSave),
  );
}

/// The words of one test answer, as the Kamera luaran card says them. [push] is a source that sends to MAXCOM.
Widget sourceTestResult(BuildContext context, CameraTestOutcome out, {required VideoSource source, required String host, bool running = false}) {
  final l = appLangOf(context);
  if (running) {
    return SourceResult(key: const ValueKey('src-test-running'), ok: false, running: true, heading: cameraTestRunning(l), detail: host.isEmpty ? null : cameraTestRunningDetail(l, host));
  }
  final push = source.isPush;
  if (out.ok) {
    return SourceResult(
      key: const ValueKey('src-test-ok'),
      ok: true,
      heading: push ? srcTestOk(l, source.name) : cameraTestOk(l),
      chips: [srcHasPicture(l), if (out.hasAudio == true) srcHasSound(l) else srcNoSound(l)],
    );
  }
  if (push) {
    return SourceResult(
      key: ValueKey('src-test-${out.code}'),
      ok: false,
      heading: srcTestFailPush(l, source.name),
      detail: source.kind == VideoSourceKind.laptop ? srcCheckLaptop(l) : null,
      bullets: source.kind == VideoSourceKind.laptop ? [srcCheck1(l), srcCheck2(l), srcCheck3(l)] : [srcCheck2(l)],
    );
  }
  final (heading, detail) = switch (out.code) {
    'unreachable' => (cameraTestUnreachable(l), cameraTestUnreachableDetail(l, host)),
    'login' => (cameraTestLogin(l), cameraTestLoginDetail(l)),
    'path' => (cameraTestPath(l), cameraTestPathDetail(l)),
    'codec' => (cameraTestCodec(l), cameraTestCodecDetail(l)),
    'bad_address' => (cameraTestOther(l), cameraReasonText(sFor(l), out.reason) ?? sFor(l).errcBadAddress),
    _ => (cameraTestOther(l), out.message ?? ''),
  };
  return SourceResult(key: ValueKey('src-test-${out.code}'), ok: false, heading: heading, detail: detail);
}

/// The host of an address, for "tidak mendapat jawapan dari 10.168.1.51".
String sourceHostOf(String url) {
  final s = url.indexOf('://');
  final rest = s == -1 ? url : url.substring(s + 3);
  final cut = rest.indexOf(RegExp(r'[/?#]'));
  final authority = cut == -1 ? rest : rest.substring(0, cut);
  final at = authority.lastIndexOf('@');
  final hp = at == -1 ? authority : authority.substring(at + 1);
  final colon = hp.indexOf(':');
  return colon == -1 ? hp : hp.substring(0, colon);
}

/// One value to copy: a small label, the value in a field that cannot be edited, and "Salin". The value is shown for
/// copying and is not kept anywhere else; the button says "Disalin" for a moment.
class CopyRow extends StatefulWidget {
  const CopyRow({super.key, required this.label, required this.value, required this.keyName});

  final String? label;
  final String value;
  final String keyName;

  @override
  State<CopyRow> createState() => _CopyRowState();
}

class _CopyRowState extends State<CopyRow> {
  bool _copied = false;

  Future<void> _copy() async {
    await Clipboard.setData(ClipboardData(text: widget.value));
    if (!mounted) return;
    setState(() => _copied = true);
    await Future<void>.delayed(const Duration(seconds: 2));
    if (mounted) setState(() => _copied = false);
  }

  @override
  Widget build(BuildContext context) {
    final l = appLangOf(context);
    final text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.label != null) ...[Text(widget.label!, style: text.titleSmall), const SizedBox(height: 6)],
        Row(
          children: [
            Expanded(
              child: Container(
                key: ValueKey('${widget.keyName}-value'),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                decoration: BoxDecoration(color: SurauColors.paperDeep, borderRadius: BorderRadius.circular(SurauTheme.radiusControl)),
                child: Text(widget.value, style: text.bodyMedium, maxLines: 3, overflow: TextOverflow.ellipsis),
              ),
            ),
            const SizedBox(width: 10),
            OutlinedButton.icon(
              key: ValueKey('${widget.keyName}-copy'),
              onPressed: _copy,
              icon: Icon(_copied ? Icons.check_rounded : Icons.copy_rounded, size: 18),
              label: Text(_copied ? srcCopied(l) : srcCopy(l)),
              style: OutlinedButton.styleFrom(minimumSize: const Size(0, 48)),
            ),
          ],
        ),
      ],
    );
  }
}

/// A numbered step: a small round number and a title, then the body.
class SourceStep extends StatelessWidget {
  const SourceStep({super.key, required this.n, required this.title, required this.children});

  final int n;
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return sourceSection([
      Row(
        children: [
          Container(
            width: 26,
            height: 26,
            alignment: Alignment.center,
            decoration: const BoxDecoration(color: SurauColors.teal, shape: BoxShape.circle),
            child: Text('$n', style: text.labelMedium!.copyWith(color: Colors.white, fontWeight: FontWeight.w700)),
          ),
          const SizedBox(width: 12),
          Expanded(child: Text(title, style: text.titleSmall)),
        ],
      ),
      if (children.isNotEmpty) const SizedBox(height: 12),
      ...children,
    ]);
  }
}
