// The poster (the picture or the page of the PDF) beside or above the rows. The selected row is outlined at its
// rectangle, scaled from the page's own size to the size shown. The bytes come through the repository (an image tag
// cannot send the token on the web).

import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/decode_size.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import 'models.dart';
import 'providers.dart';

/// The bytes of a page (1 based)  or a face crop of a job. Cached while a screen shows them.
final kiPageBytesProvider = FutureProvider.autoDispose.family<Uint8List, (String, int)>(retry: (_, _) => null, (
  ref,
  key,
) async {
  final repo = ref.watch(kuliahImportRepositoryProvider);
  if (repo == null) throw const KiError.offline();
  return repo.page(key.$1, key.$2);
});

final kiFaceBytesProvider = FutureProvider.autoDispose.family<Uint8List, (String, int)>(retry: (_, _) => null, (
  ref,
  key,
) async {
  final repo = ref.watch(kuliahImportRepositoryProvider);
  if (repo == null) throw const KiError.offline();
  return repo.face(key.$1, key.$2);
});

/// One page of the poster with an optional ring at [highlight] (in the page's own pixels).
class KiPosterView extends ConsumerWidget {
  const KiPosterView({
    super.key,
    required this.jobId,
    required this.pageIndex,
    required this.page,
    this.highlight,
    this.fullDecode = false,
  });

  final String jobId;

  /// 0 based.
  final int pageIndex;
  final KiPage page;
  final KiRect? highlight;

  /// The zoom dialog decodes the whole scan: it is pinched up to 6x to read the poster's small print.
  final bool fullDecode;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bytes = ref.watch(kiPageBytesProvider((jobId, pageIndex)));
    final ratio = page.width <= 0 || page.height <= 0 ? 1.0 : page.width / page.height;
    return AspectRatio(
      aspectRatio: ratio,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: SurauColors.paperDeep,
          border: Border.all(color: SurauColors.line),
        ),
        child: bytes.when(
          loading: () => const Center(child: CircularProgressIndicator(strokeWidth: 2)),
          error: (_, _) => Center(child: Icon(Icons.broken_image_outlined, color: SurauColors.muted)),
          data: (b) => LayoutBuilder(
            builder: (context, c) {
              final scale = page.width <= 0 ? 1.0 : c.maxWidth / page.width;
              final longSide = MediaQuery.sizeOf(context).longestSide;
              final r = highlight;
              return Stack(
                clipBehavior: Clip.hardEdge,
                children: [
                  Positioned.fill(
                    child: Image.memory(
                      b,
                      key: const ValueKey('kimp-poster-image'),
                      fit: BoxFit.fill,
                      gaplessPlayback: true,
                      // Inline the page is drawn at most screen size: decode at the wider of its width and the
                      // screen's long side. The zoom dialog ([fullDecode]) keeps the whole scan for its 6x pinch.
                      cacheWidth: fullDecode ? null : decodePx(context, c.maxWidth > longSide ? c.maxWidth : longSide),
                    ),
                  ),
                  if (r != null)
                    Positioned(
                      key: const ValueKey('kimp-poster-ring'),
                      left: r.x * scale - 3, // dir-ok: pixels of the picture, not mirrored
                      top: r.y * scale - 3,
                      width: r.w * scale + 6,
                      height: r.h * scale + 6,
                      child: IgnorePointer(
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            border: Border.all(color: SurauColors.teal, width: 3),
                            borderRadius: BorderRadius.circular(4),
                          ),
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

/// The poster in a full screen dialog that can be pinched and dragged.
Future<void> showKiPosterZoom(
  BuildContext context, {
  required String jobId,
  required int pageIndex,
  required KiPage page,
  KiRect? highlight,
}) => showDialog<void>(
  context: context,
  builder: (context) => Dialog.fullscreen(
    child: Scaffold(
      appBar: AppBar(
        leading: IconButton(
          key: const ValueKey('kimp-zoom-close'),
          icon: const Icon(Icons.close_rounded),
          tooltip: S.of(context).actionClose,
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: Text(S.of(context).kimpPosterZoom),
      ),
      body: InteractiveViewer(
        maxScale: 6,
        child: Center(
          child: KiPosterView(jobId: jobId, pageIndex: pageIndex, page: page, highlight: highlight, fullDecode: true),
        ),
      ),
    ),
  ),
);
