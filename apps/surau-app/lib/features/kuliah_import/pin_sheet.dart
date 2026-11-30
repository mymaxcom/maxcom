// "Masukkan PIN": the sheet that asks for the app PIN once more before the first call to the cloud, when the app lock is
// on and no PIN is in memory. The PIN goes into the one cloud sign-in that [KiPinSubmit] makes and is dropped with the
// sheet; a refusal is worded under the field and the sheet stays open.

import 'package:flutter/material.dart';

import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../../screens/widgets/pieces.dart' show PinField;
import '../enrol/pin_policy.dart' show pinLength;
import '../link/link_text.dart' show linkCodeText;

/// Runs the sign-in with the typed PIN; returns the refusal code to word under the field (`wrong_pin`, `locked`), or
/// null when it worked (the sheet closes).
typedef KiPinSubmit = Future<String?> Function(String pin);

Future<void> showKiPinSheet(BuildContext context, {required KiPinSubmit submit}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (context) => _PinSheet(submit: submit),
  );
}

class _PinSheet extends StatefulWidget {
  const _PinSheet({required this.submit});

  final KiPinSubmit submit;

  @override
  State<_PinSheet> createState() => _PinSheetState();
}

class _PinSheetState extends State<_PinSheet> {
  final _pin = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _pin.dispose();
    super.dispose();
  }

  Future<void> _go() async {
    if (_busy || _pin.text.length != pinLength) return;
    final typed = _pin.text;
    setState(() {
      _busy = true;
      _error = null;
    });
    final code = await widget.submit(typed);
    if (!mounted) return;
    if (code == null) {
      Navigator.of(context).pop();
      return;
    }
    _pin.clear();
    setState(() {
      _busy = false;
      _error = code;
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    return Padding(
      key: const ValueKey('kimp-pin-sheet'),
      padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(s.kimpPinTitle, style: text.titleLarge),
          const SizedBox(height: 8),
          Text(s.kimpPinBody, style: text.bodyMedium!.copyWith(color: SurauColors.muted)),
          const SizedBox(height: 16),
          PinField(
            key: const ValueKey('kimp-pin-field'),
            controller: _pin,
            label: s.linkPinLabel,
            autofocus: true,
            errorText: _error == null ? null : linkCodeText(s, _error!),
            onChanged: (_) => setState(() => _error = null),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  key: const ValueKey('kimp-pin-cancel'),
                  onPressed: _busy ? null : () => Navigator.of(context).pop(),
                  child: Text(s.actionCancel),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: FilledButton(
                  key: const ValueKey('kimp-pin-go'),
                  onPressed: _busy || _pin.text.length != pinLength ? null : _go,
                  child: Text(s.actionContinue),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
