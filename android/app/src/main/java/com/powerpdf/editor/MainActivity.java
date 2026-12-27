package com.powerpdf.editor;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import java.util.LinkedHashSet;
import java.util.Set;

public class MainActivity extends BridgeActivity {
    private ValueCallback<Uri[]> pendingFiles;
    private final ActivityResultLauncher<Intent> documentPicker = registerForActivityResult(
        new ActivityResultContracts.StartActivityForResult(), this::selectedFiles
    );

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(DocumentExport.class);
        super.onCreate(savedInstanceState);
        getBridge().getWebView().setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pendingFiles != null) {
                    callback.onReceiveValue(null);
                    return true;
                }
                pendingFiles = callback;
                Set<String> types = new LinkedHashSet<>();
                for (String entry : params.getAcceptTypes()) {
                    for (String value : entry.split(",")) {
                        String type = value.trim();
                        if (type.startsWith(".")) {
                            type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(type.substring(1));
                        }
                        if (type != null && type.contains("/")) types.add(type);
                    }
                }
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(types.size() == 1 ? types.iterator().next() : "*/*")
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                if (types.size() > 1) intent.putExtra(Intent.EXTRA_MIME_TYPES, types.toArray(new String[0]));
                try {
                    documentPicker.launch(intent);
                } catch (RuntimeException unavailable) {
                    completePicker(null);
                }
                return true;
            }
        });
    }

    private void selectedFiles(ActivityResult result) {
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null) {
            completePicker(null);
            return;
        }
        Set<Uri> uris = new LinkedHashSet<>();
        ClipData selection = data.getClipData();
        if (selection != null) {
            for (int index = 0; index < selection.getItemCount(); index++) {
                addContentUri(uris, selection.getItemAt(index).getUri());
            }
        } else {
            addContentUri(uris, data.getData());
        }
        completePicker(uris.isEmpty() ? null : uris.toArray(new Uri[0]));
    }

    private static void addContentUri(Set<Uri> uris, Uri uri) {
        if (uri != null && ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) uris.add(uri);
    }

    private void completePicker(Uri[] uris) {
        ValueCallback<Uri[]> callback = pendingFiles;
        pendingFiles = null;
        if (callback != null) callback.onReceiveValue(uris);
    }

    @Override
    public void onDestroy() {
        completePicker(null);
        super.onDestroy();
    }
}
