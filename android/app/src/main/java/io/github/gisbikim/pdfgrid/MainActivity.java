package io.github.gisbikim.pdfgrid;

import android.app.Activity;
import android.content.*;
import android.database.Cursor;
import android.graphics.*;
import android.graphics.pdf.*;
import android.net.Uri;
import android.os.*;
import android.print.*;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

public class MainActivity extends Activity {
    private static final String ORIGIN = "https://pdfgrid.local";
    private static final int PICK = 20, SAVE = 21;
    private static final long LIMIT = 150L * 1024 * 1024;
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private final Map<String, Uri> incoming = new ConcurrentHashMap<>();
    private final ArrayList<Uri> pending = new ArrayList<>();
    private boolean ready, immersive;
    private File output;
    private volatile File saveFile;
    private OutputStream stream;
    private long expected, written;
    private String outputName, outputKind;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        web.setBackgroundColor(Color.rgb(23,27,32));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(true);
        web.addJavascriptInterface(new Bridge(), "PDFGridAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!isLocal(uri)) return denied();
                String path = uri.getPath();
                if (path == null || path.contains("..")) return denied();
                try {
                    if (path.startsWith("/incoming/")) {
                        Uri source = incoming.get(path);
                        if (source == null) return denied();
                        InputStream in = getContentResolver().openInputStream(source);
                        return in == null ? denied() : new WebResourceResponse("application/pdf", null, in);
                    }
                    if (path.endsWith("/")) path += "index.html";
                    return new WebResourceResponse(mime(path), path.matches(".*\\.(html|js|css|json|txt|svg)$") ? "UTF-8" : null,
                            getAssets().open(path.substring(1)));
                } catch (Exception ex) { return denied(); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (isLocal(request.getUrl())) return false;
                if (request.isForMainFrame() && request.hasGesture()) external(request.getUrl());
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/pdf").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(intent, PICK); }
                catch (ActivityNotFoundException ex) { picker.onReceiveValue(null); picker = null; return false; }
                return true;
            }
            @Override public boolean onCreateWindow(WebView view, boolean dialog, boolean gesture, Message result) {
                if (!gesture) return false;
                WebView temporary = new WebView(MainActivity.this);
                temporary.setWebViewClient(new WebViewClient() {
                    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                        external(req.getUrl()); v.destroy(); return true;
                    }
                });
                ((WebView.WebViewTransport)result.obj).setWebView(temporary);
                result.sendToTarget();
                return true;
            }
        });
        web.setDownloadListener((url, agent, disposition, type, length) -> toast("PDF Grid의 저장 버튼을 사용해 주세요."));
        readIntent(getIntent());
        web.loadUrl(ORIGIN + "/");
    }
    private static boolean isLocal(Uri uri) {
        return "https".equals(uri.getScheme()) && "pdfgrid.local".equals(uri.getHost()) && uri.getPort() == -1;
    }
    private static WebResourceResponse denied() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(),
                new ByteArrayInputStream(new byte[0]));
    }
    private static String mime(String path) {
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "application/javascript";
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".pdf")) return "application/pdf";
        return "application/octet-stream";
    }
    private void external(Uri uri) {
        if (!"https".equals(uri.getScheme()) && !"http".equals(uri.getScheme()) && !"mailto".equals(uri.getScheme())) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (ActivityNotFoundException ex) { toast("외부 앱을 열 수 없습니다."); }
    }
    private void toast(String message) { runOnUiThread(() -> Toast.makeText(this, message, Toast.LENGTH_SHORT).show()); }
    @Override protected void onNewIntent(Intent intent) { super.onNewIntent(intent); setIntent(intent); readIntent(intent); drain(); }
    private void readIntent(Intent intent) {
        if (Intent.ACTION_VIEW.equals(intent.getAction())) addIncoming(intent.getData());
        else if (Intent.ACTION_SEND.equals(intent.getAction())) addIncoming(intent.getParcelableExtra(Intent.EXTRA_STREAM));
        else if (Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) {
            ArrayList<Uri> uris = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (uris != null) for (Uri uri : uris) addIncoming(uri);
        }
    }
    private void addIncoming(Uri uri) { if (uri != null && "content".equals(uri.getScheme())) pending.add(uri); }
    private String displayName(Uri uri) {
        try (Cursor cursor = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && cursor.getString(0) != null) return cursor.getString(0);
        } catch (Exception ignored) {}
        return "document.pdf";
    }
    private void drain() {
        if (!ready) return;
        for (Uri uri : pending) {
            String path = "/incoming/" + UUID.randomUUID();
            incoming.put(path, uri);
            web.evaluateJavascript("window.androidOpenPDF(" + JSONObject.quote(ORIGIN + path) + "," + JSONObject.quote(displayName(uri)) + ")", null);
        }
        pending.clear();
    }
    private void setFullscreen(boolean value) {
        immersive = value;
        getWindow().getDecorView().setSystemUiVisibility(value ? View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : 0);
    }
    @Override public void onBackPressed() {
        if (immersive) { setFullscreen(false); web.evaluateJavascript("window.androidFullscreenChanged(false)", null); }
        else super.onBackPressed();
    }
    private final class Bridge {
        @JavascriptInterface public void ready() { runOnUiThread(() -> { ready = true; drain(); }); }
        @JavascriptInterface public void releaseIncoming(String url) { incoming.remove(Uri.parse(url).getPath()); }
        @JavascriptInterface public void notify(String text) { toast(text); }
        @JavascriptInterface public void fullscreen(boolean value) { runOnUiThread(() -> setFullscreen(value)); }
        @JavascriptInterface public synchronized boolean begin(String name, String kind, long length) {
            if (stream != null || saveFile != null || length < 1 || length > LIMIT || !("save".equals(kind) || "print".equals(kind))) return false;
            try {
                output = File.createTempFile("pdfgrid-", ".tmp", getCacheDir());
                stream = new BufferedOutputStream(new FileOutputStream(output));
                outputName = new File(name).getName().replaceAll("[\\p{Cntrl}]", "_");
                if (outputName.isEmpty()) outputName = "document.pdf";
                outputKind = kind; expected = length; written = 0;
                return true;
            } catch (IOException ex) { abort(); return false; }
        }
        @JavascriptInterface public synchronized boolean append(String data) {
            if (stream == null || data.length() > 300000) return false;
            try {
                byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                if (written + bytes.length > expected) return false;
                stream.write(bytes); written += bytes.length; return true;
            } catch (Exception ex) { return false; }
        }
        @JavascriptInterface public synchronized boolean finish() {
            if (stream == null || written != expected) { abort(); return false; }
            try { stream.close(); } catch (IOException ex) { abort(); return false; }
            stream = null;
            File file = output; String name = outputName, kind = outputKind; output = null;
            if ("save".equals(kind)) saveFile = file;
            runOnUiThread(() -> {
                if ("print".equals(kind)) {
                    try { ((PrintManager)getSystemService(PRINT_SERVICE)).print(name, new PdfAdapter(file), null); }
                    catch (Exception ex) { file.delete(); toast("인쇄를 시작하지 못했습니다."); }
                } else {
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(name.toLowerCase(Locale.ROOT).endsWith(".zip") ? "application/zip" : "application/pdf")
                            .putExtra(Intent.EXTRA_TITLE, name);
                    try { startActivityForResult(intent, SAVE); }
                    catch (Exception ex) { file.delete(); saveFile = null; toast("저장 위치를 선택할 수 없습니다."); }
                }
            });
            return true;
        }
        @JavascriptInterface public synchronized void abort() {
            if (stream != null) try { stream.close(); } catch (IOException ignored) {}
            stream = null;
            if (output != null) output.delete();
            output = null;
        }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        if (request == PICK && picker != null) {
            ValueCallback<Uri[]> callback = picker; picker = null;
            callback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        } else if (request == SAVE && saveFile != null) {
            File file = saveFile; saveFile = null;
            Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
            if (uri == null) { file.delete(); return; }
            new Thread(() -> {
                try (InputStream in = new FileInputStream(file); OutputStream out = getContentResolver().openOutputStream(uri, "w")) {
                    if (out == null) throw new IOException("No output");
                    byte[] buffer = new byte[65536]; int n;
                    while ((n = in.read(buffer)) != -1) out.write(buffer,0,n);
                    toast("파일을 저장했습니다.");
                } catch (IOException ex) { toast("파일 저장 실패"); }
                finally { file.delete(); }
            }).start();
        }
    }
    private final class PdfAdapter extends PrintDocumentAdapter {
        final File file;
        PdfRenderer renderer;
        PdfAdapter(File file) { this.file = file; }
        @Override public void onLayout(PrintAttributes oldAttrs, PrintAttributes newAttrs, CancellationSignal cancel, LayoutResultCallback callback, Bundle extras) {
            if (cancel.isCanceled()) { callback.onLayoutCancelled(); return; }
            try {
                if (renderer == null) {
                    ParcelFileDescriptor fd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
                    try { renderer = new PdfRenderer(fd); } catch (Exception ex) { fd.close(); throw ex; }
                }
                callback.onLayoutFinished(new PrintDocumentInfo.Builder("PDF Grid.pdf").setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                        .setPageCount(renderer.getPageCount()).build(), !newAttrs.equals(oldAttrs));
            } catch (Exception ex) { callback.onLayoutFailed("PDF를 인쇄할 수 없습니다."); }
        }
        @Override public void onWrite(PageRange[] ranges, ParcelFileDescriptor destination, CancellationSignal cancel, WriteResultCallback callback) {
            ArrayList<PageRange> actual = new ArrayList<>();
            PdfDocument doc = new PdfDocument();
            try (OutputStream out = new FileOutputStream(destination.getFileDescriptor())) {
                for (int i = 0; i < renderer.getPageCount(); i++) {
                    if (cancel.isCanceled()) { callback.onWriteCancelled(); return; }
                    boolean selected = false;
                    for (PageRange range : ranges) if (i >= range.getStart() && i <= range.getEnd()) selected = true;
                    if (!selected) continue;
                    try (PdfRenderer.Page source = renderer.openPage(i)) {
                        int w = source.getWidth(), h = source.getHeight();
                        float scale = Math.min(2f, 4096f / Math.max(w,h));
                        Bitmap bitmap = Bitmap.createBitmap(Math.max(1,Math.round(w*scale)), Math.max(1,Math.round(h*scale)), Bitmap.Config.ARGB_8888);
                        try {
                            bitmap.eraseColor(Color.WHITE);
                            source.render(bitmap,null,null,PdfRenderer.Page.RENDER_MODE_FOR_PRINT);
                            PdfDocument.Page page = doc.startPage(new PdfDocument.PageInfo.Builder(w,h,i+1).create());
                            page.getCanvas().drawBitmap(bitmap,null,new Rect(0,0,w,h),new Paint(Paint.FILTER_BITMAP_FLAG));
                            doc.finishPage(page);
                        } finally { bitmap.recycle(); }
                    }
                    actual.add(new PageRange(i,i));
                }
                doc.writeTo(out);
                callback.onWriteFinished(actual.toArray(new PageRange[0]));
            } catch (Exception ex) { callback.onWriteFailed("인쇄 파일 생성 실패"); }
            finally { doc.close(); }
        }
        @Override public void onFinish() { if (renderer != null) renderer.close(); file.delete(); }
    }
}
