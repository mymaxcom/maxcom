// "Laman web surau": the items, each off until the Pentadbir turns it on. An item that is on has its own two copy
// buttons; its name opens the item page.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/router.dart';
import '../../app/shell.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import 'hari_ini_screen.dart';
import 'models.dart';
import 'providers.dart';
import 'widgets.dart';

class PublicItemsScreen extends ConsumerWidget {
  const PublicItemsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final data = ref.watch(publicItemsProvider);
    final status = publicStatusView(context, ref, data.phase);
    return ShellPage(
      title: s.webTitle,
      body: SurauTheme.page(
        children: status != null
            ? [status]
            : [
                Text(s.webIntro, style: Theme.of(context).textTheme.bodyMedium!.copyWith(color: SurauColors.muted)),
                const SizedBox(height: 12),
                Card(
                  child: Column(
                    children: [
                      const _HariIniRow(),
                      for (final item in PublicItem.values)
                        if (data.items[item] case final info?) _ItemRow(item: item, info: info, busy: data.busy != null),
                    ],
                  ),
                ),
              ],
      ),
    );
  }
}

/// Not a published item: no switch and no copy buttons here, only its page.
class _HariIniRow extends StatelessWidget {
  const _HariIniRow();

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    return ListTile(
      key: const ValueKey('web-open-hari-ini'),
      title: Text(s.webItemHariIni),
      subtitle: Text(s.webHariIniHint),
      trailing: const Icon(Icons.chevron_right_rounded, color: SurauColors.outline),
      // no route of its own: it sits on top of this page, and Back returns here
      onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const HariIniScreen())),
    );
  }
}

class _ItemRow extends ConsumerWidget {
  const _ItemRow({required this.item, required this.info, required this.busy});

  final PublicItem item;
  final ItemInfo info;
  final bool busy;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ListTile(
          key: ValueKey('web-open-${item.wire}'),
          title: Text(itemName(s, item)),
          subtitle: Text(itemStatus(s, info)),
          trailing: Switch(
            key: ValueKey('web-switch-${item.wire}'),
            value: info.on,
            onChanged: busy ? null : (on) => toggleItem(context, ref, item, on),
          ),
          onTap: () => context.go('${AppRoutes.publicItems}/${item.wire}'),
        ),
        if (info.on && info.api != null && info.embed != null)
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 12),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton(
                  key: ValueKey('web-copy-api-${item.wire}'),
                  onPressed: () => copyApi(context, item, info),
                  child: Text(s.webCopyApi),
                ),
                OutlinedButton(
                  key: ValueKey('web-copy-embed-${item.wire}'),
                  onPressed: () => copyEmbed(context, ref, item, info),
                  child: Text(s.webCopyEmbed),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
