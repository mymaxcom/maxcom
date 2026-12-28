// "Sumber video" (mockups 1 and 2): the page that replaces the Kamera luaran card on a box that has `videoSources`.
// The list is the page; adding and opening a source are pushed pages over it (each with its own Back arrow), so the
// shell's bottom bar stays. The key and password of a source are never kept here: the controller holds the list only.

import 'dart:async' show unawaited;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/app_lang.dart';
import '../../../app/providers.dart';
import '../../../app/shell.dart';
import '../../../app/theme.dart';
import '../../../l10n/generated/s.dart';
import '../../../l10n/s_lookup.dart' show sFor;
import '../../../screens/widgets/box_read.dart' show writeErrorText;
import '../../../screens/settings_feature_screen.dart' show SettingsFeatureScreen, liveCameraFeatureKey;
import '../../../screens/widgets/pieces.dart' show toast;
import '../../labels_cam.dart' show liveSourceExternalCamera;
import '../../live/live_controller.dart' show liveBoxProvider;
import '../../labels_src.dart';
import '../../registry.g.dart' show features;
import '../../settings_repository.dart';
import '../../../box/box_client.dart' show SessionExpired;
import '../../settings_form.dart' show copyJson;
import '../../shell/box_gateway.dart' show OfflineWriteRefused;
import '../../shell/permissions.dart';
import '../../shell/video_sources_gateway.dart';
import '../brightness_card.dart';
import 'camera_control.dart' show CameraSourceController;
import 'source_detail.dart';
import 'source_find.dart';
import 'source_form_pull.dart';
import 'source_form_push.dart';
import 'source_pick.dart';
import 'sources_controller.dart';
import 'sources_list.dart';
import 'transport_card.dart';

const String _feature = 'liveCamera';

/// Whether the box can keep several saved sources: its health says `videoSources`. An older box, or one whose health
/// is not known yet, keeps today's Kamera luaran card.
final videoSourcesSupportedProvider = Provider<bool>((ref) {
  final h = ref.watch(healthProvider).value?.value;
  return h != null && h.supports('videoSources');
});

class VideoSourcesPage extends ConsumerStatefulWidget {
  const VideoSourcesPage({super.key, this.backTo});

  final String? backTo;

  @override
  ConsumerState<VideoSourcesPage> createState() => _VideoSourcesPageState();
}

class _VideoSourcesPageState extends ConsumerState<VideoSourcesPage> {
  late final SourcesController _c = SourcesController(() => ref.read(gatewayProvider), viaCloud: () => ref.read(isCloudGatewayProvider), liveUsesCamera: () => ref.read(liveBoxProvider).holdsCamera)
    ..addListener(_changed);

  @override
  void initState() {
    super.initState();
    _c.load();
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _c
      ..removeListener(_changed)
      ..dispose();
    super.dispose();
  }

  Future<void> _push(String title, Widget Function(BuildContext) body, {String? name}) => Navigator.of(context).push<void>(
    MaterialPageRoute<void>(settings: RouteSettings(name: name), builder: (_) => _SubPage(title: title, body: body)),
  );

  /// The pages of adding a source are named: when the source is saved they all go, and the list is read again.
  static const String _addRoute = 'src-add';

  /// "Tambah sumber": the search of the surau network comes first (a camera found, one tap, its login, the form with the
  /// address filled in); "Tidak jumpa kamera anda?" opens the choice of kind, which is also the first step where there
  /// is no surau network to search (the cloud).
  void _add() {
    final l = ref.read(appLangProvider);
    void leave(BuildContext from) {
      Navigator.of(from).popUntil((r) => r.settings.name != _addRoute);
      _c.load();
    }

    Future<void> openForm(BuildContext from, VideoSourceKind kind, {({CameraSourceController cam, String name})? found}) =>
        Navigator.of(from).push<void>(
          MaterialPageRoute<void>(
            settings: const RouteSettings(name: _addRoute),
            builder: (_) => _SubPage(
              title: srcAdd(ref.read(appLangProvider)),
              body: (formContext) {
                void back() => Navigator.of(formContext).pop();
                return kind.isPush
                    ? SourceFormPush(controller: _c, kind: kind, onDone: () => leave(formContext), onChangeKind: back)
                    : SourceFormPull(controller: _c, kind: kind, found: found, onDone: () => leave(formContext), onChangeKind: back);
              },
            ),
          ),
        );

    Future<void> pick(BuildContext from) => Navigator.of(from).push<void>(
      MaterialPageRoute<void>(
        settings: const RouteSettings(name: _addRoute),
        builder: (_) => _SubPage(
          title: srcAdd(ref.read(appLangProvider)),
          body: (pickContext) => SourcePick(onPick: (kind) => unawaited(openForm(pickContext, kind))),
        ),
      ),
    );

    if (_c.viaCloud) {
      unawaited(pick(context));
      return;
    }
    _push(srcAdd(l), name: _addRoute, (findContext) {
      return SourceFind(
        controller: _c,
        onManual: () => unawaited(pick(findContext)),
        onLaptop: () => unawaited(openForm(findContext, VideoSourceKind.laptop)),
        onFound: (cam, name) => openForm(findContext, VideoSourceKind.ipCamera, found: (cam: cam, name: name)),
      );
    });
  }

  /// "Kecerahan gambar" and "Protokol rangkaian" are settings of the whole feature, not of one source: each is saved at
  /// once, through the same settings route and repository as the Kamera luaran card's Simpan (queued when the cloud
  /// carries it). False when nothing was saved.
  Future<bool> _saveField(String field, String v) async {
    final s = S.of(context);
    final repo = ref.read(settingsRepositoryProvider);
    if (repo == null) return false;
    final canSeeSystem = canSee(ref.read(rolesProvider), 'system:write');
    try {
      // The first save of a feature with no stored row sends the whole row, as the settings form does (B4).
      final first = await repo.rowMissing(_feature);
      if (first) {
        final f = features.firstWhere((x) => x.key == _feature);
        final row = <String, dynamic>{'enabled': f.defaultEnabled, ...copyJson(f.defaults) as Map<String, dynamic>};
        await repo.save(_feature, fullRowPatch(_feature, row, changed: {field: v}, includeSystem: canSeeSystem));
      } else {
        await repo.save(_feature, {field: v});
      }
      if (mounted) toast(context, repo.lastSaveQueued ? s.ra6SettingsSavedQueued : s.settingsSaved);
      return true;
    } on SettingsSaveError catch (e) {
      if (mounted) toast(context, e.text(s));
    } on SessionExpired {
      // the session screen takes over
    } catch (e) {
      if (mounted) toast(context, e is OfflineWriteRefused ? OfflineWriteRefused.message : writeErrorText(s, e));
    }
    return false;
  }

  String _stored(String field, String fallback) {
    final saved = ref.read(settingsProvider).value?.value[_feature];
    return saved is Map && saved[field] is String ? saved[field] as String : fallback;
  }

  void _open(VideoSource s) {
    _push(s.name, (detailContext) {
      return SourceDetail(
        controller: _c,
        source: s,
        // the saved camera is the source `external`; its network protocol is the feature's `transport`
        transport: s.id == 'external'
            ? TransportCard(
                value: _stored('transport', 'auto'),
                readOnly: !canWriteSettingsFeature(ref.read(rolesProvider), _feature),
                onSave: (v) => _saveField('transport', v),
              )
            : null,
        onClose: () {
          Navigator.of(detailContext).pop();
          _c.load();
        },
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final lang = ref.watch(appLangProvider);
    ref.watch(liveBoxProvider.select((st) => st.holdsCamera));
    _c.lang = lang;
    final list = _c.list;
    final Widget body;
    if (list != null) {
      ref.watch(settingsProvider);
      final brightness = _stored('brightness', 'auto');
      body = SurauTheme.page(
        children: [
          SourcesListView(list: list, onOpen: _open, onAdd: _add, onRefresh: _c.refresh),
          // On a cloud session whose cloud and Box have not merged the camera into the sources, the list leaves the saved
          // camera out: it stays reachable read-only (the old card that edited it is gone). Once merged the camera is a row.
          if (ref.watch(isCloudGatewayProvider) && !list.sources.any((x) => x.id == 'external')) ...[
            Card(
              child: ListTile(
                key: const ValueKey('src-open-camera-card'),
                leading: const Icon(Icons.videocam_outlined),
                title: Text(liveSourceExternalCamera(lang)),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => Navigator.of(context).push<void>(
                  MaterialPageRoute<void>(builder: (_) => const SettingsFeatureScreen(featureKey: liveCameraFeatureKey, legacyCard: true)),
                ),
              ),
            ),
            const SizedBox(height: 16),
          ],
          BrightnessCard(
            key: const ValueKey('src-brightness'),
            value: brightness,
            readOnly: !canWriteSettingsFeature(ref.watch(rolesProvider), _feature),
            onChanged: (v) => _saveField('brightness', v),
          ),
        ],
      );
    } else if (_c.loading) {
      body = const Padding(padding: EdgeInsets.symmetric(vertical: 24), child: LinearProgressIndicator(minHeight: 2));
    } else {
      body = SurauTheme.page(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 28),
            child: Column(
              children: [
                const Icon(Icons.cloud_off_rounded, size: 36, color: SurauColors.outline),
                const SizedBox(height: 12),
                Text(_c.loadError ?? srcLoadFailed(lang), key: const ValueKey('src-load-failed'), textAlign: TextAlign.center),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  key: const ValueKey('src-retry'),
                  onPressed: _c.load,
                  icon: const Icon(Icons.refresh_rounded),
                  label: Text(sFor(lang).actionRetry),
                ),
              ],
            ),
          ),
        ],
      );
    }
    return ShellPage(backTo: widget.backTo, title: srcPageTitle(lang), body: body);
  }
}

/// A page pushed over the list: its own Back arrow, the same shell chrome.
class _SubPage extends ConsumerWidget {
  const _SubPage({required this.title, required this.body});

  final String title;
  final Widget Function(BuildContext context) body;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return ShellPage(
      title: title,
      body: SurauTheme.page(children: [Builder(builder: body)]),
    );
  }
}
