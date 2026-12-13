package app.evergreen;

import android.app.Activity;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Serves assets/www to the page from the app's private origin. Nothing else is reachable. */
class Client extends WebViewClient {
    private final Activity act;
    Client(Activity a) { act = a; }
    private static WebResourceResponse missing() { return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", new HashMap<String, String>(), null); }
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        if (!MainActivity.HOST.equals(r.getUrl().getHost())) return missing();
        String path = r.getUrl().getPath();
        if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
        try {
            InputStream in = act.getAssets().open("www" + path);
            Map<String, String> h = new HashMap<String, String>();
            h.put("Cache-Control", "no-cache");
            h.put("Access-Control-Allow-Origin", "*");
            String m = MainActivity.mime(path);
            return new WebResourceResponse(m, m.startsWith("text/") || m.endsWith("json") ? "utf-8" : null, 200, "OK", h, in);
        } catch (Exception e) { return missing(); }
    }
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !MainActivity.HOST.equals(r.getUrl().getHost()); }
}
