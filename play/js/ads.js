/* ads.js — AdMob glue (Google TEST units only on the native side).
 * Rules: never on the owner account; banner only on the home screen;
 * interstitial only after a finished game (every 3rd); rewarded only by choice.
 */
(function () {
  var OWNER_UID = 'Vvve0q82ugeFm2d1VpspvsB5O2K3';
  var DAILY_LIMIT = 6, REWARD_PTS = 10;
  var allowed = false, lastScreen = '', gamesDone = 0, inGame = false;

  function A() { return window.Android || {}; }
  function dayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function todayCount() {
    try {
      var k = localStorage.getItem('gm_ads_day') || '';
      if (k !== dayKey()) { localStorage.setItem('gm_ads_day', dayKey()); localStorage.setItem('gm_ads_cnt', '0'); }
      return parseInt(localStorage.getItem('gm_ads_cnt') || '0', 10) || 0;
    } catch (e) { return 0; }
  }
  function bumpCount() { try { localStorage.setItem('gm_ads_cnt', String(todayCount() + 1)); } catch (e) {} }

  /* Test builds (versionName ends with -test) show Start.io TEST ads to everyone,
   * so the owner can verify the flow without real impressions. */
  var testMode = false;
  try { testMode = !!(A().adsTestMode && A().adsTestMode()); } catch (e) {}

  /** Called by cloud.js whenever the sign-in state is known. */
  window.__adsWho = function (uid) {
    allowed = testMode || (!!uid && uid !== OWNER_UID);
    try { A().adsAllowed && A().adsAllowed(allowed); } catch (e) {}
    paintAdBox();
  };

  function activeScreen() {
    var s = document.querySelector('.screen.on');
    return s ? s.id : '';
  }

  function paintAdBox() {
    if (!window.Android) return; // no ads on the web build yet
    var box = document.getElementById('adBox');
    if (!box) return;
    var left = DAILY_LIMIT - todayCount();
    box.style.display = (allowed && left > 0) ? 'block' : 'none';
    var b = document.getElementById('adReward');
    if (b) b.textContent = window.__GM && window.__GM.isAR && window.__GM.isAR()
      ? ('شاهد إعلان واكسب ' + REWARD_PTS + ' نقاط (' + left + ' متبقي النهارده)')
      : ('Watch an ad for ' + REWARD_PTS + ' points (' + left + ' left today)');
  }

  window.__adReward = function () {
    var left = DAILY_LIMIT - todayCount();
    if (left <= 0) return;
    bumpCount();
    try {
      var m = window.__meta && window.__meta.meta;
      if (m) {
        m.pts = (m.pts | 0) + REWARD_PTS;
        m.xp = (m.xp | 0) + REWARD_PTS;
        m.totalEarned = (m.totalEarned | 0) + REWARD_PTS;
        window.__GM.DB.set('meta', m);
      }
    } catch (e) {}
    paintAdBox();
  };

  function tick() {
    var cur = activeScreen();
    if (cur !== lastScreen) {
      if (lastScreen === 'game' && inGame) {
        gamesDone++;
        if (allowed && gamesDone % 3 === 0) { try { A().adsInterstitial && A().adsInterstitial(); } catch (e) {} }
        inGame = false;
      }
      if (cur === 'game') inGame = true;
      lastScreen = cur;
      try { A().adsBanner && A().adsBanner(allowed && cur === 'home'); } catch (e) {}
      if (cur === 'home') paintAdBox();
    }
  }

  function rewardedNow() {
    if (!allowed) return;
    if (todayCount() >= DAILY_LIMIT) { try { A().toast && A().toast('وصلت للحد اليومي'); } catch (e) {} return; }
    var shown = false;
    try { shown = !!(A().adsRewarded && A().adsRewarded()); } catch (e) {}
    if (!shown) { try { A().toast && A().toast('الإعلان مش جاهز، جرّب تاني'); } catch (e) {} }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (testMode) { try { window.__adsWho(null); } catch (e) {} }
    setTimeout(function () {
      var grid = document.getElementById('homeGrid');
      if (grid && !document.getElementById('adBox')) {
        var box = document.createElement('div');
        box.id = 'adBox';
        box.style.cssText = 'display:none;margin-top:10px';
        box.innerHTML = '<div class="btn ghost" id="adReward" style="width:100%"></div>';
        grid.parentNode.insertBefore(box, grid.nextSibling);
        document.getElementById('adReward').addEventListener('click', rewardedNow);
      }
      paintAdBox();
    }, 1500);
    setInterval(tick, 1000);
  });
})();
