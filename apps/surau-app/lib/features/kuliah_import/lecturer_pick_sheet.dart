// "Pilih penceramah lain": every lecturer already stored, searchable, one tap to choose.

import 'package:flutter/material.dart';

import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import 'review_controller.dart';
import 'row_tile.dart';

/// The id of the chosen stored lecturer, or null when the member backs out.
Future<String?> showKiLecturerPicker(BuildContext context, Iterable<KiStoredLecturer> lecturers) {
  final all = lecturers.toList()..sort((a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase()));
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (context) => _Picker(all),
  );
}

class _Picker extends StatefulWidget {
  const _Picker(this.all);

  final List<KiStoredLecturer> all;

  @override
  State<_Picker> createState() => _PickerState();
}

class _PickerState extends State<_Picker> {
  String _q = '';

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final q = _q.trim().toLowerCase();
    final list = [
      for (final l in widget.all)
        if (q.isEmpty || l.name.toLowerCase().contains(q)) l,
    ];
    return SafeArea(
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.7,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
              child: TextField(
                key: const ValueKey('kimp-pick-search'),
                decoration: InputDecoration(
                  labelText: s.kimpEditLecturer,
                  prefixIcon: const Icon(Icons.search_rounded),
                  isDense: true,
                ),
                onChanged: (v) => setState(() => _q = v),
              ),
            ),
            Expanded(
              child: ListView.builder(
                itemCount: list.length,
                itemBuilder: (context, i) {
                  final l = list[i];
                  return ListTile(
                    key: ValueKey('kimp-pick-${l.id}'),
                    leading: KiAvatar(l.name, size: 36),
                    title: Text(l.name),
                    minTileHeight: SurauTheme.minTapSize,
                    onTap: () => Navigator.of(context).pop(l.id),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}
