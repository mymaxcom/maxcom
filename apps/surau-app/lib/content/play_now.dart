// "Main sekarang": shows one Video item on the TV at once (box feature `videoPlayNow`,
// `POST /api/content/video/<id>/play-now`). The box refuses in prayer phases (409 `prayer_phase`)
// and while a live is on the TV (409 `live_running`); the refusal is shown in plain words.
//
// The same button stops the video while it plays (box feature `videoPlayNowStop`).
//
// There is no cloud relay for content actions: the button works only when the app talks to the
// box on the surau Wi-Fi, and only for a box that lists `videoPlayNow`. Through the cloud it stays,
// greyed, with the words "Perlukan rangkaian surau", so it does not vanish without a reason (O4).

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../app/providers.dart';
import '../features/common/error_text.dart';
import '../l10n/generated/s.dart';
import 'editors/content_form.dart' show contentPath;

const String videoPlayNowFeature = 'videoPlayNow';

/// True when the button is offered: the box lists the feature (an unknown or older box does not), and the
/// session is the box's own, not the cloud's.
final playNowAvailableProvider = Provider<bool>((ref) {
  if (ref.watch(isCloudGatewayProvider)) return false;
  final h = ref.watch(healthProvider).value?.value;
  return h != null && h.supports(videoPlayNowFeature);
});

const String videoPlayNowStopFeature = 'videoPlayNowStop';

/// True when the box can say what plays and stop it (same session rule as [playNowAvailableProvider]).
final playNowStopAvailableProvider = Provider<bool>((ref) {
  if (!ref.watch(playNowAvailableProvider)) return false;
  return ref.watch(healthProvider).value?.value.supports(videoPlayNowStopFeature) ?? false;
});

/// How often the state is asked again while a list or editor is open (another phone may start or stop a video).
const Duration kPlayingRefresh = Duration(seconds: 10);

/// What the box last said, kept while a screen asks: a missed answer must not turn "Hentikan" back into play.
class _LastSaid {
  String? id;
}

final _lastSaidProvider = Provider.autoDispose<_LastSaid>((ref) {
  ref.watch(gatewayProvider);
  return _LastSaid();
});

/// The id of the video "Mainkan sekarang" has on the TV, or null. Asked when a list or editor opens, when the box's
/// data changes, and every [kPlayingRefresh] while that screen is open and the app is in front (there is no event
/// stream to the app).
final playingOnTvProvider = FutureProvider.autoDispose<String?>((ref) async {
  ref.watch(dataVersionProvider);
  final gateway = ref.watch(gatewayProvider);
  if (gateway == null || !ref.watch(playNowStopAvailableProvider)) return null;
  Timer? timer;
  var covered = false;
  void schedule() {
    timer?.cancel();
    timer = Timer(kPlayingRefresh, () {
      final life = WidgetsBinding.instance.lifecycleState;
      if (life != null && life != AppLifecycleState.resumed) return schedule();
      ref.invalidateSelf();
    });
  }

  // a screen that is covered or gone is not polled for
  ref.onCancel(() {
    covered = true;
    timer?.cancel();
  });
  ref.onResume(() {
    covered = false;
    schedule();
  });
  ref.onDispose(() => timer?.cancel());
  final last = ref.watch(_lastSaidProvider);
  try {
    final read = await gateway.get('/api/content/play-now');
    // a stored answer says nothing about the TV now
    if (!read.stale) {
      final playing = read.value['playing'];
      last.id = playing is Map && playing['itemId'] is String ? playing['itemId'] as String : null;
    }
  } catch (_) {
    // the box did not answer: asked again at the next turn
  }
  if (ref.mounted && !covered) schedule();
  return last.id;
});

/// "Sedang dimainkan di TV" on the row of the video that is playing.
class PlayingOnTvLabel extends ConsumerWidget {
  const PlayingOnTvLabel({super.key, required this.itemId});

  final String itemId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (ref.watch(playingOnTvProvider).value != itemId) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 3),
      child: Text(
        S.of(context).videoPlayingOnTv,
        key: ValueKey('playing-$itemId'),
        style: Theme.of(context).textTheme.bodyMedium!.copyWith(color: Theme.of(context).colorScheme.error),
      ),
    );
  }
}

class PlayNowButton extends ConsumerStatefulWidget {
  const PlayNowButton({super.key, required this.itemId, this.compact = false});

  final String itemId;

  /// An icon button for a list row; the editor shows the full button.
  final bool compact;

  @override
  ConsumerState<PlayNowButton> createState() => _PlayNowButtonState();
}

class _PlayNowButtonState extends ConsumerState<PlayNowButton> {
  bool _busy = false;

  Future<void> _go() async {
    final s = S.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final gateway = ref.read(gatewayProvider);
    if (gateway == null || _busy) return;
    setState(() => _busy = true);
    String say;
    try {
      await gateway.post('${contentPath('video')}/${widget.itemId}/play-now', const <String, dynamic>{});
      say = s.videoPlayNowDone;
    } catch (e) {
      say = errorText(s, e);
    }
    if (mounted) {
      setState(() => _busy = false);
      ref.invalidate(playingOnTvProvider);
    }
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(say)));
  }

  Future<void> _stop() async {
    final s = S.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final gateway = ref.read(gatewayProvider);
    if (gateway == null || _busy) return;
    setState(() => _busy = true);
    try {
      await gateway.post('${contentPath('video')}/${widget.itemId}/play-now/stop', const <String, dynamic>{});
    } catch (e) {
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(errorText(s, e))));
    }
    if (mounted) {
      setState(() => _busy = false);
      ref.invalidate(playingOnTvProvider);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    if (ref.watch(isCloudGatewayProvider)) {
      if (widget.compact) {
        return IconButton(
          key: ValueKey('play-now-${widget.itemId}'),
          tooltip: '${s.videoPlayNow}: ${s.devicesNeedLan}',
          icon: const Icon(Icons.play_circle_outline_rounded),
          onPressed: null,
        );
      }
      return Padding(
        padding: const EdgeInsets.only(top: 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            OutlinedButton.icon(
              key: const ValueKey('video-play-now'),
              onPressed: null,
              icon: const Icon(Icons.play_circle_outline_rounded),
              label: Text(s.videoPlayNow),
            ),
            const SizedBox(height: 4),
            Text(s.devicesNeedLan, key: const ValueKey('play-now-needs-surau'), style: Theme.of(context).textTheme.bodySmall),
          ],
        ),
      );
    }
    if (!ref.watch(playNowAvailableProvider)) return const SizedBox.shrink();
    final playing = ref.watch(playingOnTvProvider).value == widget.itemId;
    final red = Theme.of(context).colorScheme.error;
    final icon = Icon(playing ? Icons.stop_circle_outlined : Icons.play_circle_outline_rounded);
    final label = playing ? s.videoStop : s.videoPlayNow;
    final press = _busy ? null : (playing ? _stop : _go);
    if (widget.compact) {
      return IconButton(
        key: ValueKey('play-now-${widget.itemId}'),
        tooltip: label,
        color: playing ? red : null,
        icon: icon,
        onPressed: press,
      );
    }
    // the gap above belongs to the button: a box without the feature leaves the editor exactly as it was
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: OutlinedButton.icon(
        key: const ValueKey('video-play-now'),
        onPressed: press,
        style: playing ? OutlinedButton.styleFrom(foregroundColor: red) : null,
        icon: icon,
        label: Text(label),
      ),
    );
  }
}
