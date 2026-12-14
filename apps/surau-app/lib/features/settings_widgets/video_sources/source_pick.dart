// Mockup 2A: "Apa yang anda ada?". Four choices, all of them work (NDI is not offered). The protocol word is
// shown small on the right, only to match it with the menu on the camera or in the laptop app.

import 'package:flutter/material.dart';

import '../../../app/theme.dart';
import '../../labels.dart';
import '../../labels_src.dart';
import '../../shell/video_sources_gateway.dart';
import 'source_widgets.dart';

class SourcePick extends StatelessWidget {
  const SourcePick({super.key, required this.onPick});

  final void Function(VideoSourceKind kind) onPick;

  @override
  Widget build(BuildContext context) {
    final l = appLangOf(context);
    final text = Theme.of(context).textTheme;
    Widget tag(String t, {bool muted = false}) => Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(color: SurauColors.paperDeep, borderRadius: BorderRadius.circular(SurauTheme.radiusChip)),
      child: Text(t, style: text.labelMedium!.copyWith(color: muted ? SurauColors.outline : SurauColors.muted)),
    );
    Widget row(
      Key key,
      VideoSourceKind? kind,
      String title,
      String sub,
      String protocols, {
      VoidCallback? onTap,
    }) {
      final off = onTap == null;
      return InkWell(
        key: key,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
          child: Row(
            children: [
              SourceIcon(kind, muted: off),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: text.titleMedium!.copyWith(color: off ? SurauColors.outline : null)),
                    const SizedBox(height: 2),
                    Text(sub, style: text.bodySmall!.copyWith(color: off ? SurauColors.outline : SurauColors.muted)),
                  ],
                ),
              ),
              const SizedBox(width: 10),
              tag(protocols, muted: off),
            ],
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 0, 4, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(srcPickTitle(l), style: text.headlineSmall),
              const SizedBox(height: 6),
              Text(srcPickBody(l), style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
            ],
          ),
        ),
        Card(
          key: const ValueKey('src-pick'),
          clipBehavior: Clip.antiAlias,
          child: Column(
            children: [
              row(const ValueKey('src-pick-ipCamera'), VideoSourceKind.ipCamera, srcKindIpCamera(l), srcKindIpCameraSub(l), 'RTSP',
                  onTap: () => onPick(VideoSourceKind.ipCamera)),
              const Divider(height: 1),
              row(const ValueKey('src-pick-laptop'), VideoSourceKind.laptop, srcKindLaptop(l), srcKindLaptopSub(l), 'RTMP',
                  onTap: () => onPick(VideoSourceKind.laptop)),
              const Divider(height: 1),
              row(const ValueKey('src-pick-pushCamera'), VideoSourceKind.pushCamera, srcKindPushCamera(l), srcKindPushCameraSub(l), 'SRT, RTMP',
                  onTap: () => onPick(VideoSourceKind.pushCamera)),
              const Divider(height: 1),
              row(const ValueKey('src-pick-srtCamera'), VideoSourceKind.srtCamera, srcKindSrtCamera(l), srcKindSrtCameraSub(l), 'SRT',
                  onTap: () => onPick(VideoSourceKind.srtCamera)),
            ],
          ),
        ),
        const SizedBox(height: 14),
        SourceLine(srcPickHint(l)),
        const SizedBox(height: 16),
      ],
    );
  }
}
