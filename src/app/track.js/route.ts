export async function GET() {
  const source = String.raw`(function () {
  var script = document.currentScript;
  if (!script) return;
  var site = script.getAttribute("data-site");
  if (!site) return;
  var endpoint = new URL("./api/tracking/collect/" + encodeURIComponent(site) + "/", script.src).toString();
  var consentKey = "ekhaya_analytics_consent";
  var visitorKey = "ekhaya_analytics_visitor";
  var sessionKey = "ekhaya_analytics_session";

  function id() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
  }
  function stored(storage, key) {
    var value = storage.getItem(key);
    if (!value) { value = id(); storage.setItem(key, value); }
    return value;
  }
  function browser() {
    var ua = navigator.userAgent || "";
    if (/Edg\//.test(ua)) return "Edge";
    if (/Firefox\//.test(ua)) return "Firefox";
    if (/Chrome\//.test(ua)) return "Chrome";
    if (/Safari\//.test(ua)) return "Safari";
    return "Other";
  }
  function send() {
    if (localStorage.getItem(consentKey) !== "granted") return;
    var width = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
    var device = width < 600 ? "mobile" : width < 1024 ? "tablet" : "desktop";
    var query = new URLSearchParams(location.search);
    var payload = {
      visitorId: stored(localStorage, visitorKey),
      sessionId: stored(sessionStorage, sessionKey),
      pageUrl: location.href,
      pageTitle: document.title || "",
      referrerUrl: document.referrer || "",
      utmSource: query.get("utm_source") || "",
      utmMedium: query.get("utm_medium") || "",
      utmCampaign: query.get("utm_campaign") || "",
      deviceType: device,
      browserFamily: browser(),
      consent: true
    };
    fetch(endpoint, { method: "POST", mode: "cors", credentials: "omit", keepalive: true,
      headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: JSON.stringify(payload) }).catch(function () {});
  }
  window.EkhayaAnalyticsConsent = {
    grant: function () { localStorage.setItem(consentKey, "granted"); send(); },
    revoke: function () {
      localStorage.removeItem(consentKey);
      localStorage.removeItem(visitorKey);
      sessionStorage.removeItem(sessionKey);
    }
  };
  if (localStorage.getItem(consentKey) === "granted") send();
})();`;
  return new Response(source, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
