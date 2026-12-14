// "Kecerahan gambar" (B7): `liveCamera.brightness`, the picture brightness of EVERY live (the phone's own camera and the
// external one). One card shared by the Kamera luaran card (older boxes) and the Sumber video page (boxes with saved
// sources), so the label, the help, the choices and the read-only rule are the same on both.

import 'package:flutter/material.dart';

import '../labels.dart';
import '../labels_cam.dart';
import '../settings_form.dart' show ChoiceField;

class BrightnessCard extends StatelessWidget {
  const BrightnessCard({super.key, required this.value, required this.readOnly, required this.onChanged});

  /// `auto`, `normal`, `bright` or `brighter`.
  final String value;
  final bool readOnly;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Card(
        key: const ValueKey('camera-brightness-card'),
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(20, 16, 20, 8),
          child: ChoiceField(
            path: 'brightness',
            name: 'brightness',
            label: settingLabel('brightness', lang),
            value: value,
            choices: const ['auto', 'normal', 'bright', 'brighter'],
            help: cameraBrightnessHelp(lang),
            readOnly: readOnly,
            onChanged: onChanged,
          ),
        ),
      ),
    );
  }
}
