// The two views of the import that say the cloud cannot be used now: the surau is not linked to the cloud (mockup
// screen 3, Pentadbir and Media), and the cloud cannot be reached (offline).

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../app/router.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import 'ki_common.dart';

/// "Surau ini belum dipautkan ke awan MAXCOM". A Pentadbir gets the steps and the way to Tetapan awan; a Media person
/// gets the sentence that only a Pentadbir can link the surau (K17).
class KiNoCloudView extends StatelessWidget {
  const KiNoCloudView({super.key, required this.isAdmin});

  final bool isAdmin;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final steps = [s.kimpNoCloudHow1, s.kimpNoCloudHow2, s.kimpNoCloudHow3];
    return Column(
      key: const ValueKey('kimp-nocloud'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        KiStateHeader(icon: Icons.cloud_off_rounded, title: s.kimpNoCloudTitle, body: s.kimpNoCloudBody),
        if (isAdmin) ...[
          Card(
            key: const ValueKey('kimp-nocloud-how'),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(s.kimpNoCloudHowTitle, style: text.titleSmall),
                  const SizedBox(height: 6),
                  for (var i = 0; i < steps.length; i++)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(width: 22, child: Text('${i + 1}.', style: text.bodyMedium)),
                          Expanded(child: Text(steps[i], style: text.bodyMedium)),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            key: const ValueKey('kimp-open-sync'),
            onPressed: () => context.go(AppRoutes.syncSettings),
            icon: const Icon(Icons.cloud_rounded),
            label: Text(s.kimpNoCloudOpenSettings),
          ),
        ] else
          Container(
            key: const ValueKey('kimp-nocloud-media'),
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            decoration: BoxDecoration(
              color: SurauColors.goldSoft,
              borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
            ),
            child: Text(s.kimpNoCloudMedia, style: text.bodyMedium),
          ),
        const SizedBox(height: 12),
        const KiAddOneButton(),
      ],
    );
  }
}

/// "Awan MAXCOM tidak dapat dihubungi", with "Cuba lagi".
class KiOfflineView extends StatelessWidget {
  const KiOfflineView({super.key, required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    return Column(
      key: const ValueKey('kimp-offline'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        KiStateHeader(icon: Icons.wifi_off_rounded, title: s.kimpOfflineTitle, body: s.kimpOfflineBody),
        FilledButton.icon(
          key: const ValueKey('kimp-retry'),
          onPressed: onRetry,
          icon: const Icon(Icons.refresh_rounded),
          label: Text(s.kimpTryAgain),
        ),
        const SizedBox(height: 12),
        const KiAddOneButton(),
      ],
    );
  }
}
