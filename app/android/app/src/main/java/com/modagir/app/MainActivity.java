package com.modagir.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebSettings;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final int MAX_TEXT_ZOOM = 150;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        // Reopened from the recent apps list, Android hands over the old intent once more. Without this the widget's
        // "Start Focus" (or a notification that was tapped yesterday) would happen again.
        boolean fromHistory = (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (savedInstanceState != null || fromHistory) setIntent(new Intent(Intent.ACTION_MAIN));
        // App-local plugins must be registered before the bridge starts.
        registerPlugin(FocusModePlugin.class);
        registerPlugin(NativeCalendarPlugin.class);
        registerPlugin(OrientationPlugin.class);
        registerPlugin(WidgetPlugin.class);
        super.onCreate(savedInstanceState);
        // The pages follow the phone's text size up to 150 %; beyond that, buttons and bars would no longer fit on a phone.
        WebSettings settings = getBridge().getWebView().getSettings();
        settings.setTextZoom(Math.min(settings.getTextZoom(), MAX_TEXT_ZOOM));
    }
}
