/// Android and other VM platforms use the native scanner: nothing to load.
/// The same completed future is returned on every call, so a widget that
/// waits on it never drops back to "waiting" when its parent rebuilds.
final Future<void> _ready = Future<void>.value();

Future<void> prepareZxing() => _ready;
