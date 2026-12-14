// "Protokol rangkaian" of the saved camera: `liveCamera.transport` (auto, tcp, udp). The label, the help and the choices
// are the ones of the old Kamera luaran card's advanced part. The change is saved at once by the page; when the save
// fails the shown choice goes back to what was stored.

import 'package:flutter/material.dart';

import '../../labels.dart';
import '../../labels_cam.dart';
import '../../settings_form.dart' show ChoiceField;

class TransportCard extends StatefulWidget {
  const TransportCard({super.key, required this.value, required this.readOnly, required this.onSave});

  /// `auto`, `tcp` or `udp`.
  final String value;
  final bool readOnly;

  /// Saves the choice; false when it was not saved.
  final Future<bool> Function(String value) onSave;

  @override
  State<TransportCard> createState() => _TransportCardState();
}

class _TransportCardState extends State<TransportCard> {
  late String _value = widget.value;

  Future<void> _change(String v) async {
    final before = _value;
    setState(() => _value = v);
    final ok = await widget.onSave(v);
    if (!ok && mounted) setState(() => _value = before);
  }

  @override
  Widget build(BuildContext context) {
    final lang = appLangOf(context);
    // A section of the source form (no card of its own), just above "Uji sambungan", which tries the chosen protocol.
    return Padding(
      key: const ValueKey('camera-transport-card'),
      // ChoiceField carries the section's own 20 px sides
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: ChoiceField(
        path: 'transport',
        name: 'transport',
        label: settingLabel('transport', lang),
        value: _value,
        choices: const ['auto', 'tcp', 'udp'],
        help: cameraTransportHelp(lang),
        readOnly: widget.readOnly,
        onChanged: _change,
      ),
    );
  }
}
