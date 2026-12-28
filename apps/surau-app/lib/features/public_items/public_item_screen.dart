// One item of "Laman web surau": its API address and embed code in full (always left to right), how the embed looks, the
// websites that may show the card, and a new address.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/app_lang.dart';
import '../../app/router.dart';
import '../../app/shell.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import 'models.dart';
import 'providers.dart';
import 'widgets.dart';

class PublicItemScreen extends ConsumerWidget {
  const PublicItemScreen({super.key, required this.item});

  final PublicItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final data = ref.watch(publicItemsProvider);
    final info = data.items[item] ?? const ItemInfo();
    final status = publicStatusView(context, ref, data.phase);
    return ShellPage(
      title: itemName(s, item),
      backTo: AppRoutes.publicItems,
      body: SurauTheme.page(
        children: status != null
            ? [status]
            : !data.items.containsKey(item)
            ? [Text(s.webOldBody)]
            : !info.on
            ? [Text(s.webOffItem), if (item == PublicItem.live) Text(s.webLiveNote)]
            : _on(context, ref, s, info, data.busy != null),
      ),
    );
  }

  List<Widget> _on(BuildContext context, WidgetRef ref, S s, ItemInfo info, bool busy) {
    final kept = ref.watch(keptChoicesProvider(item.wire)).value;
    final choices = EmbedChoices.decode(kept, fallback: ref.watch(appLangProvider));
    Future<void> choose(EmbedChoices next) async {
      await ref.read(embedChoicesStoreProvider).set(item.wire, next.encode());
      ref.invalidate(keptChoicesProvider(item.wire));
    }

    final shown = choices.viewFor(item);
    String viewName(EmbedView view) => switch (view) {
      EmbedView.jadual => item == PublicItem.solatToday ? s.webViewList : s.webViewTable,
      EmbedView.kalendar => s.webViewCalendar,
      EmbedView.kotak => s.webViewBox,
      EmbedView.seterusnya => s.webViewNext,
    };

    return [
      if (info.state != ItemState.live) Text(itemStatus(s, info), key: const ValueKey('web-state')),
      if (item == PublicItem.live) Text(s.webLiveNote),
      if (info.api == null || info.embed == null)
        Text(s.webNoAddress)
      else ...[
        embedSection([
          sectionLabel(context, s.webApi),
          codeText(context, 'web-api-text', info.api!),
          const SizedBox(height: 12),
          OutlinedButton(
            key: const ValueKey('web-copy-api'),
            onPressed: () => copyApi(context, item, info),
            child: Text(s.webCopyApi),
          ),
        ]),
        embedSection([
          sectionLabel(context, s.webEmbed),
          if (viewsOf(item).length > 1)
            choicePick(context, s.webView, {for (final v in viewsOf(item)) v: viewName(v)}, shown,
                (v) => choose(choices.copyWith(view: v))),
          choicePick(context, s.webLanguage, embedLangNames, choices.lang, (v) => choose(choices.copyWith(lang: v))),
          // the green box looks the same in both themes
          if (shown != EmbedView.kotak)
            choicePick(context, s.webLook, {false: s.webLight, true: s.webDark}, choices.dark,
                (v) => choose(choices.copyWith(dark: v))),
          codeText(context, 'web-embed-text', embedTextOf(item, info, choices)),
          ...embedButtons(context, ref,
              onCopy: () => copyEmbed(context, ref, item, info), address: cardAddress(item, info.embed!, choices)),
        ]),
      ],
      Card(
        child: Column(
          children: [
            ListTile(
              key: const ValueKey('web-sites'),
              leading: const Icon(Icons.link_rounded),
              title: Text(s.webSites),
              subtitle: info.sites.isEmpty
                  ? Text(s.webSitesAll)
                  : Text(info.sites.join('\n'), textDirection: TextDirection.ltr),
              enabled: !busy,
              onTap: () => _editSites(context, ref, info.sites),
            ),
            ListTile(
              key: const ValueKey('web-rotate'),
              leading: const Icon(Icons.key_rounded),
              title: Text(s.webRotate),
              subtitle: Text(s.webRotateHint),
              enabled: !busy,
              onTap: () => _rotate(context, ref),
            ),
          ],
        ),
      ),
    ];
  }

  Future<void> _rotate(BuildContext context, WidgetRef ref) async {
    final s = S.of(context);
    final controller = ref.read(publicItemsProvider.notifier);
    final ok = await confirmPublic(
      context,
      title: s.webRotateTitle(itemName(s, item)),
      lines: [item.inHariIni ? s.webRotateBodyToday : s.webRotateBody],
      action: s.webRotate,
    );
    if (!ok || !context.mounted) return;
    await runPublicChange(context, action: s.webRotate, change: (pin) => controller.rotate(item, pin: pin));
  }

  Future<void> _editSites(BuildContext context, WidgetRef ref, List<String> sites) async {
    final controller = ref.read(publicItemsProvider.notifier);
    final next = await showDialog<List<String>>(context: context, builder: (context) => _SitesDialog(sites));
    if (next == null || !context.mounted) return;
    await runPublicChange(context, action: S.of(context).actionSave, change: (pin) => controller.setSites(item, next, pin: pin));
  }
}

class _SitesDialog extends StatefulWidget {
  const _SitesDialog(this.sites);

  final List<String> sites;

  @override
  State<_SitesDialog> createState() => _SitesDialogState();
}

class _SitesDialogState extends State<_SitesDialog> {
  late final _field = TextEditingController(text: widget.sites.join('\n'));
  String? _bad;

  @override
  void dispose() {
    _field.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    return AlertDialog(
      title: Text(s.webSites),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(s.webSitesHint),
            const SizedBox(height: 12),
            TextField(
              key: const ValueKey('web-sites-field'),
              controller: _field,
              minLines: 3,
              maxLines: 10,
              keyboardType: TextInputType.multiline,
              textDirection: TextDirection.ltr,
              autocorrect: false,
              decoration: InputDecoration(errorText: _bad, errorMaxLines: 3),
              onChanged: (_) {
                if (_bad != null) setState(() => _bad = null);
              },
            ),
            const SizedBox(height: 12),
            Text(s.webSitesNote, style: Theme.of(context).textTheme.bodySmall!.copyWith(color: SurauColors.muted)),
          ],
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.of(context).pop(), child: Text(s.actionCancel)),
        FilledButton(
          key: const ValueKey('web-sites-save'),
          onPressed: () {
            final typed = readSites(_field.text);
            if (typed.sites != null) {
              Navigator.of(context).pop(typed.sites);
              return;
            }
            setState(
              () => _bad = typed.tooMany
                  ? s.webSitesTooMany
                  : typed.notHttps != null
                  ? s.webSitesNotSecure(typed.notHttps!)
                  : s.webSitesUnclear(typed.unclear!),
            );
          },
          child: Text(s.actionSave),
        ),
      ],
    );
  }
}
