// The chip and the notices name the sound that is really on air: the engine's own state of the chosen microphone
// ("lost" while the camera sound carries the broadcast, "ok" again once the microphone delivers) decides it.

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/live/live_source.dart';
import 'package:surau_app/features/live/publisher.dart';
import 'package:surau_app/features/shell/live_camera_gateway.dart';

void main() {
  const mic = LiveAudioMix(
    camera: AudioSourceMix(enabled: false, volume: 100),
    deviceMic: AudioSourceMix(enabled: true, volume: 100),
    boxInput: AudioSourceMix(enabled: false, volume: 100),
  );
  const state = LiveSourceState(mix: mic, video: VideoSourceKind.external);

  Map<String, LiveRowInfo> rows(String micState) => {
    idDeviceMic: LiveRowInfo(state: micState),
    idCamera: const LiveRowInfo(),
  };

  test('the camera sound is named while the engine says the microphone is lost, the microphone again when it is back', () {
    expect(soundOnAir(state, rows('ok')), idDeviceMic);
    expect(soundOnAir(state, rows('lost')), idCamera);
    expect(soundOnAir(state, rows('ok')), idDeviceMic);
  });

  test('a lost microphone with no camera sound to fall back to stays the chosen one', () {
    final lostCamera = {idDeviceMic: const LiveRowInfo(state: 'lost'), idCamera: const LiveRowInfo(state: 'lost')};
    expect(soundOnAir(state, lostCamera), idDeviceMic);
  });
}
