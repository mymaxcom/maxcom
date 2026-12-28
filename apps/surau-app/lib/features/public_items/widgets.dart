// What the two pages of "Laman web surau" share: the names of the items, the views when the cloud cannot be used, the
// questions before a change, the change itself with its PIN step-up, and the two copy actions.

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/app_lang.dart';
import '../../app/providers.dart';
import '../../app/router.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../../l10n/s_lookup.dart';
import '../kuliah_import/ki_common.dart' show KiStateHeader;
import '../link/link_pin_sheet.dart';
import '../link/link_text.dart' show linkCodeText;
import 'models.dart';
import 'providers.dart';

String itemName(S s, PublicItem item) => switch (item) {
  PublicItem.solatToday => s.webItemSolatToday,
  PublicItem.solatMonth => s.webItemSolatMonth,
  PublicItem.kuliahToday => s.webItemKuliahToday,
  PublicItem.kuliahMonth => s.webItemKuliahMonth,
  PublicItem.live => s.webItemLive,
  PublicItem.hebahan => s.webItemHebahan,
};

/// Under the name of an item: not shared, public, or how far it got.
String itemStatus(S s, ItemInfo info) => !info.on
    ? s.webNotShared
    : switch (info.state) {
        ItemState.live => info.marked == null ? s.webPublic : s.webPublicShown(info.marked!),
        ItemState.waiting => s.webWaiting,
        ItemState.failed => s.webNotArrived,
      };

void _say(ScaffoldMessengerState messenger, String words) => messenger
  ..clearSnackBars()
  ..showSnackBar(SnackBar(content: Text(words)));

String _refusal(S s, String code) => switch (code) {
  'offline' => s.webUnreachable,
  'bad_sites' => s.webSitesBad,
  'off' => s.webAlreadyOff,
  'unavailable' => s.webUnavailable,
  'surau_asleep' => s.webAsleep,
  'too_many_changes' => s.webTooManyChanges,
  'locked' || 'too_many' => linkCodeText(s, code),
  _ => s.webFailed,
};

Future<bool> confirmPublic(BuildContext context, {required String title, required List<String> lines, required String action}) async {
  final s = S.of(context);
  final ok = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(title),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (final line in lines) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(line)),
          ],
        ),
      ),
      actions: [
        TextButton(
          key: const ValueKey('web-confirm-cancel'),
          onPressed: () => Navigator.of(context).pop(false),
          child: Text(s.actionCancel),
        ),
        FilledButton(
          key: const ValueKey('web-confirm-go'),
          onPressed: () => Navigator.of(context).pop(true),
          child: Text(action),
        ),
      ],
    ),
  );
  return ok ?? false;
}

/// Makes one change. When the cloud asks for the PIN, the sheet asks for it and tries again.
Future<void> runPublicChange(BuildContext context, {required String action, required Future<String?> Function(String? pin) change}) async {
  final s = S.of(context);
  final messenger = ScaffoldMessenger.of(context);
  final code = await change(null);
  if (code == null) return;
  if (code != 'pin_required' && code != 'wrong_pin') {
    _say(messenger, _refusal(s, code));
    return;
  }
  if (!context.mounted) return;
  await showLinkPinSheet(
    context,
    body: s.webPinBody,
    action: action,
    submit: (pin) async {
      final again = await change(pin);
      if (again == null) return null;
      if (again == 'wrong_pin' || again == 'locked' || again == 'too_many') return again;
      _say(messenger, _refusal(s, again));
      return null;
    },
  );
}

/// Turns an item on or off, after saying what that means.
Future<void> toggleItem(BuildContext context, WidgetRef ref, PublicItem item, bool on) async {
  final s = S.of(context);
  final name = itemName(s, item);
  final controller = ref.read(publicItemsProvider.notifier);
  final ok = await confirmPublic(
    context,
    title: on ? s.webOnTitle(name) : s.webOffTitle(name),
    lines: [
      if (on) s.webOnBody else if (item.inHariIni) s.webOffBodyToday else s.webOffBody,
      if (on && item.showsSpeakers) s.webOnNames,
    ],
    action: on ? s.webTurnOn : s.webTurnOff,
  );
  if (!ok || !context.mounted) return;
  await runPublicChange(context, action: on ? s.webTurnOn : s.webTurnOff, change: (pin) => controller.setOn(item, on, pin: pin));
}

Future<void> _copy(ScaffoldMessengerState messenger, String text, String words) async {
  await Clipboard.setData(ClipboardData(text: text));
  _say(messenger, words);
}

Future<void> copyApi(BuildContext context, PublicItem item, ItemInfo info) {
  final s = S.of(context);
  return _copy(ScaffoldMessenger.of(context), info.api!, s.webCopiedApi(itemName(s, item)));
}

/// The embed text of [item] with the choices kept for it; its title is in the embed's own language.
String embedTextOf(PublicItem item, ItemInfo info, EmbedChoices choices) =>
    embedCode(item, info.embed!, choices, title: itemName(sFor(choices.lang), item));

Future<void> copyEmbed(BuildContext context, WidgetRef ref, PublicItem item, ItemInfo info) async {
  final s = S.of(context);
  final messenger = ScaffoldMessenger.of(context);
  final fallback = ref.read(appLangProvider);
  final kept = await ref.read(keptChoicesProvider(item.wire).future);
  final choices = EmbedChoices.decode(kept, fallback: fallback);
  await _copy(messenger, embedTextOf(item, info, choices), s.webCopiedEmbed(itemName(s, item)));
}

Future<void> copyHariIni(BuildContext context, String address, AppLang lang) {
  final s = S.of(context);
  final code = hariIniEmbedCode(address, lang, title: sFor(lang).webItemHariIni);
  return _copy(ScaffoldMessenger.of(context), code, s.webCopiedEmbed(s.webItemHariIni));
}

Widget embedSection(List<Widget> children) => Card(
  child: Padding(
    padding: const EdgeInsets.all(16),
    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
  ),
);

Widget sectionLabel(BuildContext context, String words) => Padding(
  padding: const EdgeInsets.only(bottom: 6),
  child: Text(words, style: Theme.of(context).textTheme.titleSmall),
);

/// An address or code in full, always left to right. The embed code is long: a few lines show, the rest scrolls
/// inside, and the button copies all of it.
Widget codeText(BuildContext context, String key, String value) => SelectableText(
  value,
  key: ValueKey(key),
  minLines: 1,
  maxLines: 5,
  textDirection: TextDirection.ltr,
  textAlign: TextAlign.start,
  style: Theme.of(context).textTheme.bodySmall,
);

/// Each language names itself.
const Map<AppLang, String> embedLangNames = {AppLang.ms: 'BM', AppLang.en: 'English', AppLang.ar: 'العربية'};

/// One choice of an embed. Side by side; one under the other when the longest name would not fit its share of the
/// width (narrow phone, large text), so no name is cut in the middle.
Widget choicePick<T>(BuildContext context, String words, Map<T, String> options, T selected, void Function(T) onPick) => Padding(
  padding: const EdgeInsets.only(bottom: 12),
  child: Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      sectionLabel(context, words),
      LayoutBuilder(
        builder: (context, box) {
          var longest = 0.0;
          for (final name in options.values) {
            final painter = TextPainter(
              text: TextSpan(text: name, style: Theme.of(context).textTheme.labelLarge),
              textDirection: Directionality.of(context),
              textScaler: MediaQuery.textScalerOf(context),
            )..layout();
            if (painter.width > longest) longest = painter.width;
            painter.dispose();
          }
          // narrower sides than the usual 12, so three short names still sit side by side on a phone; 12 is their
          // padding and line
          final stacked = (longest + 12) * options.length > box.maxWidth;
          return SegmentedButton<T>(
            direction: stacked ? Axis.vertical : Axis.horizontal,
            showSelectedIcon: false,
            style: SegmentedButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              // the usual round ends swallow a column of names
              shape: stacked ? RoundedRectangleBorder(borderRadius: BorderRadius.circular(SurauTheme.radiusCard)) : null,
            ),
            segments: [
              for (final o in options.entries)
                ButtonSegment<T>(value: o.key, label: Text(o.value, textAlign: TextAlign.center)),
            ],
            selected: {selected},
            onSelectionChanged: (v) => onPick(v.first),
          );
        },
      ),
    ],
  ),
);

/// Copy and preview, under an embed code.
List<Widget> embedButtons(BuildContext context, WidgetRef ref, {required VoidCallback onCopy, required String address}) {
  final s = S.of(context);
  return [
    const SizedBox(height: 12),
    FilledButton(key: const ValueKey('web-copy-embed'), onPressed: onCopy, child: Text(s.webCopyEmbed)),
    const SizedBox(height: 8),
    OutlinedButton.icon(
      key: const ValueKey('web-preview'),
      onPressed: () async {
        final messenger = ScaffoldMessenger.of(context);
        final opened = await ref.read(appDepsProvider).openUrl(Uri.parse(address));
        if (!opened) messenger.showSnackBar(SnackBar(content: Text(s.webPreviewFailed)));
      },
      icon: const Icon(Icons.open_in_new_rounded),
      label: Text(s.webPreview),
    ),
  ];
}

/// What stands in place of the items while the cloud cannot be used; null when it can.
Widget? publicStatusView(BuildContext context, WidgetRef ref, PublicPhase phase) {
  final s = S.of(context);
  final controller = ref.read(publicItemsProvider.notifier);
  Widget retry() => FilledButton.icon(
    key: const ValueKey('web-retry'),
    onPressed: controller.load,
    icon: const Icon(Icons.refresh_rounded),
    label: Text(s.kimpTryAgain),
  );
  Widget view(String key, IconData icon, String title, String body, [Widget? action]) => Column(
    key: ValueKey(key),
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      KiStateHeader(icon: icon, title: title, body: body),
      if (action != null) ...[const SizedBox(height: 16), action],
    ],
  );
  return switch (phase) {
    PublicPhase.ready => null,
    PublicPhase.opening => Padding(
      padding: const EdgeInsets.only(top: 32),
      child: Column(
        children: [
          const CircularProgressIndicator(color: SurauColors.teal),
          const SizedBox(height: 16),
          Text(s.kimpWaitCloudTitle, textAlign: TextAlign.center),
        ],
      ),
    ),
    PublicPhase.needsPin => view(
      'web-needs-pin',
      Icons.lock_outline_rounded,
      s.kimpPinTitle,
      s.webPinOpen,
      FilledButton(
        key: const ValueKey('web-pin'),
        onPressed: () => showLinkPinSheet(context, body: s.webPinOpen, action: s.actionContinue, submit: controller.signIn),
        child: Text(s.actionContinue),
      ),
    ),
    PublicPhase.notLinked => view(
      'web-no-cloud',
      Icons.cloud_off_rounded,
      s.kimpNoCloudTitle,
      s.webNoCloudBody,
      FilledButton.icon(
        onPressed: () => context.go(AppRoutes.syncSettings),
        icon: const Icon(Icons.cloud_rounded),
        label: Text(s.kimpNoCloudOpenSettings),
      ),
    ),
    PublicPhase.offline => view('web-offline', Icons.wifi_off_rounded, s.kimpOfflineTitle, s.webOfflineBody, retry()),
    PublicPhase.oldCloud => view('web-old-cloud', Icons.system_update_rounded, s.webOldTitle, s.webOldBody, retry()),
    PublicPhase.oldRelay => view('web-old-relay', Icons.system_update_rounded, s.webOldTitle, s.webOldRelayBody, retry()),
    PublicPhase.blocked => view('web-blocked', Icons.cloud_off_rounded, s.webBlockedTitle, s.webBlockedBody, retry()),
    PublicPhase.refused => view('web-refused', Icons.block_rounded, s.webRefusedTitle, s.webRefusedBody, retry()),
  };
}
