// Mockups 1A (the list), 1B (nothing saved yet) and the full list: name, kind and protocol, and the state of each
// source; tapping a row opens it. "Tambah sumber" is off at eight sources and says why.

import 'dart:async' show Timer, unawaited;

import 'package:flutter/material.dart';

import '../../../app/app_lang.dart';
import '../../../app/theme.dart';
import '../../../l10n/s_lookup.dart' show sFor;
import '../../labels.dart';
import '../../labels_cam.dart' show cameraCloudUnsigned;
import '../../labels_src.dart';
import '../../shell/video_sources_gateway.dart';
import 'source_widgets.dart';

class SourcesListView extends StatefulWidget {
  const SourcesListView({super.key, required this.list, required this.onOpen, required this.onAdd, required this.onRefresh});

  final VideoSourceList list;
  final void Function(VideoSource source) onOpen;
  final VoidCallback onAdd;

  /// Asked every 10 seconds while the list is the page in front and the app is in the foreground: a source may start
  /// or stop sending at any time, and nothing tells the page.
  final Future<void> Function() onRefresh;

  @override
  State<SourcesListView> createState() => _SourcesListViewState();
}

class _SourcesListViewState extends State<SourcesListView> {
  Timer? _look;

  @override
  void initState() {
    super.initState();
    _look = Timer.periodic(const Duration(seconds: 10), (_) {
      final app = WidgetsBinding.instance.lifecycleState;
      if (!mounted || (app != null && app != AppLifecycleState.resumed)) return;
      // a page or dialog is open over the list (a source being added or edited)
      if (ModalRoute.of(context)?.isCurrent == false) return;
      unawaited(widget.onRefresh());
    });
  }

  @override
  void dispose() {
    _look?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final list = widget.list;
    final onOpen = widget.onOpen;
    final onAdd = widget.onAdd;
    final l = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final sources = list.sources;
    final canAdd = !list.full && list.boxHasSources;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!list.boxHasSources) ...[SourceLine(sFor(l).errcBoxOld, bad: true), const SizedBox(height: 12)],
        if (list.pending) ...[SourceLine(srcViaCloudSent(l), key: const ValueKey('src-pending')), const SizedBox(height: 12)],
        if (list.failure != null) ...[
          SourceLine(srcInUseOrFailed(l, list.failure!), bad: true, key: const ValueKey('src-cloud-refused')),
          const SizedBox(height: 12),
        ],
        if (list.wrongKey) ...[SourceLine(srcWrongKey(l), bad: true, key: const ValueKey('src-wrong-key')), const SizedBox(height: 12)],
        if (list.rtmpPortBlocked) ...[
          SourceLine(srcRtmpPortBlocked(l), bad: true, key: const ValueKey('src-rtmp-port-blocked')),
          const SizedBox(height: 12),
        ],
        if (list.rtmpAfterLive) ...[SourceLine(srcRtmpAfterLive(l), key: const ValueKey('src-rtmp-after-live')), const SizedBox(height: 12)],
        if (sources.isEmpty)
          Card(
            key: const ValueKey('src-empty'),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
              child: Column(
                children: [
                  const SourceIcon(VideoSourceKind.ipCamera),
                  const SizedBox(height: 16),
                  Text(srcEmptyTitle(l), style: text.titleMedium, textAlign: TextAlign.center),
                  const SizedBox(height: 8),
                  Text(srcEmptyBody(l), style: text.bodyMedium!.copyWith(color: SurauColors.muted), textAlign: TextAlign.center),
                  const SizedBox(height: 20),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      key: const ValueKey('src-add'),
                      onPressed: canAdd ? onAdd : null,
                      icon: const Icon(Icons.add_rounded),
                      label: Text(srcAdd(l)),
                    ),
                  ),
                ],
              ),
            ),
          )
        else ...[
          Card(
            key: const ValueKey('src-list'),
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: [
                for (var i = 0; i < sources.length; i++) ...[
                  if (i > 0) const Divider(height: 1),
                  _Row(source: sources[i], onTap: () => onOpen(sources[i])),
                ],
              ],
            ),
          ),
          const SizedBox(height: 14),
          OutlinedButton.icon(
            key: const ValueKey('src-add'),
            onPressed: canAdd ? onAdd : null,
            icon: const Icon(Icons.add_rounded),
            label: Text(srcAdd(l)),
            style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(52)),
          ),
          const SizedBox(height: 8),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: Text(
              list.full ? srcFull(l) : srcCount(l, sources.length, list.max),
              key: const ValueKey('src-count'),
              style: text.bodySmall!.copyWith(color: SurauColors.muted),
            ),
          ),
        ],
        const SizedBox(height: 14),
        SourceLine(srcNetworkNote(l)),
        const SizedBox(height: 16),
      ],
    );
  }
}

/// The cloud's last refused change in words.
String srcInUseOrFailed(AppLang l, String code) => switch (code) {
      'in_use' => srcInUse(l),
      'unsigned' => cameraCloudUnsigned(l),
      _ => srcLoadFailed(l),
    };

class _Row extends StatelessWidget {
  const _Row({required this.source, required this.onTap});

  final VideoSource source;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l = appLangOf(context);
    final text = Theme.of(context).textTheme;
    return InkWell(
      key: ValueKey('src-row-${source.id}'),
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 72),
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(16, 12, 12, 12),
          child: Row(
            children: [
              SourceIcon(source.kind),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(source.name, style: text.titleMedium, maxLines: 1, overflow: TextOverflow.ellipsis),
                    Text(
                      sourceKindLine(l, source),
                      style: text.bodyMedium!.copyWith(color: SurauColors.muted),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 2),
                    SourceStateLine(source),
                    if (source.secretNeeded)
                      Padding(
                        padding: const EdgeInsets.only(top: 2),
                        child: Text(
                          source.isPush ? srcKeyRemade(l) : srcSecretAgain(l),
                          key: ValueKey('src-secret-${source.id}'),
                          style: text.bodySmall!.copyWith(color: const Color(0xFF9A6B00)),
                        ),
                      ),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right_rounded, color: SurauColors.muted),
            ],
          ),
        ),
      ),
    );
  }
}
