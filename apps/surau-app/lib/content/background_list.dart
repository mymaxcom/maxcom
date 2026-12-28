// The background picker's sorting rule, kept pure so it can be tested
// without a widget: a listed picture stays in the main grid when it is
// ticked (now or at any time while the picker was open), or when content
// does not use it and its shape suits a TV. The rest are "other pictures"
// (speakers, posters, book covers) shown under their own toggle.

import 'image_ref.dart';

/// The content kind and field whose picture is used by content.
const Map<String, String> backgroundContentFields = {
  'penceramah': 'photoAssetId',
  'petugas': 'photoAssetId',
  'kitab': 'coverAssetId',
  'poster': 'assetId',
  'programKhas': 'assetId',
  'takwim': 'assetId',
  'pengumuman': 'pictureAssetId',
};

/// One picture from the box's asset list, with the size it reported (null
/// when the box gave none).
class BackgroundPicture {
  const BackgroundPicture(this.id, {this.width, this.height});

  final String id;
  final Object? width;
  final Object? height;
}

/// The main grid and the other pictures, both in the server's order.
class BackgroundSplit {
  const BackgroundSplit({required this.main, required this.others});

  final List<BackgroundPicture> main;
  final List<BackgroundPicture> others;
}

/// Whether a picture's shape suits a TV background: at least 1.3 times as
/// wide as it is tall (4:3 and wider). A missing, non-number or
/// non-positive size counts as suitable.
bool backgroundShapeSuits(Object? width, Object? height) {
  if (width is! num || height is! num) return true;
  if (width <= 0 || height <= 0) return true;
  return width / height >= 1.3;
}

/// Every asset id referenced by the content lists in [content] (kind to
/// body `{items: [...]}`), reading each kind's picture field as a plain id
/// or an adjusted image object. A missing or wrong-shaped list uses
/// nothing.
Set<String> backgroundUsedIds(Map<String, Map<String, dynamic>> content) {
  final used = <String>{};
  for (final entry in backgroundContentFields.entries) {
    final items = content[entry.key]?['items'];
    if (items is! List) continue;
    for (final item in items) {
      if (item is! Map) continue;
      final id = ImageRef.assetIdOf(item[entry.value]);
      if (id != null) used.add(id);
    }
  }
  return used;
}

/// Splits [listed] into the main grid and the other pictures, keeping the
/// order of [listed]. A picture is in the main grid when [ticked] holds its
/// id, or when [used] does not and its shape suits a TV.
BackgroundSplit splitBackgrounds({
  required List<BackgroundPicture> listed,
  required Set<String> used,
  required Set<String> ticked,
}) {
  final main = <BackgroundPicture>[];
  final others = <BackgroundPicture>[];
  for (final picture in listed) {
    final keep = ticked.contains(picture.id) ||
        (!used.contains(picture.id) && backgroundShapeSuits(picture.width, picture.height));
    if (keep) {
      main.add(picture);
    } else {
      others.add(picture);
    }
  }
  return BackgroundSplit(main: main, others: others);
}
