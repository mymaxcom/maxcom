// The frame of the import's screens and the way into the cloud. The page (title, Back, target card) is drawn at once;
// the body waits for the cloud door (see cloud_door.dart): while it opens (and the cloud wakes) the wait view with its
// clock; `needsPin` asks for the PIN on a sheet; `notLinked` and `offline` have their own views. Only when the door is
// open does [builder] draw the screen, with the repository that talks to the cloud.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/providers.dart';
import '../../app/shell.dart';
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../shell/permissions.dart';
import '../unlock/unlock_flow.dart';
import 'cloud_door.dart';
import 'ki_common.dart';
import 'no_cloud_view.dart';
import 'pin_sheet.dart';
import 'providers.dart';
import 'repository.dart';
import 'wait_view.dart';

typedef KiBodyBuilder = List<Widget> Function(BuildContext context, KuliahImportRepository repo);

class KiDoorGate extends ConsumerStatefulWidget {
  const KiDoorGate({super.key, required this.step, required this.builder});

  /// The step (0 based) the stepper shows once the door is open.
  final int step;
  final KiBodyBuilder builder;

  @override
  ConsumerState<KiDoorGate> createState() => _KiDoorGateState();
}

enum _Phase { opening, pin, noCloud, offline, ready }

class _KiDoorGateState extends ConsumerState<KiDoorGate> {
  _Phase _phase = _Phase.opening;
  int? _waking;
  StreamSubscription<int>? _stream;

  @override
  void initState() {
    super.initState();
    _open();
  }

  @override
  void dispose() {
    _stream?.cancel();
    super.dispose();
  }

  Future<void> _open() async {
    if (!mounted) return;
    setState(() {
      _phase = _Phase.opening;
      _waking = null;
    });
    final door = ref.read(kuliahCloudDoorProvider);
    if (door == null) {
      setState(() => _phase = _Phase.offline);
      return;
    }
    unawaited(_stream?.cancel());
    _stream = door.wakingSeconds.listen((v) {
      if (mounted && _phase == _Phase.opening) setState(() => _waking = v);
    });
    KiDoor result;
    try {
      result = await door.open();
    } on Object {
      result = KiDoor.offline;
    }
    if (!mounted) return;
    switch (result) {
      case KiDoor.ready:
        setState(() => _phase = _Phase.ready);
      case KiDoor.notLinked:
        setState(() => _phase = _Phase.noCloud);
      case KiDoor.offline:
        setState(() => _phase = _Phase.offline);
      case KiDoor.needsPin:
        setState(() => _phase = _Phase.pin);
        await _askPin();
    }
  }

  Future<void> _askPin() async {
    final door = ref.read(kuliahCloudDoorProvider);
    if (door == null || !mounted) return;
    var unreachable = false;
    await showKiPinSheet(
      context,
      submit: (pin) async {
        try {
          await door.openWithPin(pin);
          return null;
        } on UnlockWrongPin {
          return 'wrong_pin';
        } on UnlockLocked {
          return 'locked';
        } on UnlockTooMany {
          return 'locked';
        } on Object {
          unreachable = true;
          return null;
        }
      },
    );
    if (!mounted) return;
    if (door.isOpen) {
      setState(() => _phase = _Phase.ready);
    } else if (unreachable) {
      setState(() => _phase = _Phase.offline);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final repo = ref.watch(kuliahImportRepositoryProvider);
    final isAdmin = canSee(ref.watch(rolesProvider), 'settings:write');
    final head = <Widget>[const KiTargetCard(), const SizedBox(height: 12)];
    final List<Widget> body;
    switch (_phase) {
      case _Phase.opening:
        body = [
          const KiSteps(1),
          const SizedBox(height: 12),
          KiWaitView.cloud(seconds: _waking, onClose: () => context.go(kiListPath)),
        ];
      case _Phase.pin:
        body = [
          KiStateHeader(icon: Icons.lock_outline_rounded, title: s.kimpPinTitle, body: s.kimpPinBody),
          FilledButton(key: const ValueKey('kimp-pin-again'), onPressed: _askPin, child: Text(s.actionContinue)),
          const SizedBox(height: 12),
          const KiAddOneButton(),
        ];
      case _Phase.noCloud:
        body = [KiNoCloudView(isAdmin: isAdmin)];
      case _Phase.offline:
        body = [KiOfflineView(onRetry: _open)];
      case _Phase.ready:
        body = repo == null
            ? [KiOfflineView(onRetry: _open)]
            : [KiSteps(widget.step), const SizedBox(height: 12), ...widget.builder(context, repo)];
    }
    return ShellPage(
      title: s.kimpTitle,
      backTo: kiListPath,
      body: SurauTheme.page(children: [...head, ...body]),
    );
  }
}
