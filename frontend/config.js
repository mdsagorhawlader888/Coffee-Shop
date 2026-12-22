// Aether Coffee — Runtime API Configuration
// Auto-targets local Node/MySQL API on localhost/127.0.0.1.
// In production, replace "" with your deployed Node/MySQL API URL (e.g. "https://api.yourdomain.com").
(function () {
  var isLocal =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";
  var override = "";
  try {
    override = window.localStorage.getItem("aether-api-base") || "";
  } catch (e) {}
  window.AETHER_API_BASE = override || (isLocal ? "http://127.0.0.1:3001" : "");
})();
