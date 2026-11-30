// Small pieces the screens of the timetable import share: the target card, the four steps, the big state header,
// the grid that moves while the cloud works, the two ways out ("Tambah kuliah satu per satu", back to Kuliah), and
// how sizes and moments are worded. The wait, pick, no-cloud and failure views all use them.

import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/providers.dart';
import '../../app/router.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../../content/kinds.dart' show dateWords, timeWords;
import '../../app/app_lang.dart' show AppLang;
import '../common/bidi.dart';
import '../common/ltr.dart';
import '../labels.dart' show appLangOfS;

/// The dark gold of an icon on the soft gold tint.
const Color kiGoldInk = Color(0xFF8A5A00);

/// The kuliah list.
const String kiListPath = '/content/kuliah';

/// A job id as the cloud makes it, safe to put in a path.
final RegExp _idShape = RegExp(r'^[0-9A-Za-z_-]{1,64}$');

bool kiIsJobId(String id) => _idShape.hasMatch(id);

String kiJobPath(String jobId) => AppRoutes.kuliahImportJob.replaceFirst(':jobId', Uri.encodeComponent(jobId));

String kiReviewPath(String jobId) => AppRoutes.kuliahImportReview.replaceFirst(':jobId', Uri.encodeComponent(jobId));

bool kiArabic(S s) => s.localeName.startsWith('ar');

/// The comma between a weekday and a date, or a date and a time.
String kiComma(S s) => kiArabic(s) ? '، ' : ', ';

/// A date, a name or a file name dropped into a sentence: in Arabic it keeps its own direction (first strong
/// isolate), so the colon, comma and brackets around it do not move. Other languages get the text as it is.
String kiIso(S s, String text) => kiArabic(s) ? bidiIsolate(text) : text;

/// A time or a number dropped into a sentence or a row: in Arabic it reads left to right whatever surrounds it.
String kiLtr(S s, String text) => kiArabic(s) ? ltr(text) : text;

/// A file as the refusal and the chosen-file card name it.
class KiFileInfo {
  const KiFileInfo({
    required this.name,
    required this.isPdf,
    this.bytes = 0,
    this.pages = 0,
    this.width = 0,
    this.height = 0,
  });

  final String name;
  final bool isPdf;
  final int bytes;
  final int pages;
  final int width;
  final int height;

  KiFileInfo withPages(int? n) =>
      KiFileInfo(name: name, isPdf: isPdf, bytes: bytes, pages: n ?? pages, width: width, height: height);
}

/// `PDF, 9 halaman, 4.2 MB` or `Gambar, 1.2 MB, 1600 x 1475`: the kind, the pages, the size and the picture size that
/// are known, in the words of the app.
String kiFileLine(S s, KiFileInfo f) {
  final comma = kiArabic(s) ? '، ' : ', ';
  return [
    f.isPdf ? s.kimpKindPdf : s.kimpKindImage,
    if (f.pages > 0) s.kimpPageCount(f.pages),
    if (f.bytes > 0) kiLtr(s, kiSizeWords(f.bytes)),
    if (!f.isPdf && f.width > 0) kiLtr(s, '${f.width} x ${f.height}'),
  ].join(comma);
}

/// `1.8 MB`, `640 KB`: a file size in words (digits stay 0-9 in every language).
String kiSizeWords(int bytes) {
  const mb = 1024 * 1024;
  if (bytes >= mb) {
    final v = bytes / mb;
    return '${(v * 10).round() / 10} MB';
  }
  if (bytes >= 1024) return '${(bytes / 1024).round()} KB';
  return '$bytes B';
}

/// A moment in the phone's own time: `20 Nov 2026, 9:41 malam`.
String kiMomentWords(WidgetRef ref, S s, DateTime t) {
  final local = ref.read(appDepsProvider).toLocal(t);
  final lang = appLangOfS(s);
  String two(int n) => n.toString().padLeft(2, '0');
  final iso = '${local.year.toString().padLeft(4, '0')}-${two(local.month)}-${two(local.day)}';
  final comma = lang == AppLang.ar ? '، ' : ', ';
  return kiIso(
    s,
    '${dateWords(iso, lang, weekday: false)}$comma${timeWords('${two(local.hour)}:${two(local.minute)}', lang)}',
  );
}

/// `0:24` for a count of seconds.
String kiClockWords(int seconds) => '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';

/// "SASARAN IMPORT / Surau Contoh / Kandungan, Kuliah".
class KiTargetCard extends ConsumerWidget {
  const KiTargetCard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final name = ref.watch(surauInfoProvider)?.name ?? s.productName;
    return Card(
      key: const ValueKey('kimp-target'),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            const Icon(Icons.mosque_outlined, color: SurauColors.teal, size: 28),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    s.kimpTargetLabel,
                    style: text.labelSmall!.copyWith(color: SurauColors.muted, fontWeight: FontWeight.w700),
                  ),
                  Text(name, style: text.titleSmall),
                  Text(s.kimpTargetWhere, style: text.bodySmall),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The four steps: pick, read, review, confirm. [step] is 0 based.
class KiSteps extends StatelessWidget {
  const KiSteps(this.step, {super.key});

  final int step;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final names = [s.kimpStepPick, s.kimpStepRead, s.kimpStepReview, s.kimpStepConfirm];
    return Row(
      key: ValueKey('kimp-steps-$step'),
      children: [
        for (var i = 0; i < 4; i++)
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 2),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(height: 4, color: i <= step ? SurauColors.teal : SurauColors.line),
                  const SizedBox(height: 4),
                  Text(
                    '${i + 1}. ${names[i]}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: text.labelSmall!.copyWith(
                      color: i == step ? SurauColors.teal : SurauColors.muted,
                      fontWeight: i == step ? FontWeight.w700 : FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

/// A round icon, a title and a sentence: the head of the failure and no-cloud views.
class KiStateHeader extends StatelessWidget {
  const KiStateHeader({
    super.key,
    required this.icon,
    required this.title,
    this.body,
    this.tint = SurauColors.tealSoft,
    this.iconColor = SurauColors.teal,
  });

  final IconData icon;
  final String title;
  final String? body;
  final Color tint;
  final Color iconColor;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Column(
      children: [
        const SizedBox(height: 12),
        Container(
          width: 76,
          height: 76,
          decoration: BoxDecoration(color: tint, shape: BoxShape.circle),
          child: Icon(icon, color: iconColor, size: 34),
        ),
        const SizedBox(height: 16),
        Text(title, textAlign: TextAlign.center, style: text.titleLarge),
        if (body != null) ...[
          const SizedBox(height: 8),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Text(
              body!,
              textAlign: TextAlign.center,
              style: text.bodyMedium!.copyWith(color: SurauColors.muted),
            ),
          ),
        ],
        const SizedBox(height: 16),
      ],
    );
  }
}

/// "Tambah kuliah satu per satu": the way that needs no cloud.
class KiAddOneButton extends StatelessWidget {
  const KiAddOneButton({super.key});

  @override
  Widget build(BuildContext context) => OutlinedButton(
    key: const ValueKey('kimp-add-one'),
    onPressed: () => context.go(AppRoutes.contentNewFor('kuliah')),
    child: Text(S.of(context).kimpAddOneByOne),
  );
}

/// "Kembali ke Kuliah".
class KiBackButton extends StatelessWidget {
  const KiBackButton({super.key});

  @override
  Widget build(BuildContext context) => TextButton(
    key: const ValueKey('kimp-back'),
    onPressed: () => context.go(kiListPath),
    child: Text(S.of(context).kimpBackToKuliah),
  );
}

/// The 7 x 5 grid of a month that moves while the cloud works. Still when the person turned animations off.
class KiGrid extends StatefulWidget {
  const KiGrid({super.key});

  @override
  State<KiGrid> createState() => _KiGridState();
}

class _KiGridState extends State<KiGrid> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(seconds: 3));
  bool _running = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final still = MediaQuery.disableAnimationsOf(context);
    if (still && _running) {
      _c.stop();
      _running = false;
    } else if (!still && !_running) {
      _c.repeat();
      _running = true;
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        key: const ValueKey('kimp-grid'),
        width: 210,
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: SurauColors.card,
          borderRadius: BorderRadius.circular(SurauTheme.radiusCard),
          border: Border.all(color: SurauColors.line),
        ),
        child: AnimatedBuilder(
          animation: _c,
          builder: (context, _) {
            final head = _running ? _c.value * 7 : 1.0;
            return Column(
              children: [
                for (var r = 0; r < 5; r++)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 2),
                    child: Row(
                      children: [
                        for (var col = 0; col < 7; col++)
                          Expanded(
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 2),
                              child: _cell(r == 0 ? _glow(col, head) : 0),
                            ),
                          ),
                      ],
                    ),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }

  /// 0 to 1: how lit the first row's cell [col] is while the light passes along the row.
  double _glow(int col, double head) {
    var d = (head - col) % 7;
    if (d < 0) d += 7;
    return d < 3 ? (3 - d) / 3 : 0;
  }

  Widget _cell(double lit) => Container(
    height: 18,
    decoration: BoxDecoration(
      color: Color.lerp(SurauColors.paperDeep, SurauColors.teal, lit),
      borderRadius: BorderRadius.circular(4),
    ),
  );
}

/// The ring of the step being worked on: turns, or stands still when animations are off.
class KiSpinner extends StatelessWidget {
  const KiSpinner({super.key, this.size = 24});

  final double size;

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.disableAnimationsOf(context)) {
      return SizedBox(
        width: size,
        height: size,
        child: CustomPaint(painter: _ArcPainter()),
      );
    }
    return SizedBox(
      width: size,
      height: size,
      child: const CircularProgressIndicator(strokeWidth: 3, color: SurauColors.teal),
    );
  }
}

class _ArcPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final track = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3
      ..color = SurauColors.line;
    final arc = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round
      ..color = SurauColors.teal;
    final inner = rect.deflate(2);
    canvas.drawArc(inner, 0, math.pi * 2, false, track);
    canvas.drawArc(inner, -math.pi / 2, math.pi * 1.5, false, arc);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// The soft teal information box ("Anda boleh tutup ...").
class KiInfoBox extends StatelessWidget {
  const KiInfoBox(this.text, {super.key, this.icon = Icons.info_outline_rounded, this.tint});

  final String text;
  final IconData icon;
  final Color? tint;

  @override
  Widget build(BuildContext context) {
    final style = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      decoration: BoxDecoration(
        color: tint ?? SurauColors.tealSoft.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: SurauColors.teal, size: 22),
          const SizedBox(width: 12),
          Expanded(child: Text(text, style: style.bodyMedium)),
        ],
      ),
    );
  }
}
