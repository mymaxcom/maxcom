// A publisher with no camera, for widget tests and goldens: it records
// every call and moves through the phases at once; [emit] plays any state
// (a retrying leg, a warning, a long session). Its preview is a still
// drawing of a surau hall so the goldens show a framed picture, not a
// black hole.

import 'dart:async';

import 'package:flutter/material.dart';

import '../../app/theme.dart';
import '../shell/live_camera_gateway.dart' show LiveAudioMix;
import 'lost_card.dart';
import 'publisher.dart';

class FakePublisher implements LivePublisher, LiveSourceControl, LiveBrightnessControl, LiveLostCardControl, LiveScreenKeep, LiveRecordingClaims, LivePictureTrackControl {
  /// The second WHIP of the phone as the small picture: how often it was opened and closed, and whether it is open now.
  int pictureOpens = 0;
  int pictureCloses = 0;
  bool _pictureOpen = false;

  @override
  bool get pictureTrackOpen => _pictureOpen;

  @override
  Future<bool> openPictureTrack() async {
    pictureOpens++;
    return _pictureOpen = true;
  }

  @override
  Future<void> closePictureTrack() async {
    pictureCloses++;
    _pictureOpen = false;
  }

  FakePublisher({PublisherState initial = PublisherState.initial})
    : _state = initial;

  final _controller = StreamController<PublisherState>.broadcast();
  PublisherState _state;

  final List<PublisherConfig> prepared = [];
  final List<PublisherTargets> started = [];
  final List<String> startedYoutube = [];

  /// Every level the controller set, in order.
  final List<String> brightnessLevels = [];
  final List<LostCardInfo> lostCards = [];
  /// Every keep-screen-on call of the controller (F1), in order.
  final List<bool> screenKeeps = [];
  int stops = 0;
  int switches = 0;

  /// The source calls of [LiveSourceControl], in order (a test reads them).
  final List<VideoSourceKind> sourceSwitches = [];
  final List<LiveAudioMix> mixes = [];
  final List<int> avOffsets = [];

  /// What [sessionRecordings] answers (a test sets it; Android names).
  List<String> recordedNames = const [];

  /// What [recordingSessionId] answers (a test sets it; the web's own id).
  @override
  String? recordingSessionId;

  /// When true, [prepare] and [start] keep the given state (a test or
  /// golden set it with [emit]).
  bool frozen = false;

  @override
  Stream<PublisherState> get states => _controller.stream;

  @override
  PublisherState get current => _state;

  void emit(PublisherState s) {
    _state = s;
    _controller.add(s);
  }

  @override
  Future<void> prepare(PublisherConfig c) async {
    prepared.add(c);
    if (frozen) return;
    emit(
      _state.copyWith(
        phase: PublisherPhase.ready,
        recording: RecordingState(on: c.recording),
        portrait: c.portrait ?? false,
      ),
    );
  }

  @override
  Future<void> start(PublisherTargets t) async {
    started.add(t);
    if (frozen) return;
    emit(
      _state.copyWith(
        phase: PublisherPhase.live,
        outputs: PublisherOutputs(
          kiosk: t.outputs.kiosk ? OutputState.up : null,
          youtube: t.outputs.youtube ? OutputState.up : null,
        ),
      ),
    );
  }

  @override
  Future<void> startYoutube(String url) async {
    startedYoutube.add(url);
    if (frozen) return;
    emit(
      _state.copyWith(
        outputs: PublisherOutputs(
          kiosk: _state.outputs.kiosk,
          youtube: OutputState.up,
        ),
      ),
    );
  }

  @override
  Future<void> stop() async {
    stops++;
    if (frozen) return;
    emit(_state.copyWith(phase: PublisherPhase.stopped));
  }

  @override
  Future<List<String>> sessionRecordings() async => recordedNames;

  /// What [pendingRecordings] answers (a test sets it), and every session the controller claimed, in order.
  Map<String, List<String>> pending = const {};
  final List<String> claimed = [];

  @override
  Future<Map<String, List<String>>> pendingRecordings() async => {
    for (final e in pending.entries)
      if (!claimed.contains(e.key)) e.key: e.value,
  };

  @override
  Future<void> claimRecordings(String sessionId) async => claimed.add(sessionId);

  @override
  Future<void> switchCamera() async {
    switches++;
    emit(_state.copyWith(frontCamera: !_state.frontCamera));
  }

  @override
  void setMuted(bool muted) => emit(_state.copyWith(muted: muted));

  @override
  Widget preview(BuildContext context) => const FakeCameraPicture();

  @override
  Future<void> setVideoSource(
    VideoSourceKind kind, {
    ExternalCameraSource? camera,
    LiveAudioMix? mix,
    int avOffsetMs = 0,
  }) async {
    sourceSwitches.add(kind);
    if (mix != null) mixes.add(mix);
    emit(
      _state.copyWith(
        video: kind,
        clearExternal: kind == VideoSourceKind.phone,
      ),
    );
  }

  @override
  Future<void> setAudioMix(LiveAudioMix mix) async => mixes.add(mix);

  @override
  Future<void> setAvOffset(int ms) async => avOffsets.add(ms);

  @override
  Future<void> setBrightness(String level) async => brightnessLevels.add(level);

  @override
  Future<void> setLostCard(LostCardInfo info) async => lostCards.add(info);

  @override
  Future<void> keepScreenOn(bool on) async => screenKeeps.add(on);

  Future<void> dispose() => _controller.close();
}

/// A calm still of the front of a surau hall: the mihrab arch, a lamp and
/// the carpet lines, drawn in the app's teal.
class FakeCameraPicture extends StatelessWidget {
  const FakeCameraPicture({super.key});

  @override
  Widget build(BuildContext context) =>
      CustomPaint(painter: _HallPainter(), child: const SizedBox.expand());
}

class _HallPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final rect = Offset.zero & size;
    canvas.drawRect(
      rect,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFF2F5E57), Color(0xFF1B403B), Color(0xFF0E2B27)],
        ).createShader(rect),
    );
    // Wall panel and the mihrab arch.
    final arch = Path()
      ..moveTo(w * 0.40, h * 0.78)
      ..lineTo(w * 0.40, h * 0.40)
      ..quadraticBezierTo(w * 0.40, h * 0.18, w * 0.50, h * 0.12)
      ..quadraticBezierTo(w * 0.60, h * 0.18, w * 0.60, h * 0.40)
      ..lineTo(w * 0.60, h * 0.78)
      ..close();
    canvas.drawPath(arch, Paint()..color = const Color(0xFF3F7A70));
    canvas.drawPath(
      arch,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = w * 0.006
        ..color = SurauColors.gold.withValues(alpha: 0.55),
    );
    // Lamp glow.
    canvas.drawCircle(
      Offset(w * 0.50, h * 0.30),
      h * 0.16,
      Paint()
        ..shader =
            RadialGradient(
              colors: [
                SurauColors.gold.withValues(alpha: 0.35),
                SurauColors.gold.withValues(alpha: 0),
              ],
            ).createShader(
              Rect.fromCircle(
                center: Offset(w * 0.50, h * 0.30),
                radius: h * 0.16,
              ),
            ),
    );
    // Speaker at the low table: head and shoulders.
    final body = Paint()..color = const Color(0xFF0A221F);
    canvas.drawCircle(Offset(w * 0.50, h * 0.52), h * 0.07, body);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(
          center: Offset(w * 0.50, h * 0.74),
          width: w * 0.20,
          height: h * 0.26,
        ),
        Radius.circular(h * 0.08),
      ),
      body,
    );
    // Carpet rows.
    final carpet = Paint()
      ..color = SurauColors.gold.withValues(alpha: 0.18)
      ..strokeWidth = 1.5;
    for (var i = 0; i < 4; i++) {
      final y = h * (0.82 + i * 0.05);
      canvas.drawLine(Offset(0, y), Offset(w, y), carpet);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// The Android app's publisher in tests: besides the second picture it can open the phone camera as a picture of a live the
/// Box pulls ([LivePhoneCamera]); it records what the controller and the tile ask.
class FakeAndroidPublisher extends FakePublisher implements LivePhoneCamera {
  /// The phone camera as a picture (LivePhoneCamera): the targets the controller gave, and the camera switches.
  final List<String?> pictureTargets = [];
  final List<bool> phoneCameraCalls = [];
  bool _phoneCamera = false;

  @override
  void setPictureTarget(String? srtUrl) => pictureTargets.add(srtUrl);

  @override
  bool get phoneCameraOn => _phoneCamera || _pictureOpen;

  @override
  Future<bool> setPhoneCamera(bool on) async {
    phoneCameraCalls.add(on);
    _phoneCamera = on;
    return true;
  }
}
