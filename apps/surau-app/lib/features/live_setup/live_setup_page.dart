// "Siaran langsung" behind the gear of the live screen (build 3, B3-G): the entries of the former "Tetapan siaran"
// fold, each opening the same form as before, with the TV card and the YouTube account card moved here as they were.
// A plain page pushed over the live screen: the live (and its heartbeat) stays open under it.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/providers.dart';
import '../../app/router.dart';
import '../../app/shell.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../labels.dart' show appLangOf;
import '../labels_cam.dart';
import '../live/live_screen.dart' show YoutubeAccountCard, liveBoxProvider, liveTvShowProvider;
import '../live/live_source.dart';
import '../live/live_source_widgets.dart';
import '../live/live_tv_show_card.dart';
import 'auto_frame_row.dart';
import '../screens/screens_data.dart';
import '../screens/tv_profile.dart' show selfTvId, tvProfileOf;

class LiveSetupPage extends ConsumerWidget {
  const LiveSetupPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final box = ref.watch(liveBoxProvider);
    final source = ref.watch(liveSourceProvider);
    final youtubeFeature = ref.watch(featureFlagsProvider).isOn('liveYoutube');
    // the YouTube account is not changed while this device's live runs (as in the fold before)
    final live = box.sessionId != null;
    return ShellPage(
      key: const ValueKey('live-setup-page'),
      title: s.liveTitle,
      body: ContentColumn(
        child: ListView(
          padding: const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 24),
          children: [
            Card(
              child: LiveSettingsLinks(
                leading: const LiveTvShowSection(),
                framing: const AutoFrameRow(),
                source: source,
                ipad: ref.watch(liveDeviceKindProvider) == 'ipad',
                account: youtubeFeature && !live ? YoutubeAccountCard(box: box) : null,
              ),
            ),
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(6, 12, 6, 0),
              child: Text(
                liveSetupAllAdmins(appLangOf(context)),
                key: const ValueKey('live-setup-note'),
                style: Theme.of(context).textTheme.bodySmall!.copyWith(color: SurauColors.muted),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The five entries as Konfigurasi's group "Siaran langsung" lists them.
class LiveSettingsGroupRows extends ConsumerWidget {
  const LiveSettingsGroupRows({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => LiveSettingsLinks(
    source: ref.watch(liveSourceProvider),
    ipad: ref.watch(liveDeviceKindProvider) == 'ipad',
    fromSettings: true,
  );
}

/// The entries: Sumber video (or the old "Kamera luaran"), the screen, YouTube and the recording, then the account.
class LiveSettingsLinks extends StatelessWidget {
  const LiveSettingsLinks({super.key, required this.source, this.ipad = false, this.account, this.leading, this.framing, this.fromSettings = false});

  /// The entries are listed in Konfigurasi: a form opened from here goes Back to Konfigurasi, not to the live screen.
  final bool fromSettings;

  /// The first item of the block (the card "Paparkan siaran langsung").
  final Widget? leading;

  /// The automatic framing row, right under the video sources (the gear page only; it shows nothing on a Box without it).
  final Widget? framing;

  final LiveSourceState source;

  /// This device is an iPad (its own camera is named so).
  final bool ipad;

  /// The YouTube account entry, last (null while a live runs or YouTube is not used).
  final Widget? account;

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    Widget row(String key, IconData icon, String title, Widget sub) => InkWell(
      key: ValueKey('live-settings-$key'),
      onTap: () => GoRouter.of(context).go(
        key == 'audio' ? AppRoutes.liveAudioSetup : AppRoutes.liveSettingsFor(key),
        extra: fromSettings ? AppRoutes.settings : null,
      ),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 64),
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(20, 10, 12, 10),
          child: Row(
            children: [
              Icon(icon, color: SurauColors.teal),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: text.titleSmall),
                    DefaultTextStyle(style: text.bodySmall!.copyWith(color: SurauColors.muted), child: sub),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right_rounded, color: SurauColors.outline),
            ],
          ),
        ),
      ),
    );

    final cameraOn = source.camera.enabled;
    return Column(
      children: [
        ?leading,
        // a box with saved sources opens the "Sumber video" pages: the entry is named as that page, with the main
        // picture's state; an older box keeps the old camera entry
        if (source.sourcesUi)
          row(
            'liveCamera',
            Icons.videocam_rounded,
            liveSourceVideoTitle(lang),
            DotSummary(
              mainSummaryTone(source),
              source.mainSource == null ? picPhoneOrIpad(lang, ipad: ipad) : mainSummaryText(lang, source),
            ),
          )
        else
          row(
            'liveCamera',
            Icons.videocam_rounded,
            liveSettingsCameraRow(lang),
            DotSummary(
              cameraOn ? RowTone.ok : RowTone.idle,
              cameraOn ? '${liveSettingsCameraOn(lang)}, ${source.camera.name}' : liveSettingsCameraOff(lang),
            ),
          ),
        ?framing,
        row('audio', Icons.mic_rounded, liveSettingsAudioRow(lang), Text(liveSettingsAudioHint(lang))),
        row('liveOnKiosk', Icons.tv_rounded, liveSettingsKioskRow(lang), Text(liveSettingsKioskHint(lang))),
        row('liveYoutube', Icons.smart_display_rounded, liveSettingsYoutubeRow(lang), Text(liveSettingsYoutubeHint(lang))),
        row('recording', Icons.fiber_manual_record_rounded, liveSettingsRecordingRow(lang), Text(liveSettingsRecordingHint(lang))),
        if (account != null) ...[const Divider(height: 1, indent: 20, endIndent: 20), account!],
      ],
    );
  }
}

/// "Paparkan siaran langsung" (build 5): one switch per box. A box that is a follower shows none; a box without the
/// route (a build 4 box) hides the card for the session.
class LiveTvShowSection extends ConsumerWidget {
  const LiveTvShowSection({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tv = ref.watch(liveTvShowProvider);
    if (tv.unavailable) return const SizedBox.shrink();
    final s = S.of(context);
    final data = ref.watch(screensDataProvider).value;
    if (data != null && data.isFollower) return const SizedBox.shrink();
    final settings = ref.watch(settingsProvider).value?.value;
    final enrolled = ref.watch(enrolledBoxProvider);
    final listed = data == null || data.lanOnly || data.olderBox ? const <ScreenRowData>[] : [for (final r in data.boxes) if (!r.removed) r];
    // the list could not be read: the one row `self` with the name the app already has
    final boxes = listed.isEmpty
        ? [ScreenRowData(kind: ScreenKind.main, id: selfTvId, name: enrolled?.name ?? '')]
        : listed;
    final rows = [
      for (final r in boxes)
        TvShowRow(
          tvId: r.id,
          name: r.name.isEmpty ? (enrolled?.name ?? 'MAXCOM') : r.name,
          kindLabel: r.kind == ScreenKind.main ? s.tvsMainBox : s.tvsFollowerBox,
          server: r.kind == ScreenKind.main,
          show: tv.pending[r.id] ?? (tvProfileOf(settings, r.id).show != false),
          busy: tv.busy.contains(r.id),
        ),
    ];
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 8),
      child: LiveTvShowCard(
        rows: rows,
        texts: TvShowTexts(
          title: s.liveTvShowTitle,
          hint: s.liveTvShowHint,
          serverBadge: s.liveTvShowServer,
          offLine: s.liveTvShowOff,
          allOffNote: s.liveTvShowAllOff,
          switchLabel: s.liveTvShowSwitch,
        ),
        onChanged: (tvId, show) async {
          final ok = await ref.read(liveTvShowProvider.notifier).set(tvId, show);
          if (!ok && context.mounted && !ref.read(liveTvShowProvider).unavailable) {
            ScaffoldMessenger.maybeOf(context)?.showSnackBar(SnackBar(content: Text(S.of(context).liveTvShowFailed)));
          }
        },
      ),
    );
  }
}
