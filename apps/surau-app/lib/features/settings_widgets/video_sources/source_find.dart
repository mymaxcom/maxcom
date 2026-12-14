// "Tambah sumber" starts here (package N5, design c7): MAXCOM searches the surau network at once and lists the cameras it
// found by their own name; one tap, the camera's login, and the address is filled in on the camera form. "Tidak jumpa
// kamera anda?" opens the choice of kind that used to be the first step. The login is typed here, sent once to the box and
// never kept: the field of the form shows the address masked. The search needs the surau's own network, so a cloud session
// never gets here (the page goes straight to the kind choice).

import 'dart:async' show unawaited;

import 'package:flutter/material.dart';

import '../../../app/app_lang.dart';
import '../../../app/theme.dart';
import '../../labels.dart';
import '../../labels_cam.dart';
import '../../labels_src.dart';
import '../../shell/live_camera_gateway.dart' show DiscoveredCamera;
import 'camera_control.dart' show CameraSourceController;
import 'source_widgets.dart';
import 'sources_controller.dart';

/// A camera found and logged in: the form of a new camera is opened with [name] and the address held in [cam].
typedef CameraFound = Future<void> Function(CameraSourceController cam, String name);

class SourceFind extends StatefulWidget {
  const SourceFind({super.key, required this.controller, required this.onFound, required this.onLaptop, required this.onManual});

  final SourcesController controller;
  final CameraFound onFound;

  /// "Laptop atau komputer": a first-level choice next to the found cameras; the laptop form opens at once.
  final VoidCallback onLaptop;

  /// "Tidak jumpa kamera anda?": the kind choice.
  final VoidCallback onManual;

  @override
  State<SourceFind> createState() => _SourceFindState();
}

class _SourceFindState extends State<SourceFind> {
  late CameraSourceController _cam = _make();
  final TextEditingController _user = TextEditingController();
  final TextEditingController _pass = TextEditingController();
  DiscoveredCamera? _picked;
  bool _show = false;
  bool _handedOver = false;

  CameraSourceController _make() => CameraSourceController(
    widget.controller.gateway,
    viaCloud: () => widget.controller.viaCloud,
    liveUsesCamera: widget.controller.liveUsesCamera,
  )..addListener(_changed);

  @override
  void initState() {
    super.initState();
    unawaited(_cam.discover());
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _user.dispose();
    _pass.dispose();
    if (!_handedOver) _cam.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final cam = _picked;
    if (cam == null) return;
    final err = await _cam.fillFrom(cam, _user.text.trim(), _pass.text);
    // the login box is emptied whatever the answer: it is not kept here
    _pass.clear();
    if (err != null || !mounted) return;
    final name = cam.name.trim().isEmpty ? cameraDiscoverNoName(appLangOf(context)) : cam.name.trim();
    _handedOver = true;
    final handed = _cam;
    await widget.onFound(handed, name);
    // back from the form without saving: the search starts again on a new controller (the form disposed the old one)
    if (!mounted) return;
    setState(() {
      _handedOver = false;
      _cam = _make();
      _picked = null;
      _user.clear();
    });
    unawaited(_cam.discover());
  }

  @override
  Widget build(BuildContext context) {
    _cam.lang = appLangOf(context);
    final l = appLangOf(context);
    final text = Theme.of(context).textTheme;
    final help = text.bodySmall!.copyWith(color: SurauColors.muted);
    final c = _cam;
    final picked = _picked;
    return Column(
      key: const ValueKey('src-find'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 0, 4, 12),
          child: Text(cameraDiscoverTitle(l), style: text.headlineSmall),
        ),
        Card(
          clipBehavior: Clip.antiAlias,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: picked == null ? _list(context, c, text, help, l) : _login(context, c, picked, text, help, l),
          ),
        ),
        const SizedBox(height: 16),
        Card(
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: const ValueKey('src-find-laptop'),
            onTap: c.filling ? null : widget.onLaptop,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
              child: Row(
                children: [
                  const Icon(Icons.laptop_mac_outlined),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(srcKindLaptop(l), style: text.titleMedium),
                        const SizedBox(height: 2),
                        Text(srcKindLaptopSub(l), style: help),
                      ],
                    ),
                  ),
                  const Icon(Icons.chevron_right_rounded),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 16),
        Card(
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: const ValueKey('src-find-manual'),
            onTap: c.filling ? null : widget.onManual,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
              child: Row(
                children: [
                  const Icon(Icons.edit_outlined),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(srcFindManual(l), style: text.titleMedium),
                        const SizedBox(height: 2),
                        Text(srcFindManualSub(l), style: help),
                      ],
                    ),
                  ),
                  const Icon(Icons.chevron_right_rounded),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 16),
      ],
    );
  }

  Widget _list(BuildContext context, CameraSourceController c, TextTheme text, TextStyle help, AppLang l) {
    final list = c.found;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (c.discovering) ...[
          const LinearProgressIndicator(minHeight: 2),
          const SizedBox(height: 10),
          Text(cameraDiscoverSearching(l), key: const ValueKey('camera-discover-searching'), style: help),
        ] else if (c.discoverError != null)
          SourceLine(c.discoverError!, bad: true, key: const ValueKey('camera-discover-error'))
        else if (list != null && list.isEmpty) ...[
          Text(cameraDiscoverNone(l), key: const ValueKey('camera-discover-empty'), style: text.titleSmall),
          const SizedBox(height: 6),
          Text(cameraDiscoverNoneHelp(l), style: help),
        ] else if (list != null) ...[
          Text(cameraDiscoverHelp(l), style: help),
          const SizedBox(height: 8),
          for (final cam in list)
            ListTile(
              key: ValueKey('camera-discover-item-${cam.ip}'),
              contentPadding: EdgeInsets.zero,
              minVerticalPadding: 8,
              leading: const Icon(Icons.videocam_outlined),
              title: Text(cam.name.isEmpty ? cameraDiscoverNoName(l) : cam.name),
              subtitle: Text(cam.ip),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () {
                c.fillError = null;
                setState(() => _picked = cam);
              },
            ),
        ],
        const SizedBox(height: 12),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: OutlinedButton(
            key: const ValueKey('camera-discover-again'),
            onPressed: c.discovering ? null : c.discover,
            child: Text(cameraDiscoverAgain(l)),
          ),
        ),
      ],
    );
  }

  Widget _login(BuildContext context, CameraSourceController c, DiscoveredCamera cam, TextTheme text, TextStyle help, AppLang l) {
    return Column(
      key: const ValueKey('camera-login-sheet'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(cameraLoginTitle(l), style: text.titleMedium),
        const SizedBox(height: 4),
        Text('${cam.name.isEmpty ? cameraDiscoverNoName(l) : cam.name} · ${cam.ip}', style: help),
        const SizedBox(height: 12),
        Text(cameraLoginHelp(l), style: help),
        const SizedBox(height: 12),
        Text(cameraUserLabel(l), style: text.titleSmall),
        const SizedBox(height: 8),
        TextField(
          key: const ValueKey('camera-login-user'),
          controller: _user,
          enabled: !c.filling,
          autocorrect: false,
          enableSuggestions: false,
          autofillHints: const [],
        ),
        const SizedBox(height: 12),
        Text(cameraPassLabel(l), style: text.titleSmall),
        const SizedBox(height: 8),
        TextField(
          key: const ValueKey('camera-login-pass'),
          controller: _pass,
          enabled: !c.filling,
          obscureText: !_show,
          autocorrect: false,
          enableSuggestions: false,
          autofillHints: const [],
          decoration: InputDecoration(
            suffixIcon: IconButton(
              key: const ValueKey('camera-login-toggle'),
              tooltip: _show ? cameraPassHide(l) : cameraPassShow(l),
              onPressed: () => setState(() => _show = !_show),
              icon: Icon(_show ? Icons.visibility_off_rounded : Icons.visibility_rounded),
            ),
          ),
        ),
        if (c.fillError != null) ...[
          const SizedBox(height: 12),
          SourceLine(c.fillError!, bad: true, key: const ValueKey('camera-login-error')),
        ],
        if (c.filling) ...[
          const SizedBox(height: 12),
          const LinearProgressIndicator(minHeight: 2),
          const SizedBox(height: 6),
          Text(cameraLoginFilling(l), style: help),
        ],
        const SizedBox(height: 16),
        Row(
          children: [
            TextButton(
              key: const ValueKey('camera-login-back'),
              onPressed: c.filling ? null : () => setState(() => _picked = null),
              child: Text(cameraLoginBack(l)),
            ),
            const Spacer(),
            FilledButton(
              key: const ValueKey('camera-login-fill'),
              onPressed: c.filling ? null : _submit,
              child: Text(cameraLoginFill(l)),
            ),
          ],
        ),
      ],
    );
  }
}
