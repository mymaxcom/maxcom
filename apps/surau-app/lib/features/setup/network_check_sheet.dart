// Lagi > Peranti ini > Semakan rangkaian: the phone's side of the network check.
// Whether the box answers right now, whether the cloud is linked and reachable,
// which way this device has to the cloud (tried for real), and when the phone
// last synced.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../labels.dart' show appLangOfS;
import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../box/box_client.dart' show BoxError, SessionDto;
import '../../box/cloud_origin.dart' show cloudOriginOf;
import '../../box/setup_client.dart';
import '../../l10n/generated/s.dart';
import '../../sync/sync_engine.dart' show SyncState;
import '../../sync/sync_providers.dart' show syncViewProvider;
import '../../sync/transport.dart' show boxAt;
import '../common/time_words.dart';
import '../public_items/providers.dart' show webPageProvider;

Future<void> showNetworkCheck(BuildContext context) => showModalBottomSheet<void>(
  context: context,
  useSafeArea: true,
  builder: (_) => const NetworkCheckSheet(),
);

/// How this device gets to the cloud.
enum _CloudWay { direct, viaBox, oldCloud, boxCannot, boxClock, notLinked, untested, none }

class NetworkCheckSheet extends ConsumerStatefulWidget {
  const NetworkCheckSheet({super.key});

  @override
  ConsumerState<NetworkCheckSheet> createState() => _NetworkCheckSheetState();
}

class _NetworkCheckSheetState extends ConsumerState<NetworkCheckSheet> {
  bool? _boxUp;
  _CloudWay? _way;

  /// A new check makes the answers of the one before it void.
  int _round = 0;

  @override
  void initState() {
    super.initState();
    _check();
  }

  void _check() {
    final round = ++_round;
    unawaited(_checkBox(round));
    unawaited(_checkWay(round));
  }

  Future<void> _checkBox(int round) async {
    bool up;
    try {
      final client = await ref.read(enrolledClientProvider.future);
      if (client == null) {
        up = false;
      } else {
        await SetupClient(client).boxInfo();
        up = true;
      }
    } on Object {
      up = false;
    }
    if (mounted && round == _round) setState(() => _boxUp = up);
  }

  Future<void> _checkWay(int round) async {
    final box = ref.read(enrolledBoxProvider);
    if (box?.cloud == null) return;
    _CloudWay way;
    try {
      final cloud = await ref.read(appDepsProvider).enrolledClient(boxAt(box!, cloudOriginOf(box)));
      await cloud.getJson('/api/health').timeout(const Duration(seconds: 12));
      way = _CloudWay.direct;
    } on BoxError {
      way = _CloudWay.direct; // it answered, also when it sleeps
    } on Object {
      way = await _wayViaBox();
    }
    if (mounted && round == _round) setState(() => _way = way);
  }

  /// The box carries the calls of the website pages to its cloud, so one of those tells whether that way works.
  Future<_CloudWay> _wayViaBox() async {
    final gateway = ref.read(gatewayProvider);
    final session = ref.read(sessionProvider);
    if (gateway == null || session == null || session.offline || session.via != SessionDto.viaBox) return _CloudWay.none;
    try {
      await gateway.client.getJson('/api/public-posts', token: gateway.token);
      return _CloudWay.viaBox;
    } on BoxError catch (e) {
      return switch (e.code) {
        'cloud_old' => _CloudWay.oldCloud,
        // it answers, but has no room for this call now
        'waking' || 'server_busy' => _CloudWay.viaBox,
        'clock' => _CloudWay.boxClock,
        'offline' => _CloudWay.boxCannot,
        'cloud_not_linked' => _CloudWay.notLinked,
        // this account may not edit posts: the Box refused before anything was sent
        _ when e.status == 403 => _CloudWay.untested,
        _ => _CloudWay.none,
      };
    } on Object {
      return _CloudWay.none;
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final deps = ref.watch(appDepsProvider);
    final box = ref.watch(enrolledBoxProvider);
    final sync = ref.watch(syncViewProvider).value;
    final last = sync?.lastSync;
    final cloudLinked = box?.cloud != null;
    final cloudUp = cloudLinked && sync != null && sync.state != SyncState.offline && sync.lastError == null;
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(s.netCheckTitle, style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 12),
          _Row(
            key: const ValueKey('net-box'),
            ok: _boxUp,
            text: _boxUp == null ? s.netCheckTitle : (_boxUp! ? s.netBoxReachable : s.netBoxDown),
          ),
          _Row(
            key: const ValueKey('net-cloud'),
            ok: cloudLinked ? cloudUp : null,
            text: !cloudLinked ? s.netCloudNone : (cloudUp ? s.netCloudReachable : s.netCloudDown),
          ),
          if (cloudLinked)
            _Row(
              key: const ValueKey('net-way'),
              ok: _way == null || _way == _CloudWay.untested ? null : _way == _CloudWay.direct || _way == _CloudWay.viaBox,
              text: switch (_way) {
                null => s.netWayChecking,
                _CloudWay.direct => s.netWayDirect,
                _CloudWay.viaBox => s.netWayBox,
                _CloudWay.oldCloud => s.webOldTitle,
                _CloudWay.boxCannot => s.netCloudDown,
                _CloudWay.boxClock => s.errcBoxClockWrong,
                _CloudWay.notLinked => s.kimpNoCloudTitle,
                _CloudWay.untested => s.netWayUntested,
                _CloudWay.none => ref.watch(webPageProvider) ? s.webBlockedBody : s.netWayNone,
              },
            ),
          _Row(
            key: const ValueKey('net-last'),
            ok: last != null,
            text: last == null
                ? s.netNeverSynced
                : s.netLastSync(whenWords(deps.toLocal(last), today: deps.toLocal(deps.now()), lang: appLangOfS(s))),
          ),
          const SizedBox(height: 12),
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: TextButton(
              onPressed: () {
                setState(() {
                  _boxUp = null;
                  _way = null;
                });
                _check();
              },
              child: Text(s.errRetry),
            ),
          ),
        ],
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({super.key, required this.ok, required this.text});

  /// True green tick, false red cross, null grey (unknown / not applicable).
  final bool? ok;
  final String text;

  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: EdgeInsets.zero,
    leading: Icon(
      ok == null ? Icons.remove_circle_outline_rounded : (ok! ? Icons.check_circle_outline_rounded : Icons.cancel_outlined),
      color: ok == null ? SurauColors.muted : (ok! ? SurauColors.teal : SurauColors.danger),
    ),
    title: Text(text),
  );
}
