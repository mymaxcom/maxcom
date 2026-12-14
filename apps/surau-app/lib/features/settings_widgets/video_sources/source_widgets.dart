// The small pieces the saved-source screens share: the icon tile, the state line, the info and result boxes, a labelled
// section. They look like the Kamera luaran card (same card, spacing, radii and colours).

import 'package:flutter/material.dart';

import '../../../app/app_lang.dart';
import '../../../app/theme.dart';
import '../../labels.dart';
import '../../labels_src.dart';
import '../../shell/video_sources_gateway.dart';

/// The padding of one block inside a card (as the Kamera luaran card).
Widget sourceSection(List<Widget> children) => Padding(
  padding: const EdgeInsets.fromLTRB(20, 16, 20, 16),
  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
);

/// The round tile with the kind's icon.
class SourceIcon extends StatelessWidget {
  const SourceIcon(this.kind, {super.key, this.muted = false});

  final VideoSourceKind? kind;
  final bool muted;

  static IconData of(VideoSourceKind? kind) => switch (kind) {
    VideoSourceKind.ipCamera => Icons.videocam_rounded,
    VideoSourceKind.laptop => Icons.laptop_rounded,
    VideoSourceKind.pushCamera => Icons.videocam_rounded,
    VideoSourceKind.srtCamera => Icons.link_rounded,
    null => Icons.device_hub_rounded,
  };

  @override
  Widget build(BuildContext context) => Container(
    width: 44,
    height: 44,
    decoration: BoxDecoration(
      color: muted ? SurauColors.paperDeep : SurauColors.tealSoft,
      borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
    ),
    child: Icon(of(kind), color: muted ? SurauColors.outline : SurauColors.teal, size: 24),
  );
}

/// "Kamera IP atau CCTV" for a kind.
String sourceKindName(AppLang l, VideoSourceKind k) => switch (k) {
  VideoSourceKind.ipCamera => srcKindIpCamera(l),
  VideoSourceKind.laptop => srcKindLaptop(l),
  VideoSourceKind.pushCamera => srcKindPushCamera(l),
  VideoSourceKind.srtCamera => srcKindSrtCamera(l),
};

/// The protocol word shown small next to a kind: "RTSP", "RTMP" or "SRT" of the saved type.
String sourceTypeName(String type) => type.toUpperCase();

/// The line of the list: the kind and the protocol, "Kamera IP atau CCTV, RTSP".
String sourceKindLine(AppLang l, VideoSource s) => '${sourceKindName(l, s.kind)}, ${sourceTypeName(s.type)}';

/// A coloured dot and the state in words; nothing for `unknown`.
class SourceStateLine extends StatelessWidget {
  const SourceStateLine(this.source, {super.key});

  final VideoSource source;

  static (String, Color)? describe(AppLang l, VideoSource s) => switch (s.state) {
    VideoSourceState.ready => (srcStateReady(l), SurauColors.success),
    VideoSourceState.unreachable => (srcStateUnreachable(l), SurauColors.danger),
    VideoSourceState.waiting => (
      s.kind == VideoSourceKind.laptop ? srcStateWaitingLaptop(l) : srcStateWaitingCamera(l),
      const Color(0xFF9A6B00),
    ),
    VideoSourceState.unknown => null,
  };

  @override
  Widget build(BuildContext context) {
    final l = appLangOf(context);
    final d = describe(l, source);
    if (d == null) return const SizedBox.shrink();
    final text = Theme.of(context).textTheme;
    return Row(
      children: [
        Container(width: 10, height: 10, decoration: BoxDecoration(color: d.$2, shape: BoxShape.circle)),
        const SizedBox(width: 8),
        Flexible(
          child: Text(d.$1, style: text.bodyMedium!.copyWith(color: d.$2, fontWeight: FontWeight.w600)),
        ),
      ],
    );
  }
}

/// A line under a card: a note (info) or a refusal (bad).
class SourceLine extends StatelessWidget {
  const SourceLine(this.message, {super.key, this.bad = false});

  final String message;
  final bool bad;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      decoration: BoxDecoration(
        color: bad ? SurauColors.dangerSoft : SurauColors.tealSoft,
        borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            bad ? Icons.error_outline_rounded : Icons.info_outline_rounded,
            size: 20,
            color: bad ? SurauColors.danger : SurauColors.teal,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(message, style: text.bodyMedium!.copyWith(color: bad ? SurauColors.dangerInk : SurauColors.glass)),
          ),
        ],
      ),
    );
  }
}

/// The result of a test: a heading, an optional detail or bullet list, and small chips.
class SourceResult extends StatelessWidget {
  const SourceResult({
    super.key,
    required this.ok,
    required this.heading,
    this.detail,
    this.bullets = const [],
    this.chips = const [],
    this.note,
    this.running = false,
  });

  final bool ok;
  final bool running;
  final String heading;
  final String? detail;
  final List<String> bullets;
  final List<String> chips;
  final String? note;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final icon = running
        ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 3))
        : Icon(
            ok ? Icons.check_circle_rounded : Icons.error_rounded,
            color: ok ? SurauColors.teal : SurauColors.danger,
            size: 22,
          );
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: running ? SurauColors.paperDeep : (ok ? SurauColors.tealSoft : SurauColors.dangerSoft),
        borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(padding: const EdgeInsets.only(top: 2), child: icon),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(heading, style: text.titleSmall),
                if (detail != null && detail!.isNotEmpty) ...[const SizedBox(height: 4), Text(detail!, style: text.bodyMedium)],
                for (final b in bullets)
                  Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('•  ', style: text.bodyMedium),
                        Expanded(child: Text(b, style: text.bodyMedium)),
                      ],
                    ),
                  ),
                if (chips.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final c in chips)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                          decoration: BoxDecoration(
                            color: SurauColors.card,
                            borderRadius: BorderRadius.circular(SurauTheme.radiusChip),
                          ),
                          child: Text(c, style: text.labelMedium),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
