// The pieces of the Live tab that choose and show the picture source and the
// audio mix (plan rev 4, task C2): the collapsible sections, the "Sumber
// video" picker, the "Audio" card (one row per source with its
// "Kelantangan" slider and level meter), the alignment chip, the messages,
// the "Tambah audio" sheet and the fallback "Imbangan masa audio" with
// "Uji tepukan". They draw what live_source.dart computed and hold no state
// of their own beyond a stepper value.

import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../../app/app_lang.dart' show AppLang;
import '../../app/decode_size.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../labels.dart' show appLangOf;
import '../labels_cam.dart';
import '../labels_src.dart';
import '../shell/live_camera_gateway.dart' show CameraControlOutcome, LiveCameraProfile;
import '../shell/video_sources_gateway.dart' as vsg show VideoSource, VideoSourceKind, VideoSourceState;
import 'live_controller.dart' show PictureChange;
import 'live_source.dart';
import 'live_widgets.dart';
import 'publisher.dart';

// ---- small parts ----

Color _toneColor(RowTone t) => switch (t) {
  RowTone.ok => LiveColors.healthy,
  RowTone.warn => LiveColors.waiting,
  RowTone.off => SurauColors.danger,
  RowTone.idle => SurauColors.outline,
};

Color _toneInk(RowTone t) => switch (t) {
  RowTone.ok => LiveColors.healthyInk,
  RowTone.warn => LiveColors.waitingInk,
  RowTone.off => SurauColors.dangerInk,
  RowTone.idle => SurauColors.muted,
};

class ToneDot extends StatelessWidget {
  const ToneDot(this.tone, {super.key});

  final RowTone tone;

  @override
  Widget build(BuildContext context) => Container(
    width: 10,
    height: 10,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      color: tone == RowTone.idle ? Colors.transparent : _toneColor(tone),
      border: Border.all(color: _toneColor(tone), width: 2),
    ),
  );
}

/// Eight bars; [level] 0.0 to 1.0.
class LevelMeter extends StatelessWidget {
  const LevelMeter(this.level, {super.key});

  final double level;

  @override
  Widget build(BuildContext context) {
    final on = (level.clamp(0.0, 1.0) * 8).round();
    return Semantics(
      label: 'Paras audio',
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          for (var i = 0; i < 8; i++)
            Container(
              width: 4,
              height: 6.0 + i * 1.5,
              margin: const EdgeInsetsDirectional.only(start: 2),
              decoration: BoxDecoration(
                color: i < on ? (i > 5 ? LiveColors.waiting : SurauColors.teal) : SurauColors.line,
                borderRadius: BorderRadius.circular(1.5),
              ),
            ),
        ],
      ),
    );
  }
}

/// The alignment chip of an added row.
class AlignChip extends StatelessWidget {
  const AlignChip(this.model, {super.key});

  final AlignChipModel model;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final (bg, fg, icon) = switch (model.kind) {
      ChipKind.ok => (SurauColors.tealSoft, SurauColors.teal, Icons.check_rounded),
      ChipKind.bad => (SurauColors.dangerSoft, SurauColors.dangerInk, Icons.warning_amber_rounded),
      ChipKind.searching => (SurauColors.paperDeep, SurauColors.ink, null),
      _ => (SurauColors.paperDeep, SurauColors.muted, null),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(SurauTheme.radiusChip)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (model.kind == ChipKind.searching)
            const Padding(
              padding: EdgeInsetsDirectional.only(end: 6),
              child: Icon(Icons.sync_rounded, size: 14, color: SurauColors.muted),
            )
          else if (icon != null)
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 4),
              child: Icon(icon, size: 14, color: fg),
            ),
          Flexible(
            child: Text(model.text, style: text.labelMedium!.copyWith(color: fg)),
          ),
        ],
      ),
    );
  }
}

/// A calm message under the audio rows.
class AudioNoticeTile extends StatelessWidget {
  const AudioNoticeTile({super.key, required this.notice, this.onAction});

  final AudioNotice notice;
  final void Function(String id)? onAction;

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    if (notice.kind == 'help') {
      return Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(20, 4, 20, 4),
        child: Text(notice.body!, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
      );
    }
    final bad = notice.kind == 'bad';
    final info = notice.kind == 'info';
    final ink = bad ? SurauColors.dangerInk : SurauColors.ink;
    return Container(
      margin: const EdgeInsetsDirectional.fromSTEB(12, 4, 12, 4),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: bad
            ? SurauColors.dangerSoft
            : info
            ? SurauColors.tealSoft
            : SurauColors.goldSoft,
        borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            bad
                ? Icons.error_outline_rounded
                : info
                ? Icons.info_outline_rounded
                : Icons.warning_amber_rounded,
            color: ink,
            size: 22,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (notice.title != null) Text(notice.title!, style: text.titleSmall!.copyWith(color: ink)),
                if (notice.body != null) Text(notice.body!, style: text.bodyMedium!.copyWith(color: ink)),
                if (notice.action != null && notice.actionId != null) ...[
                  const SizedBox(height: 10),
                  OutlinedButton.icon(
                    key: const ValueKey('audio-use-only'),
                    onPressed: onAction == null ? null : () => onAction!(notice.actionId!),
                    icon: const Icon(Icons.mic_rounded, size: 18),
                    label: Text(notice.action!),
                  ),
                  const SizedBox(height: 6),
                  Text(liveAudioUseOnlyNote(lang), style: text.bodySmall!.copyWith(color: ink)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ---- collapsible section ----

/// One folded-or-open card of the idle screen: icon, title, a summary line
/// that stays visible folded, and the body when open.
class FoldSection extends StatelessWidget {
  const FoldSection({
    super.key,
    required this.sectionKey,
    required this.icon,
    required this.title,
    required this.summary,
    required this.open,
    required this.onToggle,
    required this.child,
    this.groupLabel,
  });

  final String sectionKey;
  final IconData icon;
  final String title;
  final Widget summary;
  final bool open;
  final VoidCallback onToggle;
  final Widget child;

  /// A small grey label above the head row (mockup 3A: "Sumber video" over the "Gambar utama" row).
  final String? groupLabel;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Card(
      key: ValueKey('live-section-$sectionKey'),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (groupLabel != null)
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(16, 12, 16, 0),
              child: Text(
                groupLabel!,
                key: ValueKey('live-section-$sectionKey-group'),
                style: text.bodyMedium!.copyWith(color: SurauColors.muted),
              ),
            ),
          InkWell(
            key: ValueKey('live-section-$sectionKey-head'),
            onTap: onToggle,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 64),
              child: Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(16, 12, 12, 12),
                child: Row(
                  children: [
                    Icon(icon, color: SurauColors.teal, size: 26),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(title, style: text.titleSmall),
                          const SizedBox(height: 2),
                          DefaultTextStyle(
                            style: text.bodySmall!.copyWith(color: SurauColors.muted),
                            child: summary,
                          ),
                        ],
                      ),
                    ),
                    Icon(open ? Icons.expand_less_rounded : Icons.expand_more_rounded, color: SurauColors.muted),
                  ],
                ),
              ),
            ),
          ),
          if (open) ...[const Divider(height: 1), child],
        ],
      ),
    );
  }
}

/// A one-line summary: a dot and text.
class DotSummary extends StatelessWidget {
  const DotSummary(this.tone, this.text, {super.key, this.trailing});

  final RowTone tone;
  final String text;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      ToneDot(tone),
      const SizedBox(width: 8),
      Flexible(child: Text(text)),
      if (trailing != null) ...[const SizedBox(width: 8), trailing!],
    ],
  );
}

// ---- "Sumber video" ----

class VideoSourceBody extends StatelessWidget {
  const VideoSourceBody({
    super.key,
    required this.source,
    required this.ipad,
    required this.readOnly,
    required this.onPick,
    this.onOpenCamera,
    this.onPath,
  });

  /// "Video diambil oleh: Telefon ini / MAXCOM Kiosk Box" under the external
  /// camera, on an Android phone only (a browser cannot pull a camera: the box
  /// always does). Null hides the choice.
  final void Function(String path)? onPath;

  final LiveSourceState source;
  final bool ipad;
  final bool readOnly;
  final void Function(VideoSourceKind kind) onPick;

  /// "Buka Kamera luaran", for holders of `live:settings`.
  final VoidCallback? onOpenCamera;

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final cam = source.camera;
    final phoneOn = source.video == VideoSourceKind.phone;
    Widget option({
      required Key key,
      required bool selected,
      required IconData icon,
      required String title,
      required List<Widget> lines,
      VoidCallback? onTap,
    }) => InkWell(
      key: key,
      onTap: readOnly ? null : onTap,
      child: Container(
        padding: const EdgeInsetsDirectional.fromSTEB(16, 12, 16, 12),
        decoration: BoxDecoration(
          color: selected ? SurauColors.tealSoft.withValues(alpha: 0.5) : null,
          border: BorderDirectional(start: BorderSide(color: selected ? SurauColors.teal : Colors.transparent, width: 3)),
        ),
        child: Row(
          children: [
            Icon(selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                color: selected ? SurauColors.teal : SurauColors.outline),
            const SizedBox(width: 12),
            Icon(icon, color: SurauColors.teal),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [Text(title, style: text.titleSmall), ...lines],
              ),
            ),
          ],
        ),
      ),
    );

    final children = <Widget>[
      option(
        key: const ValueKey('video-pick-phone'),
        selected: phoneOn,
        icon: Icons.smartphone_rounded,
        title: ipad ? liveSourceIpadCamera(lang) : liveSourcePhoneCamera(lang),
        lines: [
          Text(ipad ? liveSourceIpadCameraHint(lang) : liveSourcePhoneCameraHint(lang),
              style: text.bodySmall!.copyWith(color: SurauColors.muted)),
        ],
        onTap: () => onPick(VideoSourceKind.phone),
      ),
    ];
    if (!cam.enabled || !cam.configured) {
      if (cam.configured || cam.enabled) {
        // switched off: not offered during a live, the person is told why
        children.add(
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(16, 12, 16, 12),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.info_outline_rounded, color: SurauColors.muted),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(liveSourceExternalOffTitle(lang), style: text.titleSmall),
                      Text(liveSourceExternalOffBody(lang, cam.name),
                          style: text.bodySmall!.copyWith(color: SurauColors.muted)),
                      if (onOpenCamera != null)
                        TextButton(
                          key: const ValueKey('video-open-camera'),
                          onPressed: onOpenCamera,
                          child: Text(liveSourceOpenCamera(lang)),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      }
    } else {
      final (tone, status) = switch (cam.reachable) {
        true => (RowTone.ok, '${liveSourceCameraReady(lang)}${cam.spec == null ? '' : ', ${cam.spec}'}'),
        false => (RowTone.off, liveSourceCameraUnreachable(lang)),
        null => (RowTone.idle, liveSourceCameraUntested(lang)),
      };
      children.add(
        option(
          key: const ValueKey('video-pick-external'),
          selected: !phoneOn,
          icon: Icons.videocam_rounded,
          title: cam.name,
          lines: [
            Text(liveSourceExternalHint(lang), style: text.bodySmall!.copyWith(color: SurauColors.muted)),
            Padding(
              padding: const EdgeInsetsDirectional.only(top: 2),
              child: Row(
                children: [
                  ToneDot(tone),
                  const SizedBox(width: 6),
                  Flexible(child: Text(status, style: text.bodySmall!.copyWith(color: _toneInk(tone)))),
                ],
              ),
            ),
          ],
          onTap: () => onPick(VideoSourceKind.external),
        ),
      );
      final pickPath = onPath;
      if (!phoneOn && !ipad && pickPath != null) {
        final s = S.of(context);
        children.add(
          Padding(
            key: const ValueKey('video-path'),
            padding: const EdgeInsetsDirectional.fromSTEB(16, 4, 16, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(s.liveVideoPathLabel, style: text.labelLarge!.copyWith(color: SurauColors.muted)),
                const SizedBox(height: 8),
                SegmentedButton<String>(
                  key: const ValueKey('video-path-choice'),
                  segments: [
                    ButtonSegment(value: videoPathDevice, label: Text(s.liveVideoPathDevice, textAlign: TextAlign.center)),
                    ButtonSegment(value: videoPathBox, label: Text(s.liveVideoPathBox, textAlign: TextAlign.center)),
                  ],
                  selected: {source.videoPath == videoPathBox ? videoPathBox : videoPathDevice},
                  showSelectedIcon: false,
                  onSelectionChanged: readOnly
                      ? null
                      : (sel) {
                          if (sel.isNotEmpty) pickPath(sel.first);
                        },
                ),
                if (source.boxPull) ...[
                  const SizedBox(height: 8),
                  Text(
                    s.liveVideoPathBoxNote,
                    key: const ValueKey('video-path-box-note'),
                    style: text.bodySmall!.copyWith(color: SurauColors.muted),
                  ),
                ],
              ],
            ),
          ),
        );
      }
      if (!phoneOn && cam.reachable == false) {
        children.add(
          Container(
            key: const ValueKey('video-unreachable-note'),
            padding: const EdgeInsets.all(14),
            color: SurauColors.goldSoft,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.warning_amber_rounded, color: SurauColors.ink),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(liveSourceCameraUnreachableNote(lang, cam.name),
                      style: text.bodyMedium!.copyWith(color: SurauColors.ink)),
                ),
              ],
            ),
          ),
        );
      }
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children);
  }
}

// ---- the shared picture ----

/// The picture of a live this device does not pull itself (another device
/// holds the camera, or the box pulls it): shown THROUGH the box, never by a
/// second pull of the camera. The box's own still of the running live
/// ([fetch], `GET /api/live/notice/frame.jpg`) is read again every [every].
class SharedPictureView extends StatefulWidget {
  const SharedPictureView({super.key, required this.fetch, this.every = const Duration(seconds: 10)});

  /// The latest still as JPEG bytes; null (or a throw) while the box has none.
  final Future<Uint8List?> Function() fetch;
  final Duration every;

  @override
  State<SharedPictureView> createState() => _SharedPictureViewState();
}

class _SharedPictureViewState extends State<SharedPictureView> {
  Uint8List? _frame;
  Timer? _timer;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
    _timer = Timer.periodic(widget.every, (_) => unawaited(_load()));
  }

  Future<void> _load() async {
    if (_busy) return;
    _busy = true;
    try {
      final b = await widget.fetch();
      if (mounted && b != null && b.isNotEmpty) setState(() => _frame = b);
    } on Object {
      // no still yet: the last one (or the placeholder) stays
    } finally {
      _busy = false;
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final frame = _frame;
    return ColoredBox(
      key: const ValueKey('live-shared-picture'),
      color: SurauColors.glass,
      child: frame == null
          ? const Center(child: Icon(Icons.connected_tv_rounded, size: 44, color: Colors.white54))
          : LayoutBuilder(
              // Contain never draws wider (or taller) than the frame's box, so that side is enough to stay sharp.
              builder: (context, box) => Image.memory(
                frame,
                fit: BoxFit.contain,
                gaplessPlayback: true,
                cacheWidth: decodePx(context, box.maxWidth),
                cacheHeight: box.maxWidth.isFinite ? null : decodePx(context, box.maxHeight),
                errorBuilder: (_, _, _) => const SizedBox.shrink(),
              ),
            ),
    );
  }
}

// ---- "Audio" ----

class AudioCardBody extends StatelessWidget {
  const AudioCardBody({
    super.key,
    required this.rows,
    required this.notices,
    required this.onVolume,
    required this.onMute,
    required this.onUseOnly,
    this.onToggle,
    this.onRowMute,
  });

  /// The choice of the sound (one at a time) and a row's own mute (volume to 0 and back). The loudness lift and the sound
  /// to picture correction are on "Sumber audio".
  final void Function(String id, bool on)? onToggle;
  final void Function(String id)? onRowMute;

  final List<AudioRowModel> rows;
  final List<AudioNotice> notices;
  final void Function(String id, int volume) onVolume;
  final VoidCallback onMute;
  final void Function(String id) onUseOnly;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (var i = 0; i < rows.length; i++) ...[
          if (i > 0) const Divider(height: 1),
          AudioRowTile(
            row: rows[i],
            onVolume: onVolume,
            onMute: onMute,
            onToggle: onToggle,
            onRowMute: onRowMute,
          ),
        ],
        if (notices.isNotEmpty) const SizedBox(height: 4),
        for (final n in notices) AudioNoticeTile(notice: n, onAction: onUseOnly),
        if (notices.isNotEmpty) const SizedBox(height: 8),
      ],
    );
  }
}

/// The one-choice mark of a sound row (the sound is chosen, never added or removed): a filled ring for the chosen one. A tap on
/// an unchosen row chooses it; the chosen one stays chosen.
class AudioChoice extends StatelessWidget {
  const AudioChoice({super.key, required this.selected, required this.onSelected});

  final bool selected;
  final VoidCallback? onSelected;

  @override
  Widget build(BuildContext context) => IconButton(
    onPressed: selected ? null : onSelected,
    icon: Icon(
      selected ? Icons.radio_button_checked_rounded : Icons.radio_button_unchecked_rounded,
      color: onSelected == null && !selected ? SurauColors.outline : SurauColors.teal,
    ),
  );
}

class AudioRowTile extends StatelessWidget {
  const AudioRowTile({
    super.key,
    required this.row,
    required this.onVolume,
    required this.onMute,
    this.onToggle,
    this.onRowMute,
  });

  final AudioRowModel row;
  final void Function(String id, int volume) onVolume;
  final VoidCallback onMute;
  final void Function(String id, bool on)? onToggle;
  final void Function(String id)? onRowMute;

  IconData get _icon => switch (row.id) {
    idCamera => row.dim ? Icons.videocam_off_rounded : Icons.videocam_rounded,
    idBoxInput => Icons.settings_input_component_rounded,
    _ => row.mute && row.tone == RowTone.idle ? Icons.mic_off_rounded : Icons.mic_rounded,
  };

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    return Opacity(
      opacity: row.dim ? 0.6 : 1,
      child: Padding(
        key: ValueKey('audio-row-${row.id}'),
        padding: const EdgeInsetsDirectional.fromSTEB(20, 14, 8, 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(_icon, color: SurauColors.teal),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(row.name, style: text.titleSmall),
                      const SizedBox(height: 2),
                      Row(
                        children: [
                          ToneDot(row.tone),
                          const SizedBox(width: 6),
                          Flexible(
                            child: Text(
                              row.status,
                              key: ValueKey('audio-status-${row.id}'),
                              style: text.bodySmall!.copyWith(color: _toneInk(row.tone), fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      ),
                      if (row.chip != null)
                        Padding(
                          padding: const EdgeInsetsDirectional.only(top: 6),
                          child: Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: KeyedSubtree(key: ValueKey('audio-chip-${row.id}'), child: AlignChip(row.chip!)),
                          ),
                        ),
                    ],
                  ),
                ),
                if (row.slider || row.mute) Padding(padding: const EdgeInsetsDirectional.only(top: 6), child: LevelMeter(row.level)),
                if (row.toggle != null)
                  Semantics(
                    label: '${liveAudioInputUse(lang)}: ${row.name}',
                    inMutuallyExclusiveGroup: true,
                    checked: row.toggle!,
                    child: AudioChoice(
                      key: ValueKey('audio-switch-${row.id}'),
                      selected: row.toggle!,
                      onSelected: row.readOnly || !row.toggleEnabled || onToggle == null ? null : () => onToggle!(row.id, true),
                    ),
                  ),
                const SizedBox(width: 12),
              ],
            ),
            if (row.slider)
              Padding(
                padding: const EdgeInsetsDirectional.only(end: 12),
                child: Row(
                  children: [
                    Text(liveAudioVolume(lang), style: text.bodySmall!.copyWith(color: SurauColors.muted)),
                    Expanded(
                      child: Slider(
                        key: ValueKey('audio-volume-${row.id}'),
                        value: row.volume.toDouble(),
                        min: 0,
                        max: 100,
                        divisions: 20,
                        semanticFormatterCallback: (v) => '${v.round()}%',
                        onChanged: row.readOnly || !row.on ? null : (v) => onVolume(row.id, v.round()),
                      ),
                    ),
                    SizedBox(
                      width: 48,
                      child: Text(
                        '${row.volume}%',
                        key: ValueKey('audio-volume-text-${row.id}'),
                        textAlign: TextAlign.end,
                        style: text.labelLarge!.copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
                      ),
                    ),
                  ],
                ),
              ),
            if (row.rowMute && !row.readOnly && onRowMute != null)
              Padding(
                padding: const EdgeInsetsDirectional.only(top: 8, end: 12),
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: OutlinedButton.icon(
                    key: ValueKey('audio-rowmute-${row.id}'),
                    onPressed: () => onRowMute!(row.id),
                    icon: Icon(row.volume == 0 || !row.on ? Icons.volume_up_rounded : Icons.volume_off_rounded, size: 18),
                    label: Text(row.volume == 0 || !row.on ? liveAudioUnmuteSource(lang) : liveAudioMuteSource(lang)),
                  ),
                ),
              ),
            if (row.mute && !row.readOnly)
              Padding(
                padding: const EdgeInsetsDirectional.only(top: 8, end: 12),
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: OutlinedButton.icon(
                    key: const ValueKey('audio-mute'),
                    onPressed: onMute,
                    icon: Icon(row.tone == RowTone.idle ? Icons.mic_rounded : Icons.mic_off_rounded, size: 18),
                    label: Text(row.tone == RowTone.idle ? liveAudioUnmute(lang) : liveAudioMute(lang)),
                  ),
                ),
              ),
            if (row.hint != null)
              Padding(
                padding: const EdgeInsetsDirectional.only(top: 6, end: 12),
                child: Text(row.hint!, key: ValueKey('audio-hint-${row.id}'), style: text.bodySmall!.copyWith(color: SurauColors.muted)),
              ),
          ],
        ),
      ),
    );
  }
}

/// Over the preview: the name of the one sound on air and its level.
class MixedLevelChip extends StatelessWidget {
  const MixedLevelChip({super.key, required this.level, required this.silent, required this.name});

  final String name;
  final double level;
  final bool silent;

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.55),
        borderRadius: BorderRadius.circular(SurauTheme.radiusChip),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(silent ? Icons.volume_off_rounded : Icons.volume_up_rounded, color: Colors.white, size: 16),
          const SizedBox(width: 6),
          Text(silent ? liveNoSound(lang) : name, style: text.labelMedium!.copyWith(color: Colors.white)),
          if (!silent) ...[const SizedBox(width: 8), LevelMeter(level)],
        ],
      ),
    );
  }
}

// ---- "Kawalan kamera" (Lane X) ----

/// The exposure steps the camera accepts, in tenths of an EV (the box moves any other value to the nearest one).
const List<int> cameraExposureSteps = [-30, -27, -23, -20, -17, -13, -10, -7, -3, 0, 3, 7, 10, 13, 17, 20, 23, 27, 30];

/// The call of one camera action: the gateway's `controlLiveCamera`.
typedef CameraControlSend =
    Future<CameraControlOutcome> Function({double? exposure, int? preset, bool resetPosition, bool? aiTracking, bool applyProfile});

/// "+1.3", "0.0", "-2.7": a step in tenths as people read it.
String cameraExposureLabel(int tenths) => '${tenths > 0 ? '+' : ''}${(tenths / 10).toStringAsFixed(1)}';

/// The collapsed "Kawalan kamera" row under the external camera: Kecerahan (minus and plus), Kedudukan (1, 2, 3, Asal)
/// and Jejak automatik. Drawn only while the camera's control opt-in is on. Each tap is one call; the box says whether
/// the camera answered and the row shows it quietly, never as a failure of the live.
class CameraControlRow extends StatefulWidget {
  const CameraControlRow({super.key, required this.send, this.hasBrightness = true, this.profile});

  final CameraControlSend send;

  /// False for a camera whose method has no brightness command (the buttons are left out).
  final bool hasBrightness;

  /// The saved profile: after "Terapkan tetapan kamera" the row shows its brightness and tracking.
  final LiveCameraProfile? profile;

  @override
  State<CameraControlRow> createState() => _CameraControlRowState();
}

class _CameraControlRowState extends State<CameraControlRow> {
  bool _open = false;
  bool _busy = false;
  int _step = cameraExposureSteps.indexOf(0);
  bool _tracking = false;
  String? _status;

  /// Runs one call and says what came back; [onSent] updates the shown value only when the message left the box.
  Future<void> _run(Future<CameraControlOutcome> Function() call, void Function() onSent) async {
    if (_busy) return;
    final s = S.of(context);
    setState(() {
      _busy = true;
      _status = null;
    });
    String status;
    var sent = false;
    try {
      final out = await call();
      sent = out.sent;
      status = !out.sent
          ? s.liveCamCtlFailed
          : out.confirmed
          ? s.liveCamCtlConfirmed
          : s.liveCamCtlSent;
    } on Object {
      status = s.liveCamCtlFailed;
    }
    if (!mounted) return;
    setState(() {
      _busy = false;
      _status = status;
      if (sent) onSent();
    });
  }

  /// The main button: the box sends the saved profile (preset, focus, tracking, brightness) in one call.
  void _apply() {
    unawaited(
      _run(() => widget.send(applyProfile: true), () {
        final p = widget.profile;
        if (p == null) return;
        _step = cameraExposureSteps.indexOf((p.exposureEv * 10).round()).clamp(0, cameraExposureSteps.length - 1);
        _tracking = p.tracking == 'human';
      }),
    );
  }

  void _bright(int delta) {
    final next = (_step + delta).clamp(0, cameraExposureSteps.length - 1);
    if (next == _step) return;
    unawaited(_run(() => widget.send(exposure: cameraExposureSteps[next] / 10), () => _step = next));
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final muted = text.bodySmall!.copyWith(color: SurauColors.muted);
    Widget line(String title, Widget trailing) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(child: Text(title, style: text.titleSmall)),
          trailing,
        ],
      ),
    );
    return Card(
      key: const ValueKey('camera-control-row'),
      margin: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            key: const ValueKey('camera-control-toggle'),
            onTap: () => setState(() => _open = !_open),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 52),
              child: Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(16, 8, 12, 8),
                child: Row(
                  children: [
                    const Icon(Icons.tune_rounded, color: SurauColors.teal),
                    const SizedBox(width: 12),
                    Expanded(child: Text(s.liveCamCtlTitle, style: text.titleSmall)),
                    Icon(_open ? Icons.expand_less_rounded : Icons.expand_more_rounded, color: SurauColors.muted),
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 12),
            child: FilledButton.icon(
              key: const ValueKey('camera-control-apply'),
              onPressed: _busy ? null : _apply,
              icon: const Icon(Icons.auto_fix_high_rounded),
              label: Text(s.liveCamCtlApply),
            ),
          ),
          if (!_open && _status != null)
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 12),
              child: Text(_status!, key: const ValueKey('camera-control-status'), style: muted),
            ),
          if (_open)
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (widget.hasBrightness)
                    line(
                      s.liveCamCtlBrightness,
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          IconButton.outlined(
                            key: const ValueKey('camera-control-darker'),
                            tooltip: s.liveCamCtlBrightnessDown,
                            onPressed: _busy || _step == 0 ? null : () => _bright(-1),
                            icon: const Icon(Icons.remove_rounded),
                          ),
                          SizedBox(
                            width: 64,
                            child: Text(
                              cameraExposureLabel(cameraExposureSteps[_step]),
                              key: const ValueKey('camera-control-ev'),
                              textAlign: TextAlign.center,
                              style: text.titleMedium,
                            ),
                          ),
                          IconButton.outlined(
                            key: const ValueKey('camera-control-brighter'),
                            tooltip: s.liveCamCtlBrightnessUp,
                            onPressed: _busy || _step == cameraExposureSteps.length - 1 ? null : () => _bright(1),
                            icon: const Icon(Icons.add_rounded),
                          ),
                        ],
                      ),
                    ),
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(s.liveCamCtlPosition, style: text.titleSmall),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final n in const [1, 2, 3])
                        OutlinedButton(
                          key: ValueKey('camera-control-preset-$n'),
                          onPressed: _busy ? null : () => unawaited(_run(() => widget.send(preset: n), () {})),
                          child: Text('$n'),
                        ),
                      OutlinedButton(
                        key: const ValueKey('camera-control-home'),
                        onPressed: _busy ? null : () => unawaited(_run(() => widget.send(resetPosition: true), () {})),
                        child: Text(s.liveCamCtlHome),
                      ),
                    ],
                  ),
                  SwitchListTile(
                    key: const ValueKey('camera-control-tracking'),
                    contentPadding: EdgeInsets.zero,
                    title: Text(s.liveCamCtlTracking, style: text.titleSmall),
                    value: _tracking,
                    onChanged: _busy ? null : (v) => unawaited(_run(() => widget.send(aiTracking: v), () => _tracking = v)),
                  ),
                  if (_status != null) Text(_status!, key: const ValueKey('camera-control-status'), style: muted),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

// ---- "Gambar utama": the main picture among the saved sources (2026.12.1, mockups 3A, 3B, 4F, 5B) ----

IconData _kindIcon(vsg.VideoSourceKind kind) => switch (kind) {
  vsg.VideoSourceKind.laptop => Icons.laptop_rounded,
  _ => Icons.videocam_rounded,
};

/// The icon of a saved source's kind, for the two-picture card.
IconData sourceKindIcon(vsg.VideoSourceKind kind) => _kindIcon(kind);

/// The ink of a state word, for the two-picture card.
Color toneInkOf(RowTone t) => _toneInk(t);

/// The state of a saved source as a dot and a word: Sedia, Tidak dapat dihubungi, waiting for the laptop or the camera, or
/// "Belum diuji" while the box has not tried it.
(RowTone, String) sourceStateLine(AppLang lang, vsg.VideoSource s) => switch (s.state) {
  vsg.VideoSourceState.ready => (RowTone.ok, srcStateReady(lang)),
  vsg.VideoSourceState.unreachable => (RowTone.off, srcStateUnreachable(lang)),
  vsg.VideoSourceState.waiting => (
    RowTone.warn,
    s.kind == vsg.VideoSourceKind.laptop ? srcStateWaitingLaptop(lang) : srcStateWaitingCamera(lang),
  ),
  vsg.VideoSourceState.unknown => (RowTone.idle, liveSourceCameraUntested(lang)),
};

/// "Kamera Mimbar, sedia": the folded line of the "Gambar utama" row.
String mainSummaryText(AppLang lang, LiveSourceState s) {
  final src = s.mainSource;
  if (src == null) return picPhoneOrIpad(lang, ipad: false);
  final word = sourceStateLine(lang, src).$2;
  final lower = word.isEmpty ? word : '${word[0].toLowerCase()}${word.substring(1)}';
  return '${src.name}${lang == AppLang.ar ? '،' : ','} $lower';
}

/// The phone camera's name in the list (the iPad's own camera on an iPad).
String picPhoneOrIpad(AppLang lang, {required bool ipad}) => ipad ? liveSourceIpadCamera(lang) : picPhone(lang);

RowTone mainSummaryTone(LiveSourceState s) {
  final src = s.mainSource;
  if (src == null) return RowTone.ok;
  return sourceStateLine(AppLang.ms, src).$1;
}

/// One choice of a list of main pictures: radio, icon, name, and a dot with the state (or a plain line).
class MainPickRow extends StatelessWidget {
  const MainPickRow({
    super.key,
    required this.selected,
    required this.icon,
    required this.title,
    this.sub,
    this.state,
    this.note,
    this.onTap,
    this.disabled = false,
  });

  final bool selected;
  final IconData icon;
  final String title;

  /// A plain grey line under the name (the phone camera).
  final String? sub;

  /// The dot and word of a saved source.
  final (RowTone, String)? state;

  /// An extra grey line (a reason the row cannot be picked, "Sedang digunakan").
  final String? note;
  final VoidCallback? onTap;
  final bool disabled;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final st = state;
    return Semantics(
      selected: selected,
      enabled: !disabled,
      child: InkWell(
        onTap: disabled ? null : onTap,
        child: Opacity(
          opacity: disabled ? 0.55 : 1,
          child: Container(
            constraints: const BoxConstraints(minHeight: 56),
            padding: const EdgeInsetsDirectional.fromSTEB(16, 10, 16, 10),
            decoration: BoxDecoration(
              color: selected ? SurauColors.tealSoft.withValues(alpha: 0.5) : null,
              border: BorderDirectional(start: BorderSide(color: selected ? SurauColors.teal : Colors.transparent, width: 3)),
            ),
            child: Row(
              children: [
                Icon(
                  selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                  color: selected ? SurauColors.teal : SurauColors.outline,
                ),
                const SizedBox(width: 12),
                Icon(icon, color: SurauColors.teal),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: text.titleSmall),
                      if (sub != null) Text(sub!, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
                      if (st != null)
                        Padding(
                          padding: const EdgeInsetsDirectional.only(top: 2),
                          child: Row(
                            children: [
                              ToneDot(st.$1),
                              const SizedBox(width: 6),
                              Flexible(child: Text(st.$2, style: text.bodySmall!.copyWith(color: _toneInk(st.$1)))),
                            ],
                          ),
                        ),
                      if (note != null) Text(note!, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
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

/// The path choice of an RTSP main picture on an Android phone: "Video diambil oleh" this phone or the MAXCOM box.
class VideoPathChoice extends StatelessWidget {
  const VideoPathChoice({super.key, required this.source, required this.readOnly, required this.onPath});

  final LiveSourceState source;
  final bool readOnly;
  final void Function(String path) onPath;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final s = S.of(context);
    return Padding(
      key: const ValueKey('video-path'),
      padding: const EdgeInsetsDirectional.fromSTEB(16, 4, 16, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(s.liveVideoPathLabel, style: text.labelLarge!.copyWith(color: SurauColors.muted)),
          const SizedBox(height: 8),
          SegmentedButton<String>(
            key: const ValueKey('video-path-choice'),
            segments: [
              ButtonSegment(value: videoPathDevice, label: Text(s.liveVideoPathDevice, textAlign: TextAlign.center)),
              ButtonSegment(value: videoPathBox, label: Text(s.liveVideoPathBox, textAlign: TextAlign.center)),
            ],
            selected: {source.videoPath == videoPathBox ? videoPathBox : videoPathDevice},
            showSelectedIcon: false,
            onSelectionChanged: readOnly
                ? null
                : (sel) {
                    if (sel.isNotEmpty) onPath(sel.first);
                  },
          ),
          if (source.boxPull) ...[
            const SizedBox(height: 8),
            Text(
              s.liveVideoPathBoxNote,
              key: const ValueKey('video-path-box-note'),
              style: text.bodySmall!.copyWith(color: SurauColors.muted),
            ),
          ],
        ],
      ),
    );
  }
}

/// Before the start (mockup 3B): "Kamera telefon" and every offered saved source with its state; "Tambah sumber" is behind
/// the gear (S4), this list only chooses. A source that is not offered is not in the list. An unreachable one can be picked (the start
/// then answers as a camera refusal does today) and says so.
class MainPicturePicker extends StatelessWidget {
  const MainPicturePicker({
    super.key,
    required this.source,
    required this.ipad,
    required this.readOnly,
    required this.onPick,
    this.onPath,
  });

  final LiveSourceState source;
  final bool ipad;
  final bool readOnly;
  final void Function(String ref) onPick;

  /// "Video diambil oleh", under an RTSP main picture on an Android phone only.
  final void Function(String path)? onPath;

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final main = source.mainRef;
    final src = source.mainSource;
    final children = <Widget>[
      MainPickRow(
        key: const ValueKey('main-pick-phone'),
        selected: main == phoneRef,
        icon: Icons.smartphone_rounded,
        title: picPhoneOrIpad(lang, ipad: ipad),
        sub: ipad ? liveSourceIpadCameraHint(lang) : picPhoneSub(lang),
        disabled: readOnly,
        onTap: () => onPick(phoneRef),
      ),
      for (final s in source.offeredSources)
        MainPickRow(
          key: ValueKey('main-pick-${s.id}'),
          selected: main == s.id,
          icon: _kindIcon(s.kind),
          title: s.name,
          state: sourceStateLine(lang, s),
          disabled: readOnly,
          onTap: () => onPick(s.id),
        ),
    ];
    final pickPath = onPath;
    if (src != null && src.type == 'rtsp' && !ipad && pickPath != null) {
      children.add(VideoPathChoice(source: source, readOnly: readOnly, onPath: pickPath));
    }
    if (src != null && src.state == vsg.VideoSourceState.unreachable) {
      children.add(
        Container(
          key: const ValueKey('video-unreachable-note'),
          padding: const EdgeInsets.all(14),
          color: SurauColors.goldSoft,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(Icons.warning_amber_rounded, color: SurauColors.ink),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  liveSourceCameraUnreachableNote(lang, src.name),
                  style: text.bodyMedium!.copyWith(color: SurauColors.ink),
                ),
              ),
            ],
          ),
        ),
      );
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children);
  }
}

/// During a live (mockup 5B): the main picture by name, whether it is received, and "Pilih" when this device may change
/// it. [onChoose] null hides the link (another device's live this member may not steer, or a live that does not allow it).
class MainPictureCard extends StatelessWidget {
  const MainPictureCard({super.key, required this.name, required this.lost, required this.phone, this.onChoose});

  final String name;
  final bool lost;
  final bool phone;
  final VoidCallback? onChoose;

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final tone = lost ? RowTone.off : RowTone.ok;
    return Card(
      key: const ValueKey('live-main-card'),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 72),
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(16, 10, 8, 10),
          child: Row(
            children: [
              Icon(phone ? Icons.smartphone_rounded : Icons.videocam_rounded, color: SurauColors.teal, size: 26),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(picMain(lang), style: text.bodySmall!.copyWith(color: SurauColors.muted)),
                    Text(name, key: const ValueKey('live-main-name'), style: text.titleSmall),
                    Row(
                      children: [
                        ToneDot(tone),
                        const SizedBox(width: 6),
                        Flexible(
                          child: Text(
                            lost ? picLost(lang) : picReceived(lang),
                            key: const ValueKey('live-main-state'),
                            style: text.bodySmall!.copyWith(color: _toneInk(tone)),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              if (onChoose != null)
                TextButton(
                  key: const ValueKey('live-main-choose'),
                  style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
                  onPressed: onChoose,
                  child: Text(picChoose(lang)),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Sheet 4F: choose another main picture without stopping the live. The list is every offered saved source and, when this
/// device can send its own camera, the phone. The one on air is marked "Sedang digunakan"; a source that is not ready is
/// shown with its state and cannot be picked. "Tukar gambar" asks [onChange] and closes the sheet when the box took it; a
/// refusal is worded under the list and the old choice stays.
class MainPictureSheet extends StatefulWidget {
  const MainPictureSheet({
    super.key,
    required this.sources,
    required this.currentRef,
    required this.phoneAllowed,
    required this.ipad,
    required this.soundFollows,
    required this.onChange,
    this.smallRef,
  });

  /// The small picture of a two-picture live: it cannot also be the main one, so its row is grey (`picture_same`).
  final String? smallRef;

  final List<vsg.VideoSource> sources;
  final String currentRef;
  final bool phoneAllowed;
  final bool ipad;

  /// The camera's own sound is on air in a one-picture live: it moves with the main picture, and the sheet says so.
  final bool soundFollows;
  final Future<PictureChange> Function(String ref) onChange;

  @override
  State<MainPictureSheet> createState() => _MainPictureSheetState();
}

class _MainPictureSheetState extends State<MainPictureSheet> {
  late String _pick = widget.currentRef;
  bool _busy = false;
  String? _error;

  Future<void> _apply() async {
    if (_busy || _pick == widget.currentRef) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final r = await widget.onChange(_pick);
    if (!mounted) return;
    if (r.ok) {
      Navigator.of(context).pop(true);
      return;
    }
    setState(() {
      _busy = false;
      _pick = widget.currentRef;
      _error = picRefusal(appLangOf(context), r.code, r.message);
    });
  }

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final s = S.of(context);
    String? pickedName;
    for (final x in widget.sources) {
      if (x.id == _pick) pickedName = x.name;
    }
    final showSound = widget.soundFollows && _pick != widget.currentRef && _pick != phoneRef && pickedName != null;
    return SafeArea(
      child: SingleChildScrollView(
        child: Column(
          key: const ValueKey('main-sheet'),
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(20, 4, 20, 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Semantics(header: true, child: Text(picChooseMainTitle(lang), style: text.titleLarge)),
                  const SizedBox(height: 4),
                  Text(
                    // the camera's own sound moves with the picture: the body then says only that the TV and YouTube change
                    widget.soundFollows ? picChooseMainBodyTogether(lang) : picChooseMainBody(lang),
                    key: const ValueKey('main-sheet-body'),
                    style: text.bodySmall!.copyWith(color: SurauColors.muted),
                  ),
                ],
              ),
            ),
            for (final x in widget.sources)
              _sheetRow(
                lang,
                ref: x.id,
                icon: _kindIcon(x.kind),
                title: x.name,
                state: widget.currentRef == x.id
                    ? (RowTone.ok, picInUse(lang))
                    : widget.smallRef == x.id
                    ? (RowTone.idle, picInUseAsSmall(lang))
                    : sourceStateLine(lang, x),
                disabled:
                    widget.smallRef == x.id ||
                    (widget.currentRef != x.id && (x.state == vsg.VideoSourceState.unreachable || x.state == vsg.VideoSourceState.waiting)),
              ),
            if (widget.phoneAllowed)
              _sheetRow(
                lang,
                ref: phoneRef,
                icon: Icons.smartphone_rounded,
                title: picPhoneOrIpad(lang, ipad: widget.ipad),
                sub: widget.currentRef == phoneRef
                    ? picInUse(lang)
                    : widget.smallRef == phoneRef
                    ? picInUseAsSmall(lang)
                    : (widget.ipad ? liveSourceIpadCameraHint(lang) : picPhoneSub(lang)),
                disabled: widget.smallRef == phoneRef,
              ),
            if (showSound)
              Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(20, 8, 20, 0),
                child: Row(
                  key: const ValueKey('main-sheet-note'),
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(Icons.volume_up_rounded, size: 20, color: SurauColors.muted),
                    const SizedBox(width: 8),
                    Expanded(child: Text(picMainSoundNote(lang, pickedName), style: text.bodySmall!.copyWith(color: SurauColors.ink))),
                  ],
                ),
              ),
            if (_error != null)
              Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(20, 8, 20, 0),
                child: Semantics(
                  liveRegion: true,
                  child: Text(
                    _error!,
                    key: const ValueKey('main-sheet-error'),
                    style: text.bodyMedium!.copyWith(color: SurauColors.dangerInk),
                  ),
                ),
              ),
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(20, 12, 20, 12),
              child: Row(
                children: [
                  TextButton(
                    key: const ValueKey('main-sheet-close'),
                    onPressed: _busy ? null : () => Navigator.of(context).pop(false),
                    child: Text(s.actionClose),
                  ),
                  const Spacer(),
                  FilledButton(
                    key: const ValueKey('main-sheet-apply'),
                    onPressed: _busy || _pick == widget.currentRef ? null : _apply,
                    child: Text(picChangeBtn(lang)),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _sheetRow(
    AppLang lang, {
    required String ref,
    required IconData icon,
    required String title,
    String? sub,
    (RowTone, String)? state,
    bool disabled = false,
  }) => MainPickRow(
    key: ValueKey('main-sheet-pick-$ref'),
    selected: _pick == ref,
    icon: icon,
    title: title,
    sub: sub,
    state: state,
    disabled: disabled || _busy,
    onTap: () => setState(() {
      _pick = ref;
      _error = null;
    }),
  );
}
