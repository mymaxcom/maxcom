// Mockups 2D (laptop sends to MAXCOM), 2E (camera sends to MAXCOM, SRT or RTMP), 2F (test passed), 2H (test failed:
// laptop) and the push half of 1C: a source that sends its picture to the box. The box makes the address and the key
// when the source is saved; they are read once for copying and held in this widget only (never a provider, never a
// log). "Buat kunci baharu" asks first, because the old key stops at once.

import 'package:flutter/material.dart';

import '../../../app/app_lang.dart';
import '../../../app/theme.dart';
import '../../../l10n/s_lookup.dart' show sFor;
import '../../../screens/widgets/pieces.dart' show confirmDialog, toast;
import '../../labels.dart';
import '../../labels_cam.dart' show cameraTest, cameraTestSurauOnly;
import '../../labels_src.dart';
import '../../shell/live_camera_gateway.dart' show CameraTestOutcome;
import '../../shell/video_sources_gateway.dart';
import 'source_form_common.dart';
import 'source_widgets.dart';
import 'sources_controller.dart';

class SourceFormPush extends StatefulWidget {
  const SourceFormPush({super.key, required this.controller, required this.kind, this.existing, this.onDone, this.onChangeKind});

  final SourcesController controller;
  final VideoSourceKind kind;
  final VideoSource? existing;
  final VoidCallback? onDone;
  final VoidCallback? onChangeKind;

  @override
  State<SourceFormPush> createState() => _SourceFormPushState();
}

class _SourceFormPushState extends State<SourceFormPush> {
  late final TextEditingController _name = TextEditingController(text: widget.existing?.name ?? '');
  late String _type = widget.existing?.type ?? (widget.kind == VideoSourceKind.laptop ? 'rtmp' : 'srt');
  String? _id;
  VideoSource? _saved;
  String? _nameError;
  CameraTestOutcome? _outcome;
  bool _testing = false;

  /// What to copy. Held here only; dropped with the page.
  VideoSourceIngest? _ingest;
  bool _ingestOpen = false;
  bool _keyRemade = false;

  SourcesController get _c => widget.controller;

  bool get _laptop => widget.kind == VideoSourceKind.laptop;

  @override
  void initState() {
    super.initState();
    _id = widget.existing?.id;
    _saved = widget.existing;
    _outcome = widget.existing?.lastTest;
  }

  @override
  void dispose() {
    _name.dispose();
    _ingest = null;
    super.dispose();
  }

  bool get _canSave => _name.text.trim().isNotEmpty && !_c.busy;

  Future<bool> _save() async {
    if (_c.nameTaken(_name.text, exceptId: _id)) {
      setState(() => _nameError = srcNameTaken(_c.lang));
      return false;
    }
    final body = _id == null
        ? videoSourceBody(name: _name.text.trim(), kind: widget.kind, type: _type)
        : <String, Object?>{'name': _name.text.trim()};
    final r = await _c.save(id: _id, body: body);
    if (!mounted) return false;
    if (!r.ok) {
      if (_c.error == srcNameTaken(_c.lang)) _nameError = _c.error;
      setState(() {});
      return false;
    }
    final fresh = _id == null;
    setState(() {
      final s = r.saved;
      if (s != null) {
        _id = s.id;
        _saved = s;
      }
      _nameError = null;
    });
    // a new source: show the address and key straight away, so they can be copied before the page is left
    if (fresh && r.saved != null && !_c.viaCloud) await _loadIngest(open: true);
    return true;
  }

  Future<void> _saveButton() async {
    final fresh = _id == null;
    if (!await _save() || !mounted) return;
    toast(context, sFor(_c.lang).settingsSavedShort);
    // a new source stays on the page (the key is on it); the next "Simpan" leaves
    if (!fresh || _c.viaCloud) widget.onDone?.call();
  }

  Future<void> _loadIngest({bool open = true}) async {
    final id = _id;
    if (id == null) return;
    final out = await _c.ingest(id);
    if (!mounted) return;
    setState(() {
      _ingest = out;
      _ingestOpen = open && out != null;
    });
  }

  Future<void> _rotate() async {
    final id = _id;
    if (id == null) return;
    final l = _c.lang;
    final yes = await confirmDialog(context, title: srcNewKey(l), body: srcNewKeyAsk(l), confirm: srcNewKey(l), destructive: true);
    if (!yes || !mounted) return;
    final out = await _c.rotate(id);
    if (!mounted) return;
    setState(() {
      if (out != null) {
        _ingest = out;
        _ingestOpen = true;
        _keyRemade = true;
        _outcome = null;
      }
    });
  }

  Future<void> _test() async {
    if (_c.viaCloud) return;
    if (_id == null && !await _save()) return;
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

  @override
  Widget build(BuildContext context) {
    final l = appLangOf(context);
    _c.lang = l;
    final text = Theme.of(context).textTheme;
    final help = text.bodySmall!.copyWith(color: SurauColors.muted);
    final saved = _saved;
    final isNew = widget.existing == null && saved == null;
    final name = _name.text.trim().isEmpty ? (saved?.name ?? '') : _name.text.trim();
    final probe = saved ?? _probe(name);
    final srt = _type == 'srt';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (saved != null && saved.secretNeeded) ...[
          SourceLine(srcKeyRemade(l), key: const ValueKey('src-secret-needed')),
          const SizedBox(height: 12),
        ],
        Card(
          key: const ValueKey('src-form'),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (isNew) ...[
                SourceKindHeader(
                  kind: widget.kind,
                  protocols: _laptop ? 'RTMP' : 'SRT, RTMP',
                  onChange: widget.onChangeKind,
                ),
                const Divider(height: 1),
              ],
              SourceNameField(controller: _name, error: _nameError, onChanged: () => setState(() => _nameError = null)),
              if (!_laptop) ...[
                const Divider(height: 1),
                sourceSection([
                  Text(srcCameraMenuSays(l), style: text.titleSmall),
                  const SizedBox(height: 10),
                  SegmentedButton<String>(
                    key: const ValueKey('src-type'),
                    showSelectedIcon: false,
                    segments: const [
                      ButtonSegment(value: 'srt', label: Text('SRT')),
                      ButtonSegment(value: 'rtmp', label: Text('RTMP')),
                    ],
                    selected: {_type},
                    // the type of a saved source is not changed (a new key would be needed)
                    onSelectionChanged: _id != null ? null : (v) => setState(() => _type = v.first),
                    // locked after the save, but the chosen one stays plainly chosen (the Kamera luaran card's look)
                    style: ButtonStyle(
                      backgroundColor: WidgetStateProperty.resolveWith(
                        (s) => s.contains(WidgetState.selected) ? SurauColors.tealSoft : null,
                      ),
                      foregroundColor: WidgetStateProperty.resolveWith(
                        (s) => s.contains(WidgetState.selected)
                            ? SurauColors.glass
                            : (s.contains(WidgetState.disabled) ? SurauColors.outline : null),
                      ),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(srcPreferSrt(l), style: help),
                ]),
              ],
              const Divider(height: 1),
              ..._ingestPart(context, l, text, help, saved, srt),
              const Divider(height: 1),
              sourceSection(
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
                            host: '',
                            running: _testing,
                          ),
                          if (_outcome != null && _outcome!.ok && _outcome!.hasAudio != true) ...[
                            const SizedBox(height: 8),
                            Text(srcNoSoundNote(l), key: const ValueKey('src-no-sound-note'), style: help),
                          ],
                        ],
                      ],
              ),
            ],
          ),
        ),
        if (_keyRemade) ...[const SizedBox(height: 12), SourceLine(srcKeyRemade(l), key: const ValueKey('src-key-remade'))],
        if (_c.error != null && !_c.deleteFailed) ...[const SizedBox(height: 12), SourceLine(_c.error!, bad: true, key: const ValueKey('src-error'))],
        const SizedBox(height: 12),
        SourceLine(srcFirewallNote(l), key: const ValueKey('src-firewall-note')),
        const SizedBox(height: 16),
        SourceSaveButton(onPressed: _canSave ? _saveButton : null),
        const SizedBox(height: 16),
      ],
    );
  }

  List<Widget> _ingestPart(BuildContext context, AppLang l, TextTheme text, TextStyle help, VideoSource? saved, bool srt) {
    final name = _name.text.trim().isEmpty ? (saved?.name ?? '') : _name.text.trim();
    if (_id == null) {
      return [
        sourceSection([
          Text(srcStepCopyAddress(l), style: text.titleSmall),
          const SizedBox(height: 6),
          Text(srcSavedFirst(l), key: const ValueKey('src-save-first'), style: help),
        ]),
      ];
    }
    if (_c.viaCloud) {
      return [sourceSection([Text(srcKeyOnlyAtSurau(l), key: const ValueKey('src-key-surau-only'), style: help)])];
    }
    final ing = _ingest;
    if (!_ingestOpen || ing == null) {
      return [
        InkWell(
          key: const ValueKey('src-show-key'),
          onTap: _c.busy ? null : () => _loadIngest(),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 56),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Row(
                children: [
                  const Icon(Icons.copy_rounded, color: SurauColors.teal),
                  const SizedBox(width: 12),
                  Expanded(child: Text(srcShowAddressKey(l), style: text.titleSmall)),
                  const Icon(Icons.chevron_right_rounded, color: SurauColors.muted),
                ],
              ),
            ),
          ),
        ),
      ];
    }
    final startTitle = _laptop ? srcStepStartLaptop(l) : srcStepStartCamera(l);
    final waiting = _saved?.state == VideoSourceState.ready
        ? null
        : (_laptop ? srcWaitingLaptopPicture(l) : srcWaitingCameraPicture(l));
    final rtmp = ing.type == 'rtmp';
    return [
      if (rtmp) ...[
        SourceStep(
          n: 1,
          title: srcStepCopyAddress(l),
          children: [CopyRow(label: null, value: ing.address, keyName: 'src-copy-address')],
        ),
        const Divider(height: 1),
        SourceStep(
          n: 2,
          title: srcStepCopyKey(l),
          children: [
            CopyRow(label: null, value: ing.streamKey ?? '', keyName: 'src-copy-key'),
            const SizedBox(height: 8),
            Text(srcKeyNote(l, name), style: help),
          ],
        ),
      ] else
        SourceStep(
          n: 1,
          title: srcStepCopyIntoCamera(l),
          children: [
            CopyRow(label: srcAddress(l), value: ing.address, keyName: 'src-copy-address'),
            const SizedBox(height: 12),
            CopyRow(label: srcStreamId(l), value: ing.streamId ?? '', keyName: 'src-copy-streamid'),
            const SizedBox(height: 12),
            CopyRow(label: srcPassphrase(l), value: ing.passphrase ?? '', keyName: 'src-copy-passphrase'),
            const SizedBox(height: 8),
            Text(srcKeyNote(l, name), style: help),
          ],
        ),
      const Divider(height: 1),
      SourceStep(
        n: rtmp ? 3 : 2,
        title: startTitle,
        children: [
          if (waiting != null)
            Row(
              children: [
                Container(width: 10, height: 10, decoration: const BoxDecoration(color: Color(0xFF9A6B00), shape: BoxShape.circle)),
                const SizedBox(width: 8),
                Flexible(
                  child: Text(
                    waiting,
                    key: const ValueKey('src-waiting'),
                    style: text.bodyMedium!.copyWith(color: const Color(0xFF9A6B00), fontWeight: FontWeight.w600),
                  ),
                ),
              ],
            )
          else
            SourceStateLine(_saved!),
        ],
      ),
      const Divider(height: 1),
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Center(
          child: TextButton(
            key: const ValueKey('src-new-key'),
            onPressed: _c.busy ? null : _rotate,
            child: Text(srcNewKey(l)),
          ),
        ),
      ),
    ];
  }

  VideoSource _probe(String name) => VideoSource(
    id: '',
    name: name,
    kind: widget.kind,
    type: _type,
    mode: 'push',
    enabled: true,
    url: '',
    username: null,
    hasPassword: false,
    slot: null,
    state: VideoSourceState.unknown,
    lastTest: null,
    control: null,
    secretNeeded: false,
  );
}
