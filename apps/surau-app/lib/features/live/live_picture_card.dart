// The Live screen with two pictures (Task 15b, mockups 3C, 3D, 4A to 4E, 5A): the small picture row and its list before
// the start, the one card that arranges the pictures during the live, and the sheet that chooses the small picture.
// Everything here is drawn only for a Box that reports `videoPip`; a Box without it shows the grey row and its note
// before the live and nothing during it. The widgets draw what the caller gives them and send each tap at once.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/app_lang.dart' show AppLang;
import '../../app/providers.dart' show healthProvider;
import '../../app/theme.dart';
import '../../box/wire.dart' show LivePictureDto, LivePictureRefDto;
import '../../l10n/generated/s.dart';
import '../labels.dart' show appLangOf;
import '../labels_src.dart';
import '../shell/video_sources_gateway.dart'
    as vsg
    show VideoSource, VideoSourceState;
import 'live_controller.dart' show PictureChange;
import 'live_source.dart';
import 'live_source_widgets.dart';

/// The corners, in the order the tiles are drawn.
const List<String> pictureCorners = ['tl', 'tr', 'bl', 'br'];

/// How long "Tukar tempat" stays busy at most when the status does not show the new layout.
const Duration swapBusyMax = Duration(seconds: 4);

/// The Box reports `videoPip` in its health: it can put two pictures in one live. Without it nothing about a small
/// picture is offered (an older Box, a Box whose encode test failed, or health not read yet).
final videoPipSupportedProvider = Provider<bool>((ref) {
  final h = ref.watch(healthProvider).value?.value;
  return h != null && h.supports('videoSources') && h.supports('videoPip');
});

/// The Box also reports `videoPipSide`: it can put the two pictures side by side. Without it only the four corners are
/// offered and `layout` is never sent.
final videoPipSideSupportedProvider = Provider<bool>((ref) {
  if (!ref.watch(videoPipSupportedProvider)) return false;
  return ref.watch(healthProvider).value?.value.supports('videoPipSide') ?? false;
});

/// The Box's one reason why two pictures are not reached (`capability.refused` for level `pip`); null when it says none.
final pipRefusedReasonProvider = Provider<String?>((ref) {
  final c = ref.watch(healthProvider).value?.value.capability;
  if (c == null) return null;
  for (final r in c.refused) {
    if (r.level == 'pip') return r.reason;
  }
  return null;
});

String _cornerName(AppLang l, String c) => switch (c) {
  'tl' => picCornerTl(l),
  'tr' => picCornerTr(l),
  'bl' => picCornerBl(l),
  _ => picCornerBr(l),
};

/// The TV's side of a side by side layout: `l` or `r`, from the corner.
String _sideOf(String corner) => corner.endsWith('l') ? 'l' : 'r';

String _sideName(AppLang l, String side) =>
    side == 'l' ? picSideLeft(l) : picSideRight(l);

/// A small drawing of the TV screen, 16:9: where the small picture sits. Side by side, the large picture takes three
/// quarters and the small one the top of the other quarter. Left and right are the TV's, so they never mirror.
class _TvDrawing extends StatelessWidget {
  const _TvDrawing({required this.side, required this.id});

  /// `l` or `r`: the side of the small picture.
  final String side;
  final String id;

  @override
  Widget build(BuildContext context) {
    final left = side == 'l';
    return LayoutBuilder(
      builder: (context, box) {
        final small = box.maxWidth / 4;
        return Stack(
          children: [
            Positioned(
              key: ValueKey('tile-large-$id'),
              left: left ? small + 1 : 0, // dir-ok: the TV's own sides
              right: left ? 0 : small + 1, // dir-ok: the TV's own sides
              top: 0,
              bottom: 0,
              child: const ColoredBox(color: SurauColors.outline),
            ),
            Positioned(
              key: ValueKey('tile-small-$id'),
              left: left ? 0 : null, // dir-ok: the TV's own sides
              right: left ? null : 0, // dir-ok: the TV's own sides
              top: 0,
              width: small,
              height: box.maxHeight / 4,
              child: const ColoredBox(color: SurauColors.teal),
            ),
          ],
        );
      },
    );
  }
}

Alignment _cornerAlignment(String c) => switch (c) {
  'tl' => Alignment.topLeft, // dir-ok: a corner of the video picture, which does not mirror in Arabic
  'tr' => Alignment.topRight, // dir-ok: a corner of the video picture, which does not mirror in Arabic
  'bl' => Alignment.bottomLeft, // dir-ok: a corner of the video picture, which does not mirror in Arabic
  _ => Alignment.bottomRight, // dir-ok: a corner of the video picture, which does not mirror in Arabic
};

String _refName(AppLang lang, LivePictureRefDto r, {required bool ipad}) =>
    r.ref == phoneRef ? picPhoneOrIpad(lang, ipad: ipad) : r.name;

// ---- before the start ----

/// Mockup 3C: "Tiada", the phone and every offered saved source. The one chosen as the main picture is grey and says so;
/// "Kedudukan gambar kecil" appears once a small picture is picked.
class SmallPicturePicker extends StatelessWidget {
  const SmallPicturePicker({
    super.key,
    required this.source,
    required this.ipad,
    required this.readOnly,
    required this.onPick,
    required this.onCorner,
    this.phoneAllowed = true,
    this.sideOffered = false,
  });

  /// The Box reports `videoPipSide`.
  final bool sideOffered;

  final LiveSourceState source;
  final bool ipad;
  final bool readOnly;

  /// False on an app whose publisher cannot send a second picture (Android): the phone row is not offered, the Box would
  /// refuse the whole start.
  final bool phoneAllowed;
  final void Function(String? ref) onPick;
  final void Function(String corner, String? layout) onCorner;

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final small = source.smallRef;
    final main = source.mainRef;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MainPickRow(
          key: const ValueKey('small-pick-none'),
          selected: small == null,
          icon: Icons.remove_circle_outline_rounded,
          title: picNone(lang),
          sub: picNoneSub(lang),
          disabled: readOnly,
          onTap: () => onPick(null),
        ),
        if (phoneAllowed)
          MainPickRow(
            key: const ValueKey('small-pick-phone'),
            selected: small == phoneRef,
            icon: Icons.smartphone_rounded,
            title: picPhoneOrIpad(lang, ipad: ipad),
            sub: main == phoneRef ? null : (ipad ? null : picPhoneSub(lang)),
            note: main == phoneRef ? picAlreadyMain(lang) : null,
            disabled: readOnly || main == phoneRef,
            onTap: () => onPick(phoneRef),
          ),
        for (final s in source.offeredSources)
          MainPickRow(
            key: ValueKey('small-pick-${s.id}'),
            selected: small == s.id,
            icon: sourceKindIcon(s.kind),
            title: s.name,
            state: main == s.id ? null : sourceStateLine(lang, s),
            note: main == s.id ? picAlreadyMain(lang) : null,
            disabled: readOnly || main == s.id,
            onTap: () => onPick(s.id),
          ),
        if (small != null) ...[
          const Divider(height: 1),
          Padding(
            key: const ValueKey('small-corners'),
            padding: const EdgeInsetsDirectional.fromSTEB(16, 12, 16, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Semantics(
                  header: true,
                  child: Text(
                    picCorner(lang),
                    style: Theme.of(context).textTheme.titleSmall,
                  ),
                ),
                const SizedBox(height: 8),
                CornerTiles(
                  keyPrefix: 'corner',
                  value: source.corner,
                  layout: source.layout,
                  sideOffered: sideOffered,
                  disabled: readOnly,
                  onPick: onCorner,
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

/// Mockup 5A: a Box that cannot do two pictures. One grey row with the plain reason, and the note card. No dead buttons.
class SmallPictureUnavailable extends StatelessWidget {
  const SmallPictureUnavailable({super.key, required this.reason});

  /// The Box's reason code (`android_no_encoder`, `android`, or another): the Android box has its own words.
  final String? reason;

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final android = reason == 'android' || reason == 'android_no_encoder';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Card(
          key: const ValueKey('small-unavailable-row'),
          color: SurauColors.paperDeep,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 64),
            child: Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(16, 10, 16, 10),
              child: Row(
                children: [
                  const Icon(
                    Icons.picture_in_picture_alt_rounded,
                    color: SurauColors.outline,
                    size: 26,
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          picSmall(lang),
                          style: text.titleSmall!.copyWith(
                            color: SurauColors.muted,
                          ),
                        ),
                        Text(
                          picUnavailable(lang),
                          style: text.bodySmall!.copyWith(
                            color: SurauColors.muted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        Container(
          key: const ValueKey('small-unavailable-note'),
          margin: const EdgeInsets.only(top: 8),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: SurauColors.tealSoft.withValues(alpha: 0.6),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(Icons.info_outline_rounded, color: SurauColors.teal),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(picOneOnlyTitle(lang), style: text.titleSmall),
                    const SizedBox(height: 4),
                    Text(
                      android ? picOneOnlyBody(lang) : picOneOnlyBodyPc(lang),
                      style: text.bodyMedium,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// The position tiles: the four corners, each a small rectangle in its corner of a picture with its name, and on a Box
/// with side by side two more, two tiles to a row. The chosen one is marked.
class CornerTiles extends StatelessWidget {
  const CornerTiles({
    super.key,
    required this.keyPrefix,
    required this.value,
    required this.onPick,
    this.layout = 'corner',
    this.sideOffered = false,
    this.disabled = false,
  });

  final String keyPrefix;
  final String value;
  final String layout;
  final bool sideOffered;
  final bool disabled;

  /// [layout] is null when side by side is not offered, so the Box is never sent the field.
  final void Function(String corner, String? layout) onPick;

  Widget _grid(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final side = layout == 'side';

    Widget tile({
      required String id,
      required String name,
      required bool on,
      required Widget drawing,
      required VoidCallback pick,
    }) => Expanded(
      child: Padding(
        padding: const EdgeInsets.all(4),
        child: Semantics(
          key: ValueKey('$keyPrefix-$id'),
          container: true,
          button: true,
          selected: on,
          enabled: !disabled,
          label: name,
          child: InkWell(
            borderRadius: BorderRadius.circular(10),
            onTap: disabled ? null : pick,
            child: ExcludeSemantics(
              child: Opacity(
                opacity: disabled ? 0.55 : 1,
                child: Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: on ? SurauColors.tealSoft : SurauColors.paper,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: on ? SurauColors.teal : SurauColors.line,
                      width: on ? 2 : 1,
                    ),
                  ),
                  child: Column(
                    children: [
                      SizedBox(width: 96, height: 54, child: drawing),
                      const SizedBox(height: 6),
                      Text(
                        name,
                        textAlign: TextAlign.center,
                        style: text.labelMedium!.copyWith(
                          color: on ? SurauColors.teal : SurauColors.muted,
                          fontWeight: on ? FontWeight.w700 : null,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );

    Widget corner(String c) {
      final on = !side && value == c;
      return tile(
        id: c,
        name: _cornerName(lang, c),
        on: on,
        drawing: ColoredBox(
          color: SurauColors.line,
          child: Align(
            alignment: _cornerAlignment(c),
            child: Padding(
              padding: const EdgeInsets.all(3),
              child: SizedBox(
                width: 26,
                height: 15,
                child: ColoredBox(
                  color: on ? SurauColors.teal : SurauColors.outline,
                ),
              ),
            ),
          ),
        ),
        pick: () => onPick(c, 'corner'),
      );
    }

    // the top or bottom half stays as chosen: an older TV shows that corner
    Widget beside(String s) => tile(
      id: 'side-$s',
      name: _sideName(lang, s),
      on: side && _sideOf(value) == s,
      drawing: _TvDrawing(side: s, id: 'side-$s'),
      pick: () => onPick('${value.startsWith('t') ? 't' : 'b'}$s', 'side'),
    );

    Widget pair(Widget a, Widget b) => IntrinsicHeight(
      child: Row(
        // each tile's place is the TV's: left stays left in Arabic
        textDirection: TextDirection.ltr, // dir-ok: the TV's own sides
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [a, b],
      ),
    );

    return Column(
      children: [
        pair(corner('tl'), corner('tr')),
        pair(corner('bl'), corner('br')),
        pair(beside('r'), beside('l')),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    if (sideOffered) return _grid(context);
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    return Row(
      children: [
        for (final c in pictureCorners)
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 3),
              child: Semantics(
                selected: value == c,
                button: true,
                label: _cornerName(lang, c),
                child: InkWell(
                  key: ValueKey('$keyPrefix-$c'),
                  borderRadius: BorderRadius.circular(8),
                  onTap: disabled ? null : () => onPick(c, null),
                  child: Opacity(
                    opacity: disabled ? 0.55 : 1,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          height: 40,
                          alignment: _cornerAlignment(c),
                          padding: const EdgeInsets.all(4),
                          decoration: BoxDecoration(
                            color: value == c
                                ? SurauColors.tealSoft
                                : SurauColors.paper,
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(
                              color: value == c
                                  ? SurauColors.teal
                                  : SurauColors.line,
                              width: value == c ? 2 : 1,
                            ),
                          ),
                          child: Container(
                            width: 18,
                            height: 11,
                            decoration: BoxDecoration(
                              color: value == c
                                  ? SurauColors.teal
                                  : SurauColors.outline,
                              borderRadius: BorderRadius.circular(2),
                            ),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _cornerName(lang, c),
                          textAlign: TextAlign.center,
                          style: text.labelSmall!.copyWith(
                            color: value == c
                                ? SurauColors.teal
                                : SurauColors.muted,
                            fontWeight: value == c ? FontWeight.w700 : null,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

// ---- during the live ----

/// Two rectangles in the chosen corner: the layout the Box sends, drawn here, so the phone shows no player of its own
/// (the Box keeps its load low). Without a small picture on air it is the main rectangle alone.
class PictureLayoutDrawing extends StatelessWidget {
  const PictureLayoutDrawing({
    super.key,
    required this.corner,
    required this.showSmall,
    this.layout = 'corner',
  });

  final String corner;
  final String layout;
  final bool showSmall;

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    // one picture fills the TV alone, whatever the layout chosen
    final side = showSmall && layout == 'side' ? _sideOf(corner) : null;
    return Semantics(
      label: !showSmall
          ? null
          : side != null
          ? _sideName(lang, side)
          : _cornerName(lang, corner),
      child: Container(
    key: const ValueKey('pic-layout'),
    width: 72,
    height: 42,
    padding: const EdgeInsets.all(3),
    decoration: BoxDecoration(
      color: SurauColors.glass,
      borderRadius: BorderRadius.circular(6),
    ),
    child: side != null
        ? KeyedSubtree(
            key: ValueKey('pic-layout-side-$side'),
            child: _TvDrawing(side: side, id: 'now'),
          )
        : Align(
      alignment: _cornerAlignment(corner),
      child: showSmall
          ? Container(
              key: ValueKey('pic-layout-small-$corner'),
              width: 20,
              height: 12,
              decoration: BoxDecoration(
                color: SurauColors.gold,
                borderRadius: BorderRadius.circular(2),
              ),
            )
          : null,
    ),
      ),
    );
  }
}

/// Mockup 4A: one card that arranges the pictures. The main row, "Tukar tempat", the small row, "Tunjukkan gambar kecil" and
/// the corners. Every tap asks the Box at once; "Tukar tempat" is busy until the status shows the new layout (4 s at most).
/// [onChooseMain] and [onChooseSmall] null: this device may not steer the live (no "Pilih", the controls are grey).
class LivePictureCard extends StatefulWidget {
  const LivePictureCard({
    super.key,
    required this.pic,
    required this.ipad,
    required this.mayChange,
    required this.showAddWarning,
    required this.onChooseMain,
    required this.onChooseSmall,
    required this.onChange,
    this.lostInMessage = false,
    this.sideOffered = false,
  });

  /// The Box reports `videoPipSide`.
  final bool sideOffered;

  final LivePictureDto pic;

  /// The one message of the screen already says the small picture is lost (the Box's status model carries
  /// `small_lost`): the card keeps the row's state but not a second banner.
  final bool lostInMessage;
  final bool ipad;
  final bool mayChange;

  /// The live began with one picture and no small one is on air: adding one makes the picture and sound pause for a moment.
  final bool showAddWarning;
  final VoidCallback? onChooseMain;
  final VoidCallback? onChooseSmall;

  /// One request to `POST /api/live/picture`: `{swap: true}`, `{show: bool}` or `{corner: ..}` (with `layout` on a Box with side by side).
  final Future<PictureChange> Function(Map<String, Object?> body) onChange;

  @override
  State<LivePictureCard> createState() => _LivePictureCardState();
}

class _LivePictureCardState extends State<LivePictureCard> {
  String? _swapFrom;
  Timer? _swapTimer;
  String? _error;

  bool get _swapBusy => _swapFrom != null;

  @override
  void didUpdateWidget(covariant LivePictureCard old) {
    super.didUpdateWidget(old);
    // the status shows the new layout: the main picture is not the one it was when the button was tapped
    if (_swapFrom != null && widget.pic.main.ref != _swapFrom) _freeSwap();
  }

  @override
  void dispose() {
    _swapTimer?.cancel();
    super.dispose();
  }

  void _freeSwap() {
    _swapTimer?.cancel();
    _swapTimer = null;
    _swapFrom = null;
  }

  Future<void> _swap() async {
    if (_swapBusy) return;
    setState(() {
      _swapFrom = widget.pic.main.ref;
      _error = null;
    });
    _swapTimer = Timer(swapBusyMax, () {
      if (mounted) setState(_freeSwap);
    });
    final r = await widget.onChange(const {'swap': true});
    if (!mounted) return;
    if (!r.ok) {
      setState(() {
        _freeSwap();
        _error = picRefusal(appLangOf(context), r.code, r.message);
      });
    }
  }

  Future<void> _send(Map<String, Object?> body) async {
    setState(() => _error = null);
    final r = await widget.onChange(body);
    if (!mounted || r.ok) return;
    setState(() => _error = picRefusal(appLangOf(context), r.code, r.message));
  }

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final pic = widget.pic;
    final small = pic.small;
    final lost = small != null && small.lost;
    final hidden = small != null && (!pic.show || small.state == 'hidden');
    final (smallTone, smallWord) = lost
        ? (RowTone.off, picLost(lang))
        : hidden
        ? (RowTone.idle, picHidden(lang))
        : (RowTone.ok, picReceived(lang));
    final mainTone = pic.main.lost ? RowTone.off : RowTone.ok;
    final may = widget.mayChange;

    Widget row({
      required Key nameKey,
      required Key chooseKey,
      required String label,
      required String name,
      required Widget lead,
      required (RowTone, String)? state,
      required VoidCallback? onChoose,
      Key? stateKey,
    }) => Padding(
      padding: const EdgeInsetsDirectional.fromSTEB(16, 10, 8, 10),
      child: Row(
        children: [
          lead,
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: text.bodySmall!.copyWith(color: SurauColors.muted),
                ),
                Text(name, key: nameKey, style: text.titleSmall),
                if (state != null)
                  Row(
                    children: [
                      ToneDot(state.$1),
                      const SizedBox(width: 6),
                      Flexible(
                        child: Text(
                          state.$2,
                          key: stateKey,
                          style: text.bodySmall!.copyWith(
                            color: toneInkOf(state.$1),
                          ),
                        ),
                      ),
                    ],
                  ),
              ],
            ),
          ),
          if (onChoose != null)
            TextButton(
              key: chooseKey,
              style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
              onPressed: onChoose,
              child: Text(picChoose(lang)),
            ),
        ],
      ),
    );

    return Card(
      key: const ValueKey('live-picture-card'),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (lost && !widget.lostInMessage)
            Container(
              key: const ValueKey('pic-small-lost-banner'),
              color: SurauColors.goldSoft,
              padding: const EdgeInsets.all(14),
              child: Semantics(
                liveRegion: true,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(
                      Icons.videocam_off_outlined,
                      color: SurauColors.ink,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            picSmallLostTitle(lang),
                            style: text.titleSmall!.copyWith(
                              color: SurauColors.ink,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            picSmallLostBody(
                              lang,
                              _refName(lang, small, ipad: widget.ipad),
                            ),
                            style: text.bodyMedium!.copyWith(
                              color: SurauColors.ink,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          row(
            nameKey: const ValueKey('live-main-name'),
            chooseKey: const ValueKey('live-main-choose'),
            label: picMain(lang),
            name: _refName(lang, pic.main, ipad: widget.ipad),
            lead: PictureLayoutDrawing(
              corner: pic.corner,
              layout: pic.layout,
              showSmall: small != null && !hidden && !lost,
            ),
            state: (
              mainTone,
              pic.main.lost ? picLost(lang) : picReceived(lang),
            ),
            stateKey: const ValueKey('live-main-state'),
            onChoose: widget.onChooseMain,
          ),
          if (small != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
              child: OutlinedButton.icon(
                key: const ValueKey('live-swap'),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                ),
                onPressed: may && !_swapBusy ? _swap : null,
                icon: _swapBusy
                    ? const SizedBox(
                        key: ValueKey('live-swap-busy'),
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2.5),
                      )
                    : const Icon(Icons.swap_vert_rounded),
                label: Text(picSwap(lang)),
              ),
            ),
          const Divider(height: 1),
          row(
            nameKey: const ValueKey('live-small-name'),
            chooseKey: const ValueKey('live-small-choose'),
            label: picSmall(lang),
            name: small == null
                ? picNone(lang)
                : _refName(lang, small, ipad: widget.ipad),
            lead: const Icon(
              Icons.picture_in_picture_alt_rounded,
              color: SurauColors.teal,
              size: 26,
            ),
            state: small == null ? null : (smallTone, smallWord),
            onChoose: widget.onChooseSmall,
          ),
          if (small == null && widget.showAddWarning)
            Padding(
              key: const ValueKey('pic-add-warning'),
              padding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 12),
              child: Text(
                picSmallAddWarning(lang),
                style: text.bodySmall!.copyWith(color: SurauColors.muted),
              ),
            ),
          if (small != null) ...[
            const Divider(height: 1),
            InkWell(
              key: const ValueKey('live-small-show'),
              onTap: may ? () => unawaited(_send({'show': !pic.show})) : null,
              child: Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(16, 4, 12, 4),
              child: Row(
                children: [
                  Expanded(
                    child: Text(picShowSmall(lang), style: text.titleSmall),
                  ),
                  Switch(
                    value: pic.show,
                    onChanged: may
                        ? (v) => unawaited(_send({'show': v}))
                        : null,
                  ),
                ],
              ),
            ),
            ),
            const Divider(height: 1),
            Padding(
              key: const ValueKey('live-corners'),
              padding: const EdgeInsetsDirectional.fromSTEB(16, 12, 16, 14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Semantics(
                    header: true,
                    child: Text(picCorner(lang), style: text.titleSmall),
                  ),
                  const SizedBox(height: 8),
                  CornerTiles(
                    keyPrefix: 'live-corner',
                    value: pic.corner,
                    layout: pic.layout,
                    sideOffered: widget.sideOffered,
                    disabled: !may,
                    onPick: (c, layout) =>
                        unawaited(_send({'corner': c, 'layout': ?layout})),
                  ),
                ],
              ),
            ),
          ],
          if (_error != null)
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 12),
              child: Semantics(
                liveRegion: true,
                child: Text(
                  _error!,
                  key: const ValueKey('pic-error'),
                  style: text.bodyMedium!.copyWith(
                    color: SurauColors.dangerInk,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// The sheet that chooses the small picture during a live: "Tiada" (the small picture goes), the phone and every offered
/// saved source. The main picture is grey. "Tukar gambar" asks [onChange] and closes the sheet when the Box took it.
class SmallPictureSheet extends StatefulWidget {
  const SmallPictureSheet({
    super.key,
    required this.sources,
    required this.currentSmall,
    required this.mainRef,
    required this.phoneAllowed,
    required this.ipad,
    required this.onChange,
  });

  final List<vsg.VideoSource> sources;
  final String? currentSmall;
  final String mainRef;
  final bool phoneAllowed;
  final bool ipad;
  final Future<PictureChange> Function(String? ref) onChange;

  @override
  State<SmallPictureSheet> createState() => _SmallPictureSheetState();
}

class _SmallPictureSheetState extends State<SmallPictureSheet> {
  late String? _pick = widget.currentSmall;
  bool _busy = false;
  String? _error;

  Future<void> _apply() async {
    if (_busy || _pick == widget.currentSmall) return;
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
      _pick = widget.currentSmall;
      _error = picRefusal(appLangOf(context), r.code, r.message);
    });
  }

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final s = S.of(context);
    Widget pickRow(
      String key, {
      required String? ref,
      required IconData icon,
      required String title,
      String? sub,
      String? note,
      (RowTone, String)? state,
      bool disabled = false,
    }) => MainPickRow(
      key: ValueKey('small-sheet-pick-$key'),
      selected: _pick == ref,
      icon: icon,
      title: title,
      sub: sub,
      note: note,
      state: state,
      disabled: disabled || _busy,
      onTap: () => setState(() {
        _pick = ref;
        _error = null;
      }),
    );
    return SafeArea(
      child: SingleChildScrollView(
        child: Column(
          key: const ValueKey('small-sheet'),
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(20, 4, 20, 8),
              child: Semantics(
                header: true,
                child: Text(picChooseSmallTitle(lang), style: text.titleLarge),
              ),
            ),
            pickRow(
              'none',
              ref: null,
              icon: Icons.remove_circle_outline_rounded,
              title: picNone(lang),
              sub: picNoneSub(lang),
            ),
            for (final x in widget.sources)
              pickRow(
                x.id,
                ref: x.id,
                icon: sourceKindIcon(x.kind),
                title: x.name,
                state: widget.mainRef == x.id
                    ? null
                    : widget.currentSmall == x.id
                    ? (RowTone.ok, picInUse(lang))
                    : sourceStateLine(lang, x),
                note: widget.mainRef == x.id ? picAlreadyMain(lang) : null,
                disabled:
                    widget.mainRef == x.id ||
                    (widget.currentSmall != x.id &&
                        (x.state == vsg.VideoSourceState.unreachable ||
                            x.state == vsg.VideoSourceState.waiting)),
              ),
            if (widget.phoneAllowed)
              pickRow(
                phoneRef,
                ref: phoneRef,
                icon: Icons.smartphone_rounded,
                title: picPhoneOrIpad(lang, ipad: widget.ipad),
                sub:
                    widget.mainRef == phoneRef ||
                        widget.currentSmall == phoneRef
                    ? null
                    : picPhoneSub(lang),
                note: widget.mainRef == phoneRef
                    ? picAlreadyMain(lang)
                    : (widget.currentSmall == phoneRef ? picInUse(lang) : null),
                disabled: widget.mainRef == phoneRef,
              ),
            if (_error != null)
              Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(20, 8, 20, 0),
                child: Semantics(
                  liveRegion: true,
                  child: Text(
                    _error!,
                    key: const ValueKey('small-sheet-error'),
                    style: text.bodyMedium!.copyWith(
                      color: SurauColors.dangerInk,
                    ),
                  ),
                ),
              ),
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(20, 12, 20, 12),
              child: Row(
                children: [
                  TextButton(
                    key: const ValueKey('small-sheet-close'),
                    onPressed: _busy
                        ? null
                        : () => Navigator.of(context).pop(false),
                    child: Text(s.actionClose),
                  ),
                  const Spacer(),
                  FilledButton(
                    key: const ValueKey('small-sheet-apply'),
                    onPressed: _busy || _pick == widget.currentSmall
                        ? null
                        : _apply,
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
}

/// The folded line of "Gambar kecil": "Tiada", the phone, or "Kamera Mimbar, sedia".
Widget smallSummary(AppLang lang, LiveSourceState s, {required bool ipad}) {
  final ref = s.smallRef;
  if (ref == null) return Text(picNone(lang));
  if (ref == phoneRef)
    return DotSummary(RowTone.ok, picPhoneOrIpad(lang, ipad: ipad));
  for (final x in s.sources) {
    if (x.id != ref) continue;
    final st = sourceStateLine(lang, x);
    final word = st.$2.isEmpty
        ? st.$2
        : '${st.$2[0].toLowerCase()}${st.$2.substring(1)}';
    return DotSummary(
      st.$1,
      '${x.name}${lang == AppLang.ar ? '،' : ','} $word',
    );
  }
  return Text(picNone(lang));
}
