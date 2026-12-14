// The saved camera, read-only, for a box that cannot keep several video sources (older than 2026.12.1) and for the first
// camera seen over the cloud (revision 3, S5). The old Kamera luaran card that edited it is gone: the page names the camera,
// its masked address and its last test, and says what to do ("Kemas kini MAXCOM", or change it on the surau's Wi-Fi). The
// address is read as the box answers it, with the password masked; nothing here can be typed or saved.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/app_lang.dart';
import '../../../app/providers.dart';
import '../../../app/shell.dart';
import '../../../app/theme.dart';
import '../../labels_cam.dart' show liveSourceExternalCamera;
import '../../labels_src.dart';
import '../../shell/live_camera_gateway.dart';
import 'camera_control.dart' show maskCameraUrl;
import 'source_widgets.dart';

class LegacyCameraPage extends ConsumerStatefulWidget {
  const LegacyCameraPage({super.key, this.backTo});

  final String? backTo;

  @override
  ConsumerState<LegacyCameraPage> createState() => _LegacyCameraPageState();
}

class _LegacyCameraPageState extends ConsumerState<LegacyCameraPage> {
  LiveCameraRecord? _record;

  @override
  void initState() {
    super.initState();
    _read();
  }

  Future<void> _read() async {
    final g = ref.read(gatewayProvider);
    if (g == null) return;
    try {
      final r = await g.liveCamera();
      if (mounted) setState(() => _record = r);
    } on Object {
      // the box or the cloud does not answer: the page still says what to do
    }
  }

  @override
  Widget build(BuildContext context) {
    final AppLang l = ref.watch(appLangProvider);
    final cloud = ref.watch(isCloudGatewayProvider);
    final text = Theme.of(context).textTheme;
    final stored = ref.watch(settingsProvider).value?.value['liveCamera'];
    final name = stored is Map && stored['name'] is String && (stored['name'] as String).trim().isNotEmpty ? stored['name'] as String : liveSourceExternalCamera(l);
    final record = _record;
    return ShellPage(
      backTo: widget.backTo,
      title: liveSourceExternalCamera(l),
      body: SurauTheme.page(
        children: [
          Card(
            key: const ValueKey('src-legacy'),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.videocam_outlined),
                      const SizedBox(width: 12),
                      Expanded(child: Text(name, style: text.titleMedium)),
                    ],
                  ),
                  const SizedBox(height: 8),
                  if (record != null && record.configured)
                    Text(maskCameraUrl(record.url), key: const ValueKey('src-legacy-address'), style: text.bodyMedium!.copyWith(color: SurauColors.muted))
                  else if (record != null)
                    Text(srcLegacyNone(l), style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          SourceLine(cloud ? srcLegacyCloudBody(l) : srcLegacyOldBody(l)),
          if (!cloud) ...[
            const SizedBox(height: 8),
            Text(srcLegacyUpdate(l), key: const ValueKey('src-legacy-update'), style: text.titleSmall),
          ],
        ],
      ),
    );
  }
}
