// How many pixels a picture needs to be decoded at to look sharp where it is
// drawn. A phone photo is 12 megapixels (about 48 MB decoded); a 56 px
// thumbnail needs a few hundred pixels. Decoding at the drawn size (times
// the screen's pixel ratio, never less) keeps the picture as sharp as before
// and the app's memory small. Use it only for pictures drawn on screen: bytes
// that are uploaded, saved, cropped or sampled are never decoded smaller.

import 'package:flutter/widgets.dart';

/// [logical] pixels at this screen's pixel ratio, for an Image's
/// `cacheWidth` or `cacheHeight`. Null (decode at full size) when the size is
/// unknown, infinite, not a number or not above zero.
int? decodePx(BuildContext context, double? logical) {
  if (logical == null || !logical.isFinite || logical <= 0) return null;
  final px = (logical * MediaQuery.devicePixelRatioOf(context)).round();
  return px > 0 ? px : null;
}

/// The `cacheWidth` for a picture of [natural] size drawn with BoxFit.cover
/// in [box]: the width at which the picture still covers the box. Null when
/// either size is unknown or empty.
int? coverDecodePx(BuildContext context, Size box, Size? natural) {
  if (natural == null || natural.width <= 0 || natural.height <= 0) return null;
  if (!box.width.isFinite || !box.height.isFinite || box.width <= 0 || box.height <= 0) return null;
  final scale = box.width / natural.width > box.height / natural.height ? box.width / natural.width : box.height / natural.height;
  return decodePx(context, natural.width * scale);
}
