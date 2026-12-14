// Registers the shell worker. A file of its own, not an inline script: the page CSP of /app/ allows no inline script.
// A failure (private mode, an old browser, a refused install) is silent: the app then simply runs from the network.
//
// A new build installs in the background and waits, and a plain reload does not change that while any tab is open. So a page
// that has only just opened (it is not in use yet, nothing to lose) asks the waiting build to take over and reloads once when
// it has. A build found later, in a page already in use, is left for the next launch: the page is never reloaded under a live.
(function () {
  if (!('serviceWorker' in navigator)) return;
  var container = navigator.serviceWorker;
  var MARK = 'maxcom-sw-reloaded';
  var FRESH_MS = 20000;
  var opened = Date.now();
  // A page the person has started to use is never reloaded for an update (a tap on Berhenti must not be lost): any touch or key
  // before the new build is ready leaves it for the next launch.
  var used = false;
  function inUse() { used = true; }
  window.addEventListener('pointerdown', inUse, true);
  window.addEventListener('keydown', inUse, true);

  function marked() {
    try { return sessionStorage.getItem(MARK) !== null; } catch (e) { return true; }
  }

  function takeOver(worker) {
    // No worker in charge yet means this is the first install: nothing old to replace. A mark means this tab already reloaded
    // for a build that still waits (another window holds it): ask no more, so there is never a reload loop.
    if (!worker || !container.controller || marked()) return;
    if (used || Date.now() - opened > FRESH_MS) return;
    try { sessionStorage.setItem(MARK, '1'); } catch (e) { return; }
    var done = false;
    container.addEventListener('controllerchange', function () {
      if (done) return;
      // A touch since the request: the page is in use now, so it is never reloaded under the person.
      if (used) return;
      done = true;
      location.reload();
    });
    worker.postMessage({ type: 'maxcom-skip-waiting' });
  }

  function watch(reg) {
    if (reg.waiting) {
      takeOver(reg.waiting);
    } else {
      // Nothing waits: the mark of an earlier reload has done its work.
      try { if (!reg.installing) sessionStorage.removeItem(MARK); } catch (e) {}
    }
    function follow(worker) {
      if (!worker) return;
      worker.addEventListener('statechange', function () {
        if (worker.state === 'installed') takeOver(reg.waiting || worker);
      });
    }
    follow(reg.installing);
    reg.addEventListener('updatefound', function () { follow(reg.installing); });
  }

  window.addEventListener('load', function () {
    try {
      container.register('maxcom_sw.js', { scope: '/app/' }).then(watch).catch(function () {});
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    } catch (e) {}
  });
})();
