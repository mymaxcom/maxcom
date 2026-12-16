// The phone's own camera as a picture of a live the Box pulls (2026.12.1 build 8, mockup b8-phone-small, Option A): a tile
// under the control card of the phone that started the live. Before the phone is one of the two pictures it shows the
// camera (preview), "Tidak disiarkan", "Jadikan gambar kecil" and the switch "Tutup kamera telefon" (off: the camera
// is open for the preview; on: it is let go to save the battery). While the phone is a picture the tile shows the red
// badge ("Gambar kecil, disiarkan", or "Gambar utama, disiarkan" after "Tukar tempat"); the picture itself goes out
// through the publisher's picture track, which the controller opens and closes by the Box's status. The camera
// preview runs only while this tile is on the screen and the switch is off.

import 'dart:async';

import 'package:flutter/material.dart';

import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../labels.dart' show appLangOf;
import '../labels_src.dart' show picRefusal;
import 'live_controller.dart' show PictureChange;
import 'publisher.dart';

class PhoneCameraTile extends StatefulWidget {
  const PhoneCameraTile({
    super.key,
    required this.publisher,
    required this.camera,
    required this.smallOnAir,
    required this.mainOnAir,
    required this.onChange,
  });

  /// The publisher that draws the preview and the camera control of it (the same object).
  final LivePublisher publisher;
  final LivePhoneCamera camera;

  /// The phone is the small picture, or the main one, of the live now (the Box's status).
  final bool smallOnAir;
  final bool mainOnAir;

  /// One request to the Box: "Jadikan gambar kecil" sends `{small: 'phone'}`, "Keluarkan dari siaran" `{small: null}`.
  final Future<PictureChange> Function(Map<String, Object?> body) onChange;

  @override
  State<PhoneCameraTile> createState() => _PhoneCameraTileState();
}

class _PhoneCameraTileState extends State<PhoneCameraTile> {
  /// The switch "Tutup kamera telefon". It starts OFF: the tile shows the camera.
  bool _closed = false;
  bool _cameraAsked = false;
  bool _busy = false;
  String? _error;

  bool get _onAir => widget.smallOnAir || widget.mainOnAir;

  @override
  void initState() {
    super.initState();
    _sync();
  }

  @override
  void didUpdateWidget(PhoneCameraTile old) {
    super.didUpdateWidget(old);
    _sync();
  }

  @override
  void dispose() {
    // the tile leaves the screen: the preview camera goes (a picture on air keeps its own hold)
    if (_cameraAsked) unawaited(widget.camera.setPhoneCamera(false));
    super.dispose();
  }

  /// The camera is open for the preview only while the tile shows it: the switch is off and the phone is not on air
  /// (on air the picture track holds the camera by itself).
  void _sync() {
    final want = !_closed && !_onAir;
    if (want == _cameraAsked) return;
    _cameraAsked = want;
    unawaited(widget.camera.setPhoneCamera(want));
  }

  Future<void> _send(Map<String, Object?> body) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
      if (body['small'] != null) _closed = false; // the camera is opened for the picture
    });
    _sync();
    final r = await widget.onChange(body);
    if (!mounted) return;
    setState(() {
      _busy = false;
      if (!r.ok) _error = picRefusal(appLangOf(context), r.code, r.message);
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final onAir = _onAir;
    final badge = widget.smallOnAir ? s.phoneTileSmallOn : (widget.mainOnAir ? s.phoneTileMainOn : s.phoneTileOffAir);
    return Card(
      key: const ValueKey('phone-tile'),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _Thumb(
                  key: const ValueKey('phone-tile-thumb'),
                  onAir: onAir,
                  closed: _closed && !onAir,
                  preview: widget.publisher.preview(context),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(s.phoneTileName, style: text.titleSmall),
                      const SizedBox(height: 6),
                      _Badge(key: const ValueKey('phone-tile-badge'), text: badge, onAir: onAir),
                    ],
                  ),
                ),
              ],
            ),
            if (onAir) ...[
              const SizedBox(height: 10),
              Row(
                key: const ValueKey('phone-tile-keep'),
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(Icons.light_mode_rounded, size: 18, color: SurauColors.muted),
                  const SizedBox(width: 8),
                  Expanded(child: Text(s.phoneTileKeepScreen, style: text.bodySmall!.copyWith(color: SurauColors.muted))),
                ],
              ),
            ],
            const SizedBox(height: 12),
            if (widget.smallOnAir)
              OutlinedButton(
                key: const ValueKey('phone-tile-takeoff'),
                onPressed: _busy ? null : () => unawaited(_send(const {'small': null})),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                  foregroundColor: SurauColors.danger,
                  side: const BorderSide(color: SurauColors.danger),
                ),
                child: Text(s.phoneTileTakeOff),
              )
            else if (!widget.mainOnAir)
              FilledButton(
                key: const ValueKey('phone-tile-make'),
                onPressed: _busy ? null : () => unawaited(_send(const {'small': 'phone'})),
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                child: Text(s.phoneTileMake),
              ),
            if (_error != null) ...[
              const SizedBox(height: 8),
              Text(_error!, key: const ValueKey('phone-tile-error'), style: text.bodySmall!.copyWith(color: SurauColors.danger)),
            ],
            const SizedBox(height: 4),
            MergeSemantics(
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(s.phoneTileSwitch, style: text.titleSmall),
                        Text(
                          onAir ? s.phoneTileSwitchLocked : s.phoneTileSwitchSave,
                          style: text.bodySmall!.copyWith(color: SurauColors.muted),
                        ),
                      ],
                    ),
                  ),
                  Switch(
                    key: const ValueKey('phone-tile-switch'),
                    value: _closed && !onAir,
                    onChanged: onAir
                        ? null
                        : (v) {
                            setState(() => _closed = v);
                            _sync();
                          },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Thumb extends StatelessWidget {
  const _Thumb({super.key, required this.onAir, required this.closed, required this.preview});

  final bool onAir;
  final bool closed;
  final Widget preview;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 72,
      height: 96,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: SurauColors.glass,
        borderRadius: BorderRadius.circular(SurauTheme.radiusChip),
        border: onAir ? Border.all(color: SurauColors.danger, width: 2) : null,
      ),
      child: closed
          ? Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.videocam_off_rounded, color: Colors.white70),
                const SizedBox(height: 4),
                Text(
                  S.of(context).phoneTileCameraOff,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.labelSmall!.copyWith(color: Colors.white70),
                ),
              ],
            )
          : preview,
    );
  }
}

class _Badge extends StatelessWidget {
  const _Badge({super.key, required this.text, required this.onAir});

  final String text;
  final bool onAir;

  @override
  Widget build(BuildContext context) {
    final ink = onAir ? Colors.white : SurauColors.muted;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: onAir ? SurauColors.danger : SurauColors.paperDeep,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(text, style: Theme.of(context).textTheme.labelMedium!.copyWith(color: ink, fontWeight: FontWeight.w700)),
    );
  }
}
