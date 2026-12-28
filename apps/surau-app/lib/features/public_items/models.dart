// "Laman web surau": the items a surau may make public, what the cloud says about each, and the embed text the app
// builds for one. Pure: no widgets, no calls.

import 'dart:convert';

import '../../app/app_lang.dart';

/// One public item; [wire] is its name in the cloud routes and in the public address.
enum PublicItem {
  solatToday('solat-hari-ini'),
  solatMonth('solat-bulan'),
  kuliahToday('kuliah-hari-ini'),
  kuliahMonth('kuliah-bulan'),
  live('siaran-langsung'),

  /// The posts marked "Papar di laman web"; a newer cloud only.
  hebahan('hebahan');

  const PublicItem(this.wire);

  final String wire;

  static PublicItem? fromWire(Object? wire) {
    for (final item in values) {
      if (item.wire == wire) return item;
    }
    return null;
  }

  /// The pictures and names of speakers go public with it.
  bool get showsSpeakers => this == kuliahToday || this == kuliahMonth;

  /// "Hari ini di surau" is made from it: turning it off or changing its address stops that card too.
  bool get inHariIni => this == solatToday || this == kuliahToday;
}

/// How far the last change of an item got.
enum ItemState { live, waiting, failed }

/// One item as the cloud holds it. [api] and [embed] are absent while it is off (and when the cloud cannot read the
/// address it holds: a new address mends that).
class ItemInfo {
  const ItemInfo({this.on = false, this.api, this.embed, this.sites = const [], this.state = ItemState.live, this.marked});

  factory ItemInfo.fromJson(Map<Object?, Object?> j) {
    String? address(Object? v) => v is String && v.startsWith('https://') ? v : null;
    final sites = j['sites'];
    return ItemInfo(
      on: j['on'] == true,
      api: address(j['api']),
      embed: address(j['embed']),
      sites: sites is List ? [for (final s in sites) '$s'] : const [],
      marked: switch (j['marked']) {
        final num n => n.toInt(),
        _ => null,
      },
      // an older cloud does not say: shown as before
      state: switch (j['state']) {
        'waiting' => ItemState.waiting,
        'failed' => ItemState.failed,
        _ => ItemState.live,
      },
    );
  }

  final bool on;
  final String? api;

  /// The address of the card without parameters.
  final String? embed;

  /// The websites that may show the card; empty means any.
  final List<String> sites;

  final ItemState state;

  /// How many marked posts "Hebahan surau" shows; null for the other items.
  final int? marked;

  /// The answer to a change does not count the posts: the number already known stays.
  ItemInfo keeping(ItemInfo? before) => marked != null
      ? this
      : ItemInfo(on: on, api: api, embed: embed, sites: sites, state: state, marked: before?.marked);
}

/// What an embed shows. [jadual] is the table, or the plain list for today's prayer times.
enum EmbedView { jadual, kalendar, kotak, seterusnya }

/// The views of [item]; the first is what it shows without a choice.
List<EmbedView> viewsOf(PublicItem item) => switch (item) {
  PublicItem.solatToday => const [EmbedView.jadual, EmbedView.kotak],
  PublicItem.kuliahMonth => const [EmbedView.jadual, EmbedView.kalendar, EmbedView.seterusnya],
  _ => const [EmbedView.jadual],
};

/// How one embed looks. These change the embed text only, never what is published.
class EmbedChoices {
  const EmbedChoices({required this.lang, this.dark = false, this.view = EmbedView.jadual});

  /// The kept form `lang|light or dark|view name`; anything unreadable gives [fallback]'s language, light, table.
  factory EmbedChoices.decode(String? kept, {required AppLang fallback}) {
    final parts = (kept ?? '').split('|');
    if (parts.length != 3) return EmbedChoices(lang: fallback);
    return EmbedChoices(
      lang: AppLang.values.firstWhere((l) => l.locale.languageCode == parts[0], orElse: () => fallback),
      dark: parts[1] == 'dark',
      view: EmbedView.values.firstWhere((v) => v.name == parts[2], orElse: () => EmbedView.jadual),
    );
  }

  final AppLang lang;
  final bool dark;

  final EmbedView view;

  /// [view] if [item] has it, else the item's usual one.
  EmbedView viewFor(PublicItem item) => viewsOf(item).contains(view) ? view : viewsOf(item).first;

  String get theme => dark ? 'dark' : 'light';
  String encode() => '${lang.locale.languageCode}|$theme|${view.name}';

  EmbedChoices copyWith({AppLang? lang, bool? dark, EmbedView? view}) =>
      EmbedChoices(lang: lang ?? this.lang, dark: dark ?? this.dark, view: view ?? this.view);
}

/// The card's address with the choices, as the browser opens it.
String cardAddress(PublicItem item, String embed, EmbedChoices choices) {
  final shown = choices.viewFor(item);
  // today's prayer times name a view only for the box: the list's address is the one already pasted on websites
  final view = item == PublicItem.kuliahMonth || shown == EmbedView.kotak ? '&view=${shown.name}' : '';
  return '$embed?lang=${choices.lang.locale.languageCode}&theme=${choices.theme}$view';
}

int _height(PublicItem item, EmbedChoices choices) => switch (item) {
  PublicItem.solatToday => choices.viewFor(item) == EmbedView.kotak ? 260 : 340,
  PublicItem.solatMonth => 1600, // 31 days on a phone
  PublicItem.kuliahToday => 360, // two kuliah
  PublicItem.kuliahMonth => switch (choices.viewFor(item)) {
    EmbedView.kalendar => 1560, // a six-week grid on a wide page
    EmbedView.seterusnya => 370,
    _ => 700,
  },
  PublicItem.live => 650, // the 16:9 player in a wide column
  PublicItem.hebahan => 520, // one slide: a 300 px portrait poster, or picture over words on a phone
};

/// Fits the frame to the height its card sends, only from the card's own address and its own frame.
/// Hebahan stays fixed: its slides differ, and the page around it would jump with each one.
/// The address comes from the cloud and the script runs on other people's websites, so only a plain one goes in.
String _fitScript(String embed) {
  final origin = RegExp(r'^https://[a-z0-9.-]+(:[0-9]{1,5})?(?=/)').stringMatch(embed);
  if (origin == null) return '';
  return "<script>addEventListener('message',function(e){var h=e.data&&e.data.type==='maxcom-height'?e.data.height:0;"
      "if(e.origin!=='$origin'||typeof h!=='number'||!(h>=40&&h<=20000))return;"
      "document.querySelectorAll('iframe').forEach(function(f){"
      "if(f.contentWindow===e.source)f.style.height=Math.ceil(h)+'px'})});"
      // for a website that runs its scripts late: the card has sent its height by then
      "document.querySelectorAll('iframe').forEach(function(f){"
      "if(f.src.indexOf('$origin/')===0)f.contentWindow.postMessage('maxcom-height?','*')})</script>";
}

/// What a website pastes: the frame, and the script that fits it to its content. Where a website builder removes
/// scripts, the frame keeps these heights (what the card needs at 360 and 800 px) and longer lists scroll inside.
String embedCode(PublicItem item, String embed, EmbedChoices choices, {required String title}) {
  const escape = HtmlEscape(HtmlEscapeMode.attribute);
  final player = item == PublicItem.live
      ? ' allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen'
      : '';
  // The calendar is a tall grid on a wide page and a short one with dots on a phone.
  final height = choices.viewFor(item) == EmbedView.kalendar ? 'height:clamp(720px,118vw,1560px);' : '';
  return '<iframe src="${escape.convert(cardAddress(item, embed, choices))}" title="${escape.convert(title)}" '
      'width="100%" height="${_height(item, choices)}" loading="lazy" style="${height}border:0"$player></iframe>'
      '${item == PublicItem.hebahan ? '' : _fitScript(embed)}';
}

// ---- "Hari ini di surau": not a published item, but an embed made from two that are ----

/// The card's address without parameters, `<origin>/e/hari-ini/<solat code>.<kuliah code>`. Null unless both are plain
/// https addresses of their own item's card on the same origin, with codes the card service reads.
String? hariIniAddress(String? solat, String? kuliah) {
  ({String origin, String code})? read(String? address, PublicItem item) {
    if (address == null) return null;
    final m = RegExp('^(https://[a-z0-9.-]+(?::[0-9]{1,5})?)/e/${item.wire}/([a-z2-7]{26})\$').firstMatch(address);
    return m == null || m.end != address.length ? null : (origin: m[1]!, code: m[2]!);
  }

  final a = read(solat, PublicItem.solatToday);
  final b = read(kuliah, PublicItem.kuliahToday);
  return a == null || b == null || a.origin != b.origin ? null : '${a.origin}/e/hari-ini/${a.code}.${b.code}';
}

/// The box is always green: only the language is chosen.
String hariIniCardAddress(String address, AppLang lang) => '$address?lang=${lang.locale.languageCode}';

/// What a website pastes for "Hari ini di surau".
String hariIniEmbedCode(String address, AppLang lang, {required String title}) {
  const escape = HtmlEscape(HtmlEscapeMode.attribute);
  return '<iframe src="${escape.convert(hariIniCardAddress(address, lang))}" title="${escape.convert(title)}" '
      'width="100%" height="500" loading="lazy" style="border:0"></iframe>${_fitScript(address)}';
}

/// The typed websites: the origins to save, or what is wrong with them.
typedef TypedSites = ({List<String>? sites, String? notHttps, String? unclear, bool tooMany});

/// One website a line, as people paste it (`www.contoh.my`, a full page address), turned into lower-case https
/// origins, at most ten.
TypedSites readSites(String typed) {
  final host = RegExp(r'^[a-z0-9-]+(\.[a-z0-9-]+)+$');
  TypedSites refuse({String? notHttps, String? unclear, bool tooMany = false}) =>
      (sites: null, notHttps: notHttps, unclear: unclear, tooMany: tooMany);
  final out = <String>{};
  for (final line in typed.split('\n')) {
    final text = line.trim();
    if (text.isEmpty) continue;
    var uri = Uri.tryParse(text.contains('://') ? text : 'https://$text');
    if (uri == null || uri.userInfo.isNotEmpty) return refuse(unclear: text);
    if (uri.scheme != 'https') return refuse(notHttps: text);
    if (uri.host.endsWith('.')) uri = uri.replace(host: uri.host.substring(0, uri.host.length - 1));
    if (!host.hasMatch(uri.host)) return refuse(unclear: text);
    out.add(uri.origin);
  }
  if (out.length > 10) return refuse(tooMany: true);
  return (sites: out.toList(), notHttps: null, unclear: null, tooMany: false);
}
