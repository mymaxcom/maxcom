// Mockup 1C: one saved source opened. "Tawarkan sumber ini" at the top (it saves at once, and may change while the
// source is in a live), the form of its kind, and "Padam sumber ini" at the bottom behind a confirm. A source that a
// live holds refuses the delete with `source_in_use`; the row stays and the page says why.

import 'package:flutter/material.dart';

import '../../../app/theme.dart';
import '../../../screens/widgets/pieces.dart' show confirmDialog;
import '../../labels.dart';
import '../../labels_cam.dart' show cameraUseOff, cameraUseOn;
import '../../labels_src.dart';
import '../../shell/video_sources_gateway.dart';
import 'source_form_pull.dart';
import 'source_form_push.dart';
import 'sources_controller.dart';
import 'transport_card.dart';

class SourceDetail extends StatefulWidget {
  const SourceDetail({super.key, required this.controller, required this.source, required this.onClose, this.transport});

  final SourcesController controller;
  final VideoSource source;

  /// The page goes back to the list (after a delete or "Simpan").
  final VoidCallback onClose;

  /// The saved camera's network protocol (`liveCamera.transport`): null shows no card, which is every source but the
  /// saved camera.
  final TransportCard? transport;

  @override
  State<SourceDetail> createState() => _SourceDetailState();
}

class _SourceDetailState extends State<SourceDetail> {
  late bool _offer = widget.source.enabled;
  String? _deleteError;

  SourcesController get _c => widget.controller;

  Future<void> _toggle(bool on) async {
    final before = _offer;
    setState(() {
      _offer = on;
      _deleteError = null;
    });
    final ok = await _c.setEnabled(widget.source, on);
    if (!mounted) return;
    if (!ok) setState(() => _offer = before);
  }

  Future<void> _delete() async {
    final l = _c.lang;
    final yes = await confirmDialog(
      context,
      title: srcDeleteAskTitle(l),
      body: srcDeleteAskBody(l, widget.source.name),
      confirm: srcDelete(l).split(' ').first,
      destructive: true,
    );
    if (!yes || !mounted) return;
    final ok = await _c.delete(widget.source);
    if (!mounted) return;
    if (ok) {
      widget.onClose();
    } else {
      setState(() => _deleteError = _c.error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = appLangOf(context);
    _c.lang = l;
    final text = Theme.of(context).textTheme;
    final s = widget.source;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Card(
          child: SwitchListTile(
            key: const ValueKey('src-offer-switch'),
            value: _offer,
            onChanged: _c.busy ? null : _toggle,
            title: Text(srcOffer(l)),
            subtitle: Text(_offer ? cameraUseOn(l) : cameraUseOff(l)),
            contentPadding: const EdgeInsetsDirectional.fromSTEB(20, 8, 12, 8),
          ),
        ),
        const SizedBox(height: 12),
        if (s.isPush)
          SourceFormPush(controller: _c, kind: s.kind, existing: s, onDone: widget.onClose)
        else
          SourceFormPull(controller: _c, kind: s.kind, existing: s, onDone: widget.onClose, transport: widget.transport),
        OutlinedButton(
          key: const ValueKey('src-delete'),
          onPressed: _c.busy ? null : _delete,
          style: OutlinedButton.styleFrom(
            foregroundColor: SurauColors.danger,
            side: const BorderSide(color: SurauColors.danger),
            minimumSize: const Size.fromHeight(52),
          ),
          child: Text(srcDelete(l)),
        ),
        if (_deleteError != null) ...[
          const SizedBox(height: 12),
          Container(
            key: const ValueKey('src-delete-error'),
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            decoration: BoxDecoration(color: SurauColors.dangerSoft, borderRadius: BorderRadius.circular(SurauTheme.radiusControl)),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.error_outline_rounded, size: 20, color: SurauColors.danger),
                const SizedBox(width: 10),
                Expanded(child: Text(_deleteError!, style: text.bodyMedium!.copyWith(color: SurauColors.dangerInk))),
              ],
            ),
          ),
        ],
        const SizedBox(height: 16),
      ],
    );
  }
}
