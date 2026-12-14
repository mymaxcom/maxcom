// Mockups 2B (camera on the network), 2G (test failed), 2C (find on the network) and the camera half of 1C: a source the
// box pulls from, an RTSP camera or an SRT address. New or saved. The login and password of an RTSP camera are typed
// here and sent once; the box answers the address masked and `hasPassword`, so no password is kept in this form after a
// save. Saving is allowed before a test; "Uji sambungan" saves first (the box tests a saved source).

import 'dart:async' show unawaited;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show LengthLimitingTextInputFormatter;

import '../../../app/app_lang.dart';
import '../../../app/theme.dart';
import '../../../screens/widgets/pieces.dart' show toast;
import '../../../l10n/s_lookup.dart' show sFor;
import '../../labels.dart';
import '../../labels_cam.dart';
import '../../labels_src.dart';
import '../../live/camera_url.dart';
import '../../live/source_url.dart';
import '../../shell/live_camera_gateway.dart' show CameraTestOutcome;
import '../../shell/video_sources_gateway.dart';
import 'camera_control.dart' show CameraControlSection, CameraDiscoverySheet, CameraSourceController, cameraDiscoveryFill;
import 'source_form_common.dart';
import 'source_widgets.dart';
import 'sources_controller.dart';

class SourceFormPull extends StatefulWidget {
  const SourceFormPull({super.key, required this.controller, required this.kind, this.existing, this.onDone, this.onChangeKind, this.transport, this.found});

  final SourcesController controller;
  final VideoSourceKind kind;

  /// A saved source being edited; null for a new one.
  final VideoSource? existing;

  /// Called after "Simpan" saved (the page goes back to the list).
  final VoidCallback? onDone;

  /// "Tukar" of a new source: back to the pick.
  final VoidCallback? onChangeKind;

  /// A camera the search found and logged in to: its name and the controller that holds the address filled in (the form takes
  /// it over and disposes it). Only for a new RTSP camera.
  final ({CameraSourceController cam, String name})? found;

  /// The saved camera's network protocol section, shown above "Uji sambungan"; null for every other source.
  final Widget? transport;

  @override
  State<SourceFormPull> createState() => _SourceFormPullState();
}

class _SourceFormPullState extends State<SourceFormPull> {
  late final bool _rtsp = widget.kind == VideoSourceKind.ipCamera;
  late final TextEditingController _name = TextEditingController(text: widget.existing?.name ?? widget.found?.name ?? '');
  late final CameraSourceController _cam = widget.found?.cam ?? CameraSourceController(widget.controller.gateway, viaCloud: () => widget.controller.viaCloud, liveUsesCamera: widget.controller.liveUsesCamera);
  late final TextEditingController _url = _rtsp ? _cam.url : TextEditingController(text: widget.existing?.url ?? '');
  String? _id;
  VideoSource? _saved;
  bool _dirty = false;
  bool _showPassword = false;
  String? _nameError;
  CameraTestOutcome? _outcome;
  bool _testing = false;

  /// The fold "Nama, alamat dan kata laluan" of a saved source (closed until it is opened or has something to say).
  bool _identityOpen = false;

  SourcesController get _c => widget.controller;

  @override
  void initState() {
    super.initState();
    final e = widget.existing;
    _id = e?.id;
    _saved = e;
    if (e != null) {
      if (_rtsp) {
        _cam.url.text = e.url;
        _cam.username.text = e.username ?? '';
      }
      _outcome = e.lastTest;
      if (_rtsp && e.control != null) _cam.bindSource(e.id, e.control!);
    }
    _cam.url.addListener(_touch);
    _cam.username.addListener(_touch);
    _cam.password.addListener(_touch);
    _cam.addListener(_touch);
    if (!_rtsp) _url.addListener(_touch);
    _dirty = false;
  }

  void _touch() {
    if (!mounted) return;
    setState(() => _dirty = true);
  }

  @override
  void dispose() {
    _name.dispose();
    _cam.dispose();
    if (!_rtsp) _url.dispose();
    super.dispose();
  }

  String get _address => _rtsp ? _cam.addressForBox.trim() : _url.text.trim();

  String? get _reason => _rtsp ? cameraAddressReason(_address) : srtAddressReason(_address);

  /// The live error under the address: nothing while the first letters of the scheme are being typed.
  String? _addressError(BuildContext context) {
    final t = _address;
    final prefix = _rtsp ? 'rtsp://' : 'srt://';
    if (t.isEmpty || prefix.startsWith(t)) return null;
    final r = _reason;
    if (r == null) return null;
    final l = appLangOf(context);
    return _rtsp ? (cameraReasonText(sFor(l), r) ?? sFor(l).errcBadAddress) : srtReasonText(sFor(l), l, r);
  }

  bool get _canSave => _name.text.trim().isNotEmpty && _address.isNotEmpty && _reason == null && !_c.busy;

  Map<String, Object?> _body() {
    final user = _cam.username.text.trim();
    final pass = _cam.password.text;
    return videoSourceBody(
      name: _name.text.trim(),
      kind: widget.kind,
      type: _rtsp ? 'rtsp' : 'srt',
      url: _address,
      username: _rtsp && (user.isNotEmpty || (widget.existing?.username ?? '').isNotEmpty) ? user : null,
      password: _rtsp && pass.isNotEmpty ? pass : null,
    );
  }

  /// Saves; true when the box (or the cloud) took it.
  Future<bool> _save() async {
    if (_c.nameTaken(_name.text, exceptId: _id)) {
      setState(() => _nameError = srcNameTaken(_c.lang));
      return false;
    }
    final body = _body();
    // an edit sends only the kind of the saved source (the box does not change a kind)
    if (_id != null) body..remove('kind')..remove('type');
    final r = await _c.save(id: _id, body: body);
    if (!mounted) return false;
    if (!r.ok) {
      if (_c.error == srcNameTaken(_c.lang)) _nameError = _c.error;
      setState(() {});
      return false;
    }
    final saved = r.saved;
    final scanAfter = saved != null && _rtsp && (_cam.record.control.capability == null || _saved?.url != saved.url);
    setState(() {
      if (saved != null) {
        _id = saved.id;
        _saved = saved;
        if (_rtsp) {
          if (saved.control != null && _cam.sourceId == null) _cam.bindSource(saved.id, saved.control!);
          _cam.password.clear();
          _cam.url.text = saved.url;
          _cam.username.text = saved.username ?? '';
        }
      }
      _dirty = false;
      _nameError = null;
    });
    if (scanAfter && _cam.sourceId != null) unawaited(_cam.scan());
    return true;
  }

  Future<void> _saveAndLeave() async {
    if (!await _save() || !mounted) return;
    toast(context, sFor(_c.lang).settingsSavedShort);
    widget.onDone?.call();
  }

  Future<void> _test() async {
    if (_c.viaCloud) return;
    if ((_id == null || _dirty) && !await _save()) return;
    final id = _id;
    if (id == null || !mounted) return;
    setState(() {
      _testing = true;
      _outcome = null;
    });
    final out = await _c.test(id);
    if (!mounted) return;
    setState(() {
      _testing = false;
      _outcome = out;
      _saved = _c.byId(id) ?? _saved;
    });
  }

  Future<void> _discover() async {
    unawaited(_cam.discover());
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => CameraDiscoverySheet(controller: _cam, fill: cameraDiscoveryFill),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = appLangOf(context);
    _c.lang = l;
    _cam.lang = l;
    final text = Theme.of(context).textTheme;
    final help = text.bodySmall!.copyWith(color: SurauColors.muted);
    final isNew = widget.existing == null && _saved == null;
    final saved = _saved;
    final probe = saved ?? _probeSource();
    final addressError = _addressError(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (saved != null && saved.secretNeeded && _rtsp && saved.hasPassword == false && saved.username != null) ...[
          SourceLine(srcSecretAgain(l), key: const ValueKey('src-secret-needed')),
          const SizedBox(height: 12),
        ],
        Card(
          key: const ValueKey('src-form'),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (isNew) ...[
                SourceKindHeader(kind: widget.kind, protocols: _rtsp ? 'RTSP' : 'SRT', onChange: widget.onChangeKind),
                const Divider(height: 1),
                ..._identity(context, saved, addressError, text, help, l),
                const Divider(height: 1),
                _testSection(context, probe, help, l),
              ] else ...[
                // a saved source, in the order people use it (revision 3, S3): is it working, what the camera allows,
                // and last the name, address and password with the network protocol one level down
                _testSection(context, probe, help, l),
                if (_rtsp && saved != null && _cam.sourceId != null && !_c.viaCloud) ...[
                  const Divider(height: 1),
                  // the same control section as the old card (switch and one-tap profile), saved on this source
                  ListenableBuilder(listenable: _cam, builder: (_, _) => CameraControlSection(controller: _cam)),
                ],
                const Divider(height: 1),
                _IdentityFold(
                  title: _rtsp ? srcIdentityTitle(l) : srcIdentitySrtTitle(l),
                  subtitle: widget.transport != null ? srcIdentityMore(l) : null,
                  open: _identityOpen || _nameError != null || addressError != null,
                  onToggle: () => setState(() => _identityOpen = !_identityOpen),
                  children: _identity(context, saved, addressError, text, help, l),
                ),
              ],
            ],
          ),
        ),
        if (_c.error != null && !_c.deleteFailed) ...[const SizedBox(height: 12), SourceLine(_c.error!, bad: true, key: const ValueKey('src-error'))],
        const SizedBox(height: 16),
        SourceSaveButton(onPressed: _canSave ? _saveAndLeave : null),
        if (isNew) ...[
          const SizedBox(height: 8),
          Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: Text(srcSaveFirstNote(l), style: help)),
        ],
        const SizedBox(height: 16),
      ],
    );
  }

  /// The name, the address (with the search), the login and password of an RTSP camera, and the network protocol of the
  /// saved camera.
  List<Widget> _identity(BuildContext context, VideoSource? saved, String? addressError, TextTheme text, TextStyle help, AppLang l) => [
    SourceNameField(controller: _name, error: _nameError, onChanged: () => setState(() => _nameError = null)),
    const Divider(height: 1),
    sourceSection([
      Text(_rtsp ? cameraUrlLabel(l) : srcSrtAddress(l), style: text.titleSmall),
      const SizedBox(height: 8),
      TextField(
        key: const ValueKey('src-url'),
        controller: _url,
        keyboardType: TextInputType.url,
        autocorrect: false,
        enableSuggestions: false,
        textCapitalization: TextCapitalization.none,
        style: const TextStyle(fontSize: 14.5),
        inputFormatters: [LengthLimitingTextInputFormatter(cameraUrlMax)],
        decoration: InputDecoration(
          hintText: _rtsp ? cameraUrlHint(l) : 'srt://10.168.1.60:9000',
          errorText: addressError,
          errorMaxLines: 3,
        ),
      ),
      const SizedBox(height: 6),
      Text(_rtsp ? cameraUrlHelp(l) : srcKindSrtCameraSub(l), style: help),
      if (_rtsp && !_c.viaCloud) ...[
        const SizedBox(height: 10),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: OutlinedButton.icon(
            key: const ValueKey('src-discover'),
            onPressed: _discover,
            icon: const Icon(Icons.search_rounded),
            label: Text(cameraDiscover(l)),
          ),
        ),
      ],
    ]),
    if (_rtsp) ...[
      const Divider(height: 1),
      sourceSection([
        _Optional(cameraUserLabel(l), text, l),
        const SizedBox(height: 8),
        TextField(
          key: const ValueKey('src-username'),
          controller: _cam.username,
          autocorrect: false,
          enableSuggestions: false,
          autofillHints: const [],
        ),
      ]),
      const Divider(height: 1),
      sourceSection([
        _Optional(cameraPassLabel(l), text, l),
        const SizedBox(height: 8),
        TextField(
          key: const ValueKey('src-password'),
          controller: _cam.password,
          obscureText: !_showPassword,
          autocorrect: false,
          enableSuggestions: false,
          autofillHints: const [],
          decoration: InputDecoration(
            hintText: saved != null && saved.hasPassword ? '•' * 8 : null,
            suffixIcon: IconButton(
              key: const ValueKey('src-password-eye'),
              tooltip: _showPassword ? cameraPassHide(l) : cameraPassShow(l),
              icon: Icon(_showPassword ? Icons.visibility_off_rounded : Icons.visibility_rounded),
              onPressed: () => setState(() => _showPassword = !_showPassword),
            ),
          ),
        ),
        const SizedBox(height: 6),
        Text(saved != null && saved.hasPassword ? cameraPassHelpKept(l) : cameraPassHelpNew(l), style: help),
      ]),
    ],
    if (widget.transport != null) ...[const Divider(height: 1), widget.transport!],
  ];

  /// "Uji sambungan" and what it found.
  Widget _testSection(BuildContext context, VideoSource probe, TextStyle help, AppLang l) => sourceSection(
    _c.viaCloud
        ? [Text(cameraTestSurauOnly(l), key: const ValueKey('src-test-surau-only'), style: help)]
        : [
            OutlinedButton.icon(
              key: const ValueKey('src-test'),
              onPressed: _testing || !_canSave ? null : _test,
              icon: const Icon(Icons.refresh_rounded),
              label: Text(cameraTest(l)),
              style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(52)),
            ),
            if (_testing || _outcome != null) ...[
              const SizedBox(height: 10),
              sourceTestResult(
                context,
                _outcome ?? const CameraTestOutcome(code: 'ok', ok: false, hasAudio: null, codecs: [], transport: null),
                source: probe,
                host: sourceHostOf(_address),
                running: _testing,
              ),
            ],
          ],
  );

  /// A stand-in for a source that is not saved yet, so a test result can say its name.
  VideoSource _probeSource() => VideoSource(
    id: '',
    name: _name.text.trim(),
    kind: widget.kind,
    type: _rtsp ? 'rtsp' : 'srt',
    mode: 'pull',
    enabled: true,
    url: _address,
    username: null,
    hasPassword: false,
    slot: null,
    state: VideoSourceState.unknown,
    lastTest: null,
    control: null,
    secretNeeded: false,
  );
}

/// One level down: the fields that are rarely touched after the source was saved.
class _IdentityFold extends StatelessWidget {
  const _IdentityFold({required this.title, this.subtitle, required this.open, required this.onToggle, required this.children});

  final String title;
  final String? subtitle;
  final bool open;
  final VoidCallback onToggle;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Column(
      key: const ValueKey('src-identity'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        InkWell(
          key: const ValueKey('src-identity-head'),
          onTap: onToggle,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 64),
            child: Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(20, 10, 12, 10),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(title, style: text.titleSmall),
                        if (subtitle != null) Text(subtitle!, style: text.bodySmall!.copyWith(color: SurauColors.muted)),
                      ],
                    ),
                  ),
                  Icon(open ? Icons.expand_less_rounded : Icons.expand_more_rounded, color: SurauColors.teal),
                ],
              ),
            ),
          ),
        ),
        if (open) ...[const Divider(height: 1), ...children],
      ],
    );
  }
}

class _Optional extends StatelessWidget {
  const _Optional(this.label, this.text, this.l);

  final String label;
  final TextTheme text;
  final AppLang l;

  @override
  Widget build(BuildContext context) => Text.rich(
    TextSpan(
      children: [
        TextSpan(text: label, style: text.titleSmall),
        const TextSpan(text: '  '),
        TextSpan(text: cameraOptional(l), style: text.bodySmall!.copyWith(color: SurauColors.muted)),
      ],
    ),
  );
}
