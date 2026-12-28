// The row "Papar di laman web" of the poster, programme and announcement editors, and what is said when the mark is
// saved with the post.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart' show rolesProvider;
import '../../app/theme.dart';
import '../../l10n/generated/s.dart';
import '../link/link_pin_sheet.dart';
import '../link/link_text.dart' show linkCodeText;
import '../shell/permissions.dart' show canSee;
import 'post_marks.dart';
import 'providers.dart' show PublicPhase;

class PostMarkRow extends ConsumerStatefulWidget {
  const PostMarkRow({super.key, required this.kind, required this.id, required this.choice, required this.onChanged});

  final String kind;
  final String id;

  /// What the person chose here; null while they have not.
  final bool? choice;

  /// Null while the form cannot be changed.
  final ValueChanged<bool>? onChanged;

  @override
  ConsumerState<PostMarkRow> createState() => _PostMarkRowState();
}

class _PostMarkRowState extends ConsumerState<PostMarkRow> {
  bool _asked = false;

  void _look() {
    if (_asked) return;
    _asked = true;
    Future.microtask(() async {
      if (mounted) await ref.read(postMarksProvider.notifier).load();
      _asked = false;
      // the session changed while the cloud was asked: that answer was dropped
      if (mounted && ref.read(postMarksProvider).phase == null) _look();
    });
  }

  @override
  void initState() {
    super.initState();
    _look();
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final text = Theme.of(context).textTheme;
    final marks = ref.watch(postMarksProvider);
    if (marks.phase == null) _look(); // the session changed under the form
    final ready = marks.known && !marks.asleep;
    final value = marks.known ? widget.choice ?? marks.wants(widget.kind, widget.id) : null;
    final controller = ref.read(postMarksProvider.notifier);
    final reason = postMarksReason(s, marks);
    Widget note(String key, String words, [Color? color]) => Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Text(words, key: ValueKey(key), style: color == null ? text.bodySmall : text.bodySmall!.copyWith(color: color)),
    );
    // its own layer: the golden picture is of this row alone
    return RepaintBoundary(
      key: const ValueKey('post-web'),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(s.postWebShow, style: text.titleSmall!.copyWith(color: ready ? null : SurauColors.muted)),
              const SizedBox(height: 10),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: SegmentedButton<bool>(
                  showSelectedIcon: false,
                  emptySelectionAllowed: true,
                  segments: [
                    ButtonSegment(value: true, label: Text(s.postWebYes, key: const ValueKey('post-web-yes'))),
                    ButtonSegment(value: false, label: Text(s.postWebNo, key: const ValueKey('post-web-no'))),
                  ],
                  // not known is not "Tidak"
                  selected: {?value},
                  onSelectionChanged: ready && widget.onChanged != null
                      ? (v) {
                          if (v.isNotEmpty) widget.onChanged!(v.first);
                        }
                      : null,
                ),
              ),
              const SizedBox(height: 2),
              note('post-web-help', s.postWebHelp),
              if (value == true) note('post-web-edits', s.postWebEdits),
              if (value != null && marks.pending['${widget.kind}/${widget.id}'] == value) note('post-web-waiting', s.postWebWaitingRow),
              if (value == true && marks.itemOff)
                note(
                  'post-web-off',
                  // only a Pentadbir can open WEB API
                  canSee(ref.watch(rolesProvider), 'settings:write') ? s.postWebItemOff : s.postWebItemOffAsk,
                ),
              if (ready && marks.behind) note('post-web-late', s.postWebLate),
              if (value == true && marks.pictureFailed.contains('${widget.kind}/${widget.id}'))
                note('post-web-picture', pictureFailedText(s, widget.kind), SurauColors.danger),
              if (reason != null) note('post-web-reason', reason, SurauColors.muted),
              if (marks.phase == PublicPhase.offline || marks.phase == PublicPhase.refused || marks.phase == PublicPhase.oldRelay)
                TextButton(key: const ValueKey('post-web-retry'), onPressed: controller.load, child: Text(s.kimpTryAgain)),
              if (marks.phase == PublicPhase.needsPin)
                TextButton(
                  key: const ValueKey('post-web-pin'),
                  onPressed: () => showLinkPinSheet(context, body: s.webPinOpen, action: s.actionContinue, submit: controller.signIn),
                  child: Text(s.actionContinue),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A poster is nothing but its picture, so it is also said that it does not appear.
String pictureFailedText(S s, String kind) =>
    kind == 'poster' ? '${s.postWebPictureFailed} ${s.postWebPosterHidden}' : s.postWebPictureFailed;

/// Why the row cannot be used now; null when it can.
String? postMarksReason(S s, PostMarks marks) => marks.asleep
    ? s.webAsleep
    : switch (marks.phase) {
        PublicPhase.ready => null,
        null || PublicPhase.opening => s.kimpWaitCloudTitle,
        PublicPhase.offline => s.webOfflineRow,
        PublicPhase.needsPin => s.webPinOpen,
        PublicPhase.notLinked => s.webNoCloudBody,
        PublicPhase.oldCloud => s.webOldBody,
        PublicPhase.blocked => s.webBlockedBody,
        PublicPhase.oldRelay => s.webOldRelayBody,
        PublicPhase.refused => s.webRefusedBody,
      };

/// What happened to the post the choice belongs to.
enum PostAfter { saved, notSaved, deleted, notDeleted }

/// One choice sent with a Simpan or a Padam, and what is said about it. The post comes first: the cloud holds it up for
/// [_patience] at most, and the rest goes on in the background. Made before the post is saved, so that it can still
/// speak when the editor is gone by then.
class PostMarkSave {
  PostMarkSave(BuildContext context, this._marks, {required this.kind, required this.id, required this.show, Map<String, dynamic>? expect})
    : _s = S.of(context),
      _messenger = ScaffoldMessenger.of(context),
      _navigator = Navigator.of(context, rootNavigator: true),
      _container = ProviderScope.containerOf(context, listen: false) {
    _before = _container.read(postMarksProvider);
    _job = _marks.begin(kind, id, show, expect: expect);
  }

  /// A post that is deleted while it is not known whether it is on the website: nothing is sent.
  PostMarkSave._unknown(BuildContext context, this._marks, this.kind, this.id)
    : show = false,
      _job = null,
      _s = S.of(context),
      _messenger = ScaffoldMessenger.of(context),
      _navigator = Navigator.of(context, rootNavigator: true),
      _container = ProviderScope.containerOf(context, listen: false) {
    _before = _container.read(postMarksProvider);
  }

  static const Duration _patience = Duration(seconds: 8);

  final PostMarksController _marks;
  final String kind;
  final String id;
  final bool show;
  final S _s;
  final ScaffoldMessengerState _messenger;
  final NavigatorState _navigator;
  final ProviderContainer _container;
  late final PostMarks _before;
  late final MarkJob? _job;

  Future<String?>? _sending;

  /// The answer to [_sending], once it is here.
  bool _known = false;
  String? _code;

  /// Said while [start] is waited for; null when nothing is sent.
  String? get line => _job == null ? null : (show ? _s.postWebSending : _s.postWebRemoving);

  /// The cloud said it is done.
  bool get confirmed => _known && _code == null;

  /// Sends the choice and waits a little for the answer; asks for the PIN when the cloud wants it.
  Future<void> start(BuildContext context) async {
    if (_job == null) return;
    await _try(null);
    if (_known && (_code == 'pin_required' || _code == 'wrong_pin') && context.mounted) {
      await showLinkPinSheet(
        context,
        body: _s.webPinBody,
        action: _s.actionSave,
        submit: (pin) async {
          await _try(pin);
          return _known && (_code == 'wrong_pin' || _code == 'locked' || _code == 'too_many') ? _code : null;
        },
      );
    }
  }

  Future<void> _try(String? pin) async {
    _known = false;
    // "Tidak" goes before the post is saved: the session it is saved with is not touched for this
    final sending = _sending = _marks.send(_job!, pin: pin, renew: show);
    await sending
        .then<void>((code) {
          if (!identical(sending, _sending)) return;
          _code = code;
          _known = true;
        })
        .timeout(_patience, onTimeout: () {});
  }

  /// Says how it ended, once the post is saved or deleted. What is not done yet is followed in the background.
  void tell(PostAfter after) {
    if (_job == null) {
      if (after == PostAfter.deleted) {
        unawaited(
          _marks.mayBePublic(_before).then((may) {
            if (may) _say(_s.postWebDeletedUnknown);
          }),
        );
      }
      return;
    }
    if (_known && !PostMarksController.triesAgain(_code)) {
      _tellResult(_code, after, waited: false);
      return;
    }
    if (after == PostAfter.saved || after == PostAfter.deleted) {
      _say(show ? _s.postWebWaiting : (after == PostAfter.saved ? _s.postWebWaitingNo : _s.postWebWaitingDeleted));
    }
    unawaited(_follow(after));
  }

  /// The post could not be saved or deleted. Returns what is to be said about the website with that; the choice for a
  /// post that was not saved is dropped, a removal goes on.
  String? failed(PostAfter after) {
    final job = _job;
    if (job == null) return null;
    if (_sending == null) {
      _marks.drop(job);
      return null;
    }
    if (_known && !PostMarksController.triesAgain(_code)) {
      return _code == null ? _s.postWebOffNow : _result(_code, after, waited: false);
    }
    unawaited(_follow(after));
    return _s.postWebRemoving;
  }

  Future<void> _follow(PostAfter after) async {
    var code = await _sending;
    if (PostMarksController.triesAgain(code)) code = await _marks.retry(_job!, atOnce: code == 'expired');
    _tellResult(code, after, waited: true);
  }

  /// A PIN that is asked for after the editor's own sheet could be shown gets a button that opens one.
  void _tellResult(String? code, PostAfter after, {required bool waited}) {
    final job = _job!;
    final pinAsked = code == 'pin_required' || code == 'wrong_pin';
    // after a send that may have got through, no refusal says it was not done
    final unsure = job.unsure && code != null && code != PostMarksController.replaced && !(code == 'changed_since' && show);
    final words = _result(unsure ? 'unknown' : code, after, waited: waited);
    if (words == null) return;
    final needsPin = after == PostAfter.saved && (pinAsked || (unsure && job.needsPin));
    _say(words, action: needsPin ? SnackBarAction(label: _s.actionContinue, onPressed: _askPin) : null);
  }

  /// Sends the same choice again with a PIN, which is not held here.
  Future<void> _askPin() async {
    if (!_navigator.mounted || _job!.isOver) return;
    await showLinkPinSheet(
      _navigator.context,
      body: _s.webPinBody,
      action: _s.actionSave,
      submit: (pin) async {
        if (_job.isOver) return null;
        await _try(pin);
        if (_known && (_code == 'wrong_pin' || _code == 'locked' || _code == 'too_many')) return _code;
        // a success is said too: the person was told it was not done
        if (_known && !PostMarksController.triesAgain(_code)) {
          _tellResult(_code, PostAfter.saved, waited: true);
        } else {
          tell(PostAfter.saved);
        }
        return null;
      },
    );
  }

  /// [waited]: it was said that it is not done yet, so a good end is said too.
  String? _result(String? code, PostAfter after, {required bool waited}) {
    if (code == PostMarksController.replaced) return null;
    // somebody else's later choice stands: nothing is claimed about the website
    if (code == 'changed_since' && after == PostAfter.saved) return _s.postWebOpenAgain;
    if (code == null) {
      if (show && _container.read(postMarksProvider).pictureFailed.contains('$kind/$id')) return pictureFailedText(_s, kind);
      return waited ? (show ? _s.postWebOnNow : _s.postWebOffNow) : null;
    }
    // A Ya that was only on its way before this Tidak: whether it got there is not known.
    final wasMarked = _before.isMarked(kind, id);
    final unknown = code == 'unknown' || (!show && !wasMarked);
    return switch (after) {
      // with the item off nothing of it is on the website, and the deletion ends it for good
      PostAfter.deleted => _before.itemOff ? null : (unknown ? _s.postWebDeletedUnknown : _s.postWebDeletedShown),
      PostAfter.notSaved || PostAfter.notDeleted => unknown ? _s.postWebMaybeOn : _s.postWebStillOn,
      PostAfter.saved => switch (code) {
        'not_synced' => _s.postWebNotYet,
        _ when unknown => _s.postWebUnknown,
        _ => show ? _s.postWebNotChanged(_why(code)) : _s.postWebStillShown(_why(code)),
      },
    };
  }

  void _say(String words, {SnackBarAction? action}) => sayPostMark(_messenger, words, action: action);

  String _why(String code) => switch (code) {
    'offline' || 'waking' => _s.webUnreachable,
    'surau_asleep' => _s.webAsleep,
    'too_many_changes' => _s.webTooManyChanges,
    'too_many_posts' => _s.postWebFull,
    'locked' || 'too_many' || 'wrong_pin' => linkCodeText(_s, code),
    'pin_required' => _s.webPinBody,
    'not_linked' => _s.webNoCloudBody,
    'session' => _s.postWebSession,
    _ => _s.postWebOpenAgain,
  };
}

/// A choice that could not be sent at all, because the marks were not known any more when the post was saved.
/// [wasMarked]: it was known to be on the website when the choice was made.
String postMarkNotSent(S s, PostMarks marks, {required bool show, required bool wasMarked}) {
  if (!show && !wasMarked) return s.postWebUnknown;
  final reason = marks.phase == null || marks.phase == PublicPhase.opening
      ? s.postWebOpenAgain
      : postMarksReason(s, marks) ?? s.postWebOpenAgain;
  return show ? s.postWebNotChanged(reason) : s.postWebStillShown(reason);
}

void sayPostMark(ScaffoldMessengerState messenger, String words, {SnackBarAction? action}) {
  if (!messenger.mounted) return;
  messenger
    ..clearSnackBars()
    ..showSnackBar(
      action == null
          ? SnackBar(content: Text(words))
          // longer, to be reached, but not for ever
          : SnackBar(content: Text(words), action: action, persist: false, duration: const Duration(seconds: 20)),
    );
}

/// Takes a post that is about to be deleted off the website. Null when it is known not to be there and nothing is on
/// its way.
PostMarkSave? postMarkRemoval(BuildContext context, WidgetRef ref, String kind, String id) {
  final marks = ref.read(postMarksProvider);
  final controller = ref.read(postMarksProvider.notifier);
  if (marks.isWaiting(kind, id) || marks.isMarked(kind, id)) {
    return PostMarkSave(context, controller, kind: kind, id: id, show: false);
  }
  return marks.known ? null : PostMarkSave._unknown(context, controller, kind, id);
}
