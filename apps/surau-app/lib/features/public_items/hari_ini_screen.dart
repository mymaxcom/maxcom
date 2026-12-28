// "Hari ini di surau": the green box of the home page as one embed code, made from the codes of today's prayer times
// and today's kuliah. It publishes nothing itself, so it has no switch, API, theme, websites or new address.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/app_lang.dart';
import '../../app/shell.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../../l10n/s_lookup.dart';
import 'models.dart';
import 'providers.dart';
import 'widgets.dart';

class HariIniScreen extends ConsumerWidget {
  const HariIniScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final data = ref.watch(publicItemsProvider);
    final status = publicStatusView(context, ref, data.phase);
    return ShellPage(
      title: s.webItemHariIni,
      body: SurauTheme.page(children: status != null ? [status] : _ready(context, ref, s, data.items)),
    );
  }

  List<Widget> _ready(BuildContext context, WidgetRef ref, S s, Map<PublicItem, ItemInfo> items) {
    const needed = [PublicItem.solatToday, PublicItem.kuliahToday];
    ItemInfo info(PublicItem item) => items[item] ?? const ItemInfo();
    final missing = [
      for (final item in needed)
        if (!info(item).on)
          s.webHariIniTurnOn(itemName(s, item))
        else if (info(item).embed == null)
          s.webHariIniNoAddress(itemName(s, item)),
    ];
    if (missing.isNotEmpty) return [for (final words in missing) Text(words)];
    final address = hariIniAddress(info(PublicItem.solatToday).embed, info(PublicItem.kuliahToday).embed);
    if (address == null) return [Text(s.webHariIniMismatch)];

    final kept = ref.watch(keptChoicesProvider(hariIniWire)).value;
    final choices = EmbedChoices.decode(kept, fallback: ref.watch(appLangProvider));
    final lang = choices.lang;
    return [
      for (final item in needed)
        if (info(item).state != ItemState.live) Text('${itemName(s, item)}: ${itemStatus(s, info(item))}'),
      embedSection([
        sectionLabel(context, s.webEmbed),
        choicePick(context, s.webLanguage, embedLangNames, lang, (v) async {
          await ref.read(embedChoicesStoreProvider).set(hariIniWire, choices.copyWith(lang: v).encode());
          ref.invalidate(keptChoicesProvider(hariIniWire));
        }),
        codeText(context, 'web-embed-text', hariIniEmbedCode(address, lang, title: sFor(lang).webItemHariIni)),
        ...embedButtons(context, ref,
            onCopy: () => copyHariIni(context, address, lang), address: hariIniCardAddress(address, lang)),
      ]),
    ];
  }
}
