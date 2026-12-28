// The one message of the Live screen (2026.12.1, package N1, design R2.2 and c5).
//
// A Box that sends the status model (`phase`, `headline`) has its warnings worded here as ONE message in one place: the
// warning the Box names as the headline (the most important one by its fixed order), with its own explanation and its own
// button, and a count of the others. No warning is dropped: "dan N lagi" opens a list with every other one in full. A Box
// that does not send the model keeps one banner for each warning, as before.

import 'package:flutter/material.dart';

import '../../app/app_lang.dart';
import '../../app/theme.dart';
import '../labels_src.dart';
import 'live_widgets.dart';

/// The Box's order of importance (`HEADLINE_ORDER` of core `liveView.ts`), most important first, with the codes only the
/// phone words (`relay_reconnects`, `cloud_unreachable`) after their neighbours. Used for the others behind the headline
/// and when the Box names no headline.
const List<String> kLiveMessageOrder = [
  'no_video_from_device',
  'no_video_from_camera',
  'media_ports_blocked',
  'camera_h265',
  'small_lost',
  'pip_stepped_down',
  'audio_source_lost',
  'audio_mix_failed',
  'box_mic_silent',
  'audio_all_muted',
  'camera_no_audio',
  'audio_align_failed',
  'box_mic_drops',
  'tv_sound_failed',
  'audio_align_searching',
  'cloud_unreachable',
  'kiosk_restored',
  'upload_behind',
  'relay_reconnects',
  'server_busy',
  'controller_quiet',
  'camera_slow',
  'camera_bitrate_high',
  'quality_lowered',
  'reencode_stepped_down',
  'youtube_pip_stepped_down',
  'reencode_unsupported',
  'ingest_wrong_key',
];

int _rank(String? code) {
  final i = code == null ? -1 : kLiveMessageOrder.indexOf(code);
  return i < 0 ? kLiveMessageOrder.length : i;
}

/// The notices that word a Box warning ([LiveNotice.code]) in the order of the message: the headline first, then the
/// Box's order; a stable sort, so notices of the same code keep the screen's order.
List<LiveNotice> orderedMessage(Iterable<LiveNotice> coded, String? headline) {
  final list = coded.toList();
  final indexed = [for (var i = 0; i < list.length; i++) (i, list[i])];
  indexed.sort((a, b) {
    int r(LiveNotice n) => headline != null && n.code == headline ? -1 : _rank(n.code);
    final c = r(a.$2).compareTo(r(b.$2));
    return c != 0 ? c : a.$1.compareTo(b.$1);
  });
  return [for (final e in indexed) e.$2];
}

/// The one message: the first of [notices] in full, "dan N lagi" for the rest. [notices] come ordered ([orderedMessage]).
class LiveMessage extends StatelessWidget {
  const LiveMessage({super.key, required this.notices, required this.lang});

  final List<LiveNotice> notices;
  final AppLang lang;

  @override
  Widget build(BuildContext context) {
    if (notices.isEmpty) return const SizedBox.shrink();
    final more = notices.length - 1;
    return Column(
      key: const ValueKey('live-message'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        notices.first,
        if (more > 0)
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: TextButton(
              key: const ValueKey('live-message-more'),
              style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
              onPressed: () => showModalBottomSheet<void>(
                context: context,
                isScrollControlled: true,
                showDragHandle: true,
                backgroundColor: SurauColors.paper,
                builder: (sheet) => SafeArea(
                  child: SingleChildScrollView(
                    key: const ValueKey('live-message-sheet'),
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(liveMsgAllTitle(lang), style: Theme.of(sheet).textTheme.titleMedium),
                        const SizedBox(height: 12),
                        for (final n in notices.skip(1)) ...[n, const SizedBox(height: 12)],
                      ],
                    ),
                  ),
                ),
              ),
              child: Text(liveMsgMore(lang, more)),
            ),
          ),
      ],
    );
  }
}
