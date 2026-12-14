// A picture drawn the way the box will show it, before the box has
// rendered anything: rotated, cropped to the chosen box, its plain
// background removed or put on a light plate, in the slot's shape (a
// circle for a person, 16:9 for a poster, the logo's own shape). Used by
// the thumbnails in lists and forms and by the adjust screen's previews.
// The crop is a plain clip (no pixel work); only `remove` and `card` run
// the box's background removal on the device, once per asset.

import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../app/decode_size.dart';
import '../app/providers.dart';
import '../app/theme.dart';
import '../box/box_client.dart' show BoxError, SessionExpired;
import '../l10n/generated/s.dart';
import '../sync/sync_providers.dart' show lostAssetIdsProvider, queuedAssetIdsProvider;
import 'image_bg.dart';
import 'image_ref.dart';

/// The bytes of `/assets/<id>` through the gateway (so a 401 ends the
/// session like any other request), kept for the run. Null when there is
/// no session or the box says the id is unknown. A fetch that failed
/// because the box could not be reached is an error, not a null, so the
/// failure is not remembered as "no picture": the thumbnail offers a retry
/// (`ref.invalidate`) and does not retry by itself.
final assetBytesProvider = FutureProvider.family<Uint8List?, String>(retry: (_, _) => null, (ref, id) async {
  final gateway = ref.watch(gatewayProvider);
  if (gateway == null) return null;
  try {
    return await gateway.getBytes('/assets/$id');
  } on SessionExpired {
    return null;
  } on BoxError catch (e) {
    if (e.status == 404) return null;
    rethrow;
  }
});

/// Runs [removeBackgroundAsync]; tests override it to run on their thread.
final processImageProvider = Provider<Future<Uint8List?> Function(Uint8List bytes)>((ref) => removeBackgroundAsync);

/// The asset with its plain background made transparent (a preview-sized
/// PNG), once per asset; null while unknown, when the box is away or when
/// the background is not plain (the picture is then shown as it is).
final bgRemovedProvider = FutureProvider.family<Uint8List?, String>(retry: (_, _) => null, (ref, id) async {
  final bytes = await ref.watch(assetBytesProvider(id).future);
  if (bytes == null) return null;
  return ref.read(processImageProvider)(bytes);
});

/// The plate behind a `card` picture.
const Color plateColour = Color(0xFFF8F6F0);

/// Draws [bytes] as [ref] says, in [slot]'s shape. Give [width] or
/// [height] (the other follows the slot's aspect; a free logo follows the
/// crop's own shape, no wider than [maxWidth]).
class AdjustedPicture extends ConsumerWidget {
  const AdjustedPicture({
    super.key,
    required this.bytes,
    required this.ref,
    required this.slot,
    this.width,
    this.height,
    this.maxWidth,
    this.radius = 0,
    this.background,
  });

  final Uint8List bytes;
  final ImageRef ref;
  final ImageSlot slot;
  final double? width;
  final double? height;
  final double? maxWidth;
  final double radius;
  final Color? background;

  @override
  Widget build(BuildContext context, WidgetRef wref) {
    final r = ref;
    final turns = (r.rotate ~/ 90) % 4;
    final natural = pictureSize(bytes);
    final rotated = natural == null
        ? null
        : turns.isOdd
        ? Size(natural.height, natural.width)
        : natural;
    final crop = r.crop ?? fullBox;
    final processed = r.bg == 'remove' || r.bg == 'card' ? wref.watch(bgRemovedProvider(r.asset)).value : null;

    // The box the picture is shown in.
    final cropAspect = rotated == null ? 1.0 : (crop.w * rotated.width) / (crop.h * rotated.height);
    final aspect = slot.aspect ?? (r.bg == 'card' ? _cardAspect(cropAspect) : cropAspect);
    double boxW;
    double boxH;
    if (width != null && height != null) {
      boxW = width!;
      boxH = height!;
    } else if (height != null) {
      boxH = height!;
      boxW = boxH * aspect;
    } else {
      boxW = width ?? 88;
      boxH = boxW / aspect;
    }
    final cap = maxWidth;
    if (cap != null && boxW > cap) {
      boxW = cap;
      if (slot.free) boxH = height ?? boxW / aspect;
    }

    // Decode at the size the picture is drawn (a phone photo is tens of MB
    // decoded). The picture is drawn at a size that makes the crop
    // fill (or fit) the box. Not on a plate: its padding is in picture
    // pixels, so a smaller decode would change its proportions.
    int? decodeWidth;
    if (natural != null && rotated != null && r.bg != 'card') {
      final cw = crop.w * rotated.width;
      final ch = crop.h * rotated.height;
      if (cw > 0 && ch > 0) {
        final fit = slot.contain || slot.free ? math.min(boxW / cw, boxH / ch) : math.max(boxW / cw, boxH / ch);
        final px = decodePx(context, natural.width * fit);
        // Rounded up to a power of two: a crop dragged in the editor's preview changes the size every frame,
        // and each new size would decode the whole photo again. Never smaller than drawn, so still sharp.
        if (px != null) decodeWidth = math.min(1 << (px - 1).bitLength, natural.width.round());
      }
    }

    Widget pic = Image.memory(
      processed ?? bytes,
      fit: BoxFit.fill,
      gaplessPlayback: true,
      cacheWidth: decodeWidth,
      filterQuality: FilterQuality.medium,
      errorBuilder: (_, _, _) => const SizedBox.shrink(),
    );
    if (turns != 0) pic = RotatedBox(quarterTurns: turns, child: pic);
    if (!isFullBox(crop)) {
      // Align sized to a fraction of the picture shows exactly the crop box.
      double along(double start, double span) => span >= 1 ? 0 : 2 * start / (1 - span) - 1;
      pic = ClipRect(
        child: Align(
          alignment: Alignment(along(crop.x, crop.w), along(crop.y, crop.h)),
          widthFactor: crop.w,
          heightFactor: crop.h,
          child: pic,
        ),
      );
    }
    if (r.bg == 'card') {
      final cw = rotated == null ? 100.0 : crop.w * rotated.width;
      final ch = rotated == null ? 100.0 : crop.h * rotated.height;
      final pad = math.max(2.0, (math.min(cw, ch) * 0.1).roundToDouble());
      final side = math.min(cw, ch) + pad * 2;
      pic = Container(
        padding: EdgeInsets.all(pad),
        decoration: BoxDecoration(color: plateColour, borderRadius: BorderRadius.circular(side * 0.18)),
        child: pic,
      );
    }

    Widget out = SizedBox(
      width: boxW,
      height: boxH,
      child: FittedBox(
        fit: slot.contain || slot.free ? BoxFit.contain : BoxFit.cover,
        clipBehavior: Clip.hardEdge,
        child: pic,
      ),
    );
    final bg = background;
    if (bg != null) out = ColoredBox(color: bg, child: out);
    if (slot.circle) return ClipOval(child: out);
    if (radius > 0) return ClipRRect(borderRadius: BorderRadius.circular(radius), child: out);
    return out;
  }

  /// A plate adds 10 % of the short side on every edge.
  static double _cardAspect(double a) => a >= 1 ? (a + 0.2) / 1.2 : (1 + 0.2) / (1 / a + 0.2);
}

/// Whether the picture [id] is still queued on this device (not yet sent
/// to the box). False while unknown, so nothing flickers on first paint.
final assetQueuedProvider = Provider.family<bool, String>(
  (ref, id) => ref.watch(queuedAssetIdsProvider.select((a) => a.value?.contains(id) ?? false)),
);

/// Whether the picture [id] lost its bytes before it was sent.
final assetLostProvider = Provider.family<bool, String>(
  (ref, id) => ref.watch(lostAssetIdsProvider.select((a) => a.value?.contains(id) ?? false)),
);

/// The "Memuat naik…" chip on a queued picture's corner: a small cloud-up
/// icon and the word; [compact] (small thumbnails) keeps the icon only.
class QueuedChip extends StatelessWidget {
  const QueuedChip({super.key, this.compact = false, this.lost = false});

  final bool compact;

  /// `Gagal dimuat naik` (the bytes are gone) instead of `Memuat naik…`.
  final bool lost;

  @override
  Widget build(BuildContext context) {
    final label = lost ? S.of(context).imageLost : S.of(context).imageQueued;
    return Semantics(
      label: label,
      excludeSemantics: true,
      child: DecoratedBox(
        key: const ValueKey('queued-chip'),
        decoration: BoxDecoration(color: lost ? const Color(0xE6A32626) : const Color(0xCC1B1B1B), borderRadius: BorderRadius.circular(999)),
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: compact ? 4 : 7, vertical: 3),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(lost ? Icons.error_outline_rounded : Icons.cloud_upload_outlined, size: compact ? 12 : 14, color: Colors.white),
              if (!compact) ...[
                const SizedBox(width: 4),
                Text(
                  label,
                  style: const TextStyle(color: Colors.white, fontSize: 11, height: 1.1, fontWeight: FontWeight.w600),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// An image field's value (plain id or adjusted object) as a thumbnail in
/// [slot]'s shape, fetched through the pinned client; a calm placeholder
/// while it loads or when it cannot be fetched.
class AssetPicture extends ConsumerWidget {
  const AssetPicture({
    super.key,
    required this.value,
    required this.slot,
    this.size = 88,
    this.maxWidth,
    this.radius = SurauTheme.radiusControl,
    this.background,
  });

  final Object? value;
  final ImageSlot slot;

  /// The height (and the width of a square or fixed-shape slot follows).
  final double size;
  final double? maxWidth;
  final double radius;
  final Color? background;

  @override
  Widget build(BuildContext context, WidgetRef wref) {
    final id = ImageRef.parse(value)?.asset;
    final picture = _picture(context, wref);
    final lost = id != null && wref.watch(assetLostProvider(id));
    final queued = id != null && !lost && wref.watch(assetQueuedProvider(id));
    if (lost) {
      return Stack(
        key: const ValueKey('picture-lost'),
        children: [
          picture,
          PositionedDirectional(start: 4, bottom: 4, child: QueuedChip(compact: size < 72, lost: true)),
        ],
      );
    }
    if (!queued) return picture;
    // Still waiting in the outbox: a small chip in the corner, no spinner.
    return Stack(
      key: const ValueKey('picture-queued'),
      children: [
        picture,
        PositionedDirectional(
          start: 4,
          bottom: 4,
          child: QueuedChip(compact: size < 72),
        ),
      ],
    );
  }

  Widget _picture(BuildContext context, WidgetRef wref) {
    final ref = ImageRef.parse(value);
    final fetched = ref == null ? null : wref.watch(assetBytesProvider(ref.asset));
    final bytes = fetched?.value;
    final failed = fetched != null && fetched.hasError && !fetched.isLoading;
    final fill = background ?? SurauColors.paperDeep;
    if (ref == null || bytes == null) {
      Widget box = Container(
        width: slot.free ? size : size * (slot.aspect ?? 1),
        height: size,
        color: fill,
        child: Icon(
          ref == null
              ? Icons.broken_image_outlined
              : failed
              ? Icons.refresh
              : Icons.image_outlined,
          size: size * 0.4,
          color: SurauColors.outline,
        ),
      );
      if (ref != null && failed) {
        // The box could not be reached: tap to ask again.
        box = Semantics(
          button: true,
          label: S.of(context).actionRetry,
          child: GestureDetector(
            key: const ValueKey('picture-retry'),
            behavior: HitTestBehavior.opaque,
            onTap: () => wref.invalidate(assetBytesProvider(ref.asset)),
            child: box,
          ),
        );
      }
      if (slot.circle) return ClipOval(child: box);
      return ClipRRect(borderRadius: BorderRadius.circular(radius), child: box);
    }
    return AdjustedPicture(
      bytes: bytes,
      ref: ref,
      slot: slot,
      height: size,
      maxWidth: maxWidth ?? (slot.free ? size * 3 : null),
      radius: slot.circle ? 0 : radius,
      background: fill,
    );
  }
}
