// The words of the saved video sources (2026.12.1, mockups 1 and 2) in the three
// languages of the app: each function takes the app language and answers BM,
// English or Arabic from one line, so a language can never be left out. BM is
// word for word the mockups. Product names stay Latin (MAXCOM, RTSP, RTMP, SRT,
// NDI, Wi-Fi). Digits stay 0-9. No dashes or arrows (labels_src_test checks this
// file's text). The Arabic is read by the same reader as the rest of the app's
// Arabic before any release.

import '../app/app_lang.dart';
import '../l10n/s_lookup.dart';

String _t(AppLang l, String ms, String en, String ar) => switch (l) {
      AppLang.ms => ms,
      AppLang.en => en,
      AppLang.ar => ar,
    };

String srcPageTitle(AppLang l) => sFor(l).srcPageTitle;
String srcAdd(AppLang l) => sFor(l).srcAdd;
String srcCount(AppLang l, int n, int max) => sFor(l).srcCount(n, max);
String srcFull(AppLang l) => sFor(l).srcFull;
String srcEmptyTitle(AppLang l) => sFor(l).srcEmptyTitle;
String srcEmptyBody(AppLang l) => sFor(l).srcEmptyBody;
String srcNetworkNote(AppLang l) => sFor(l).srcNetworkNote;
String srcStateReady(AppLang l) => sFor(l).srcStateReady;
String srcStateUnreachable(AppLang l) => sFor(l).srcStateUnreachable;
String srcStateWaitingLaptop(AppLang l) => sFor(l).srcStateWaitingLaptop;
String srcStateWaitingCamera(AppLang l) => sFor(l).srcStateWaitingCamera;
String srcPickTitle(AppLang l) => sFor(l).srcPickTitle;
String srcPickBody(AppLang l) => sFor(l).srcPickBody;
String srcPickHint(AppLang l) => sFor(l).srcPickHint;
String srcKindIpCamera(AppLang l) => sFor(l).srcKindIpCamera;
String srcKindIpCameraSub(AppLang l) => sFor(l).srcKindIpCameraSub;
String srcKindLaptop(AppLang l) => sFor(l).srcKindLaptop;
String srcKindLaptopSub(AppLang l) => sFor(l).srcKindLaptopSub;
String srcKindPushCamera(AppLang l) => sFor(l).srcKindPushCamera;
String srcKindPushCameraSub(AppLang l) => sFor(l).srcKindPushCameraSub;
String srcKindSrtCamera(AppLang l) => sFor(l).srcKindSrtCamera;
String srcKindSrtCameraSub(AppLang l) => sFor(l).srcKindSrtCameraSub;
String srcKindNdi(AppLang l) => sFor(l).srcKindNdi;
String srcSoon(AppLang l) => sFor(l).srcSoon;
String srcChange(AppLang l) => sFor(l).srcChange;
String srcName(AppLang l) => sFor(l).srcName;
String srcNameHint(AppLang l) => sFor(l).srcNameHint;
String srcNameTaken(AppLang l) => sFor(l).srcNameTaken;
String srcOffer(AppLang l) => sFor(l).srcOffer;
String srcSrtAddress(AppLang l) => sFor(l).srcSrtAddress;
String srcStepCopyAddress(AppLang l) => sFor(l).srcStepCopyAddress;
String srcStepCopyKey(AppLang l) => sFor(l).srcStepCopyKey;
String srcKeyNote(AppLang l, String name) => sFor(l).srcKeyNote(name);
String srcStepStartLaptop(AppLang l) => sFor(l).srcStepStartLaptop;
String srcStepStartCamera(AppLang l) => sFor(l).srcStepStartCamera;
String srcWaitingLaptopPicture(AppLang l) => sFor(l).srcWaitingLaptopPicture;
String srcWaitingCameraPicture(AppLang l) => sFor(l).srcWaitingCameraPicture;
String srcCopy(AppLang l) => sFor(l).srcCopy;
String srcCopied(AppLang l) => sFor(l).srcCopied;
String srcNewKey(AppLang l) => sFor(l).srcNewKey;
String srcNewKeyAsk(AppLang l) => sFor(l).srcNewKeyAsk;
String srcKeyRemade(AppLang l) => sFor(l).srcKeyRemade;
String srcCameraMenuSays(AppLang l) => sFor(l).srcCameraMenuSays;
String srcPreferSrt(AppLang l) => sFor(l).srcPreferSrt;
String srcStepCopyIntoCamera(AppLang l) => sFor(l).srcStepCopyIntoCamera;
String srcAddress(AppLang l) => sFor(l).srcAddress;
String srcStreamId(AppLang l) => sFor(l).srcStreamId;
String srcPassphrase(AppLang l) => sFor(l).srcPassphrase;
String srcTestOk(AppLang l, String name) => sFor(l).srcTestOk(name);
String srcHasPicture(AppLang l) => sFor(l).srcHasPicture;
String srcHasSound(AppLang l) => sFor(l).srcHasSound;
String srcNoSound(AppLang l) => sFor(l).srcNoSound;
String srcNoSoundNote(AppLang l) => sFor(l).srcNoSoundNote;
String srcTestFailPush(AppLang l, String name) => sFor(l).srcTestFailPush(name);
String srcCheckLaptop(AppLang l) => sFor(l).srcCheckLaptop;
String srcCheck1(AppLang l) => sFor(l).srcCheck1;
String srcCheck2(AppLang l) => sFor(l).srcCheck2;
String srcCheck3(AppLang l) => sFor(l).srcCheck3;
String srcShowAddressKey(AppLang l) => sFor(l).srcShowAddressKey;
String srcSaveFirstNote(AppLang l) => sFor(l).srcSaveFirstNote;
String srcDelete(AppLang l) => sFor(l).srcDelete;
String srcInUse(AppLang l) => sFor(l).srcInUse;
String srcWrongKey(AppLang l) => sFor(l).srcWrongKey;
String srcRtmpAfterLive(AppLang l) => sFor(l).srcRtmpAfterLive;
String srcRtmpPortBlocked(AppLang l) => sFor(l).srcRtmpPortBlocked;
/// One saved source's page: the fold with the fields that are rarely touched.
String srcIdentityTitle(AppLang l) => sFor(l).srcIdentityTitle;
String srcIdentitySrtTitle(AppLang l) => sFor(l).srcIdentitySrtTitle;
String srcIdentityMore(AppLang l) => sFor(l).srcIdentityMore;
String srcFirewallNote(AppLang l) => sFor(l).srcFirewallNote;

// ---- Words the plan's table does not hold (added with this task) ----

/// Why an SRT address is refused (the host rules are the camera's; this covers the rest).
String srcSrtBad(AppLang l) => sFor(l).srcSrtBad;
String srcDeleteAskTitle(AppLang l) => sFor(l).srcDeleteAskTitle;
String srcDeleteAskBody(AppLang l, String name) => sFor(l).srcDeleteAskBody(name);
String srcSecretAgain(AppLang l) => sFor(l).srcSecretAgain;
String srcLoadFailed(AppLang l) => sFor(l).srcLoadFailed;
String srcViaCloudSent(AppLang l) => sFor(l).srcViaCloudSent;
String srcKeyOnlyAtSurau(AppLang l) => sFor(l).srcKeyOnlyAtSurau;
String srcSavedFirst(AppLang l) => sFor(l).srcSavedFirst;

// ---- the Live screen: the main picture among the saved sources (Task 15a, mockups 3A, 3B, 4F, 5B) ----
// BM, English and Arabic are word for word the plan's table, except the refusals below it ("picRefuse*"), which the
// plan words only for source_not_found, pip_unavailable and source_in_use; the rest are worded here in the same voice.

String picMain(AppLang l) => sFor(l).picMain;
String picPhone(AppLang l) => sFor(l).picPhone;
String picPhoneSub(AppLang l) => sFor(l).picPhoneSub;
String picChoose(AppLang l) => sFor(l).picChoose;
String picReceived(AppLang l) => sFor(l).picReceived;
String picLost(AppLang l) => sFor(l).picLost;
String picChooseMainTitle(AppLang l) => sFor(l).picChooseMainTitle;
String picChooseMainBody(AppLang l) => sFor(l).picChooseMainBody;
// the body of the sheet when the camera sound moves with the picture: it must not also say the sound does not change
String picChooseMainBodyTogether(AppLang l) => sFor(l).picChooseMainBodyTogether;
String picMainSoundNote(AppLang l, String name) => sFor(l).picMainSoundNote(name);
String picInUse(AppLang l) => sFor(l).picInUse;
String picChangeBtn(AppLang l) => sFor(l).picChangeBtn;
String picUnavailable(AppLang l) => sFor(l).picUnavailable;

// the box answers a change of the main picture with a code; each is worded here in the app's language
String picRefuseGone(AppLang l) => sFor(l).picRefuseGone;
String picRefuseOff(AppLang l) => sFor(l).picRefuseOff;
String picRefuseNotSet(AppLang l) => sFor(l).picRefuseNotSet;
String picRefuseTestBusy(AppLang l) => sFor(l).picRefuseTestBusy;
String picRefuseH265(AppLang l) => sFor(l).picRefuseH265;
String picRefuseNotPulled(AppLang l) => sFor(l).picRefuseNotPulled;
String picRefuseServerDown(AppLang l) => sFor(l).picRefuseServerDown;
String picRefuseFailed(AppLang l) => sFor(l).picRefuseFailed;
String picRefuseAway(AppLang l) => sFor(l).picRefuseAway;

/// What the person reads for a refused change of the main picture: the code the box gave, in the app's language. A code
/// not listed shows the box's own sentence when it sent one, else the plain "could not be changed".
String picRefusal(AppLang l, String? code, [String? boxMessage]) => switch (code) {
      'source_not_found' => picRefuseGone(l),
      'camera_off' => picRefuseOff(l),
      'camera_not_set' => picRefuseNotSet(l),
      'camera_test_busy' => picRefuseTestBusy(l),
      'camera_h265' => picRefuseH265(l),
      'audio_unsupported' => picRefuseNotPulled(l),
      'pip_unavailable' => picUnavailable(l),
      'source_in_use' => srcInUse(l),
      'picture_same' => _t(l, 'Sudah dipilih sebagai gambar utama', 'Already chosen as the main picture', 'مختارة بالفعل كصورة رئيسية'),
      'mediamtx_down' => picRefuseServerDown(l),
      'unreachable' => picRefuseAway(l),
      _ => boxMessage != null && boxMessage.trim().isNotEmpty ? boxMessage : picRefuseFailed(l),
    };

// ---- the Live screen: two pictures (Task 15b, mockups 3C, 3D, 4A to 4E, 5A) ----
// BM, English and Arabic are the plan's table. Two lines are new and are worded in the same voice: the title of the
// sheet that chooses the small picture, and the one line of warning before a small picture is added to a live that began
// with one picture.

String picSmall(AppLang l) => sFor(l).picSmall;
String picNone(AppLang l) => sFor(l).picNone;
String picNoneSub(AppLang l) => sFor(l).picNoneSub;
String picAlreadyMain(AppLang l) => sFor(l).picAlreadyMain;
String picCorner(AppLang l) => sFor(l).picCorner;
String picCornerTl(AppLang l) => sFor(l).picCornerTl;
String picCornerTr(AppLang l) => sFor(l).picCornerTr;
String picCornerBl(AppLang l) => sFor(l).picCornerBl;
String picCornerBr(AppLang l) => sFor(l).picCornerBr;
String picSideRight(AppLang l) => sFor(l).picSideRight;
String picSideLeft(AppLang l) => sFor(l).picSideLeft;
String picSwap(AppLang l) => sFor(l).picSwap;
String picShowSmall(AppLang l) => sFor(l).picShowSmall;
String picHidden(AppLang l) => sFor(l).picHidden;
String picSmallLostTitle(AppLang l) => sFor(l).picSmallLostTitle;
String picSmallLostBody(AppLang l, String name) => sFor(l).picSmallLostBody(name);
String picInUseAsSmall(AppLang l) => sFor(l).picInUseAsSmall;
String picOneOnlyTitle(AppLang l) => sFor(l).picOneOnlyTitle;
String picOneOnlyBody(AppLang l) => sFor(l).picOneOnlyBody;
String picOneOnlyBodyPc(AppLang l) => sFor(l).picOneOnlyBodyPc;
String picChooseSmallTitle(AppLang l) => sFor(l).picChooseSmallTitle;
String picSmallAddWarning(AppLang l) => sFor(l).picSmallAddWarning;

// ---- the one message of the Live screen (package N1): words the Box's status model needs ----

String liveMsgMore(AppLang l, int n) => sFor(l).liveMsgMore(n);
String liveMsgAllTitle(AppLang l) => sFor(l).liveMsgAllTitle;
String liveMsgGenericTitle(AppLang l) => sFor(l).liveMsgGenericTitle;
String liveMsgGenericBody(AppLang l) => sFor(l).liveMsgGenericBody;
String liveMsgPicLostTitle(AppLang l) => sFor(l).liveMsgPicLostTitle;
String liveMsgPicLostBody(AppLang l) => sFor(l).liveMsgPicLostBody;
String liveMsgPipTitle(AppLang l) => sFor(l).liveMsgPipTitle;
String liveMsgPipBody(AppLang l) => sFor(l).liveMsgPipBody;

// ---- one camera form (package N5): the search comes first, the old card is gone ----

String srcFindManual(AppLang l) => sFor(l).srcFindManual;
String srcFindManualSub(AppLang l) => sFor(l).srcFindManualSub;
String srcLegacyUpdate(AppLang l) => sFor(l).srcLegacyUpdate;
String srcLegacyOldBody(AppLang l) => sFor(l).srcLegacyOldBody;
String srcLegacyCloudBody(AppLang l) => sFor(l).srcLegacyCloudBody;
String srcLegacyNone(AppLang l) => sFor(l).srcLegacyNone;
