package com.modagir.app;

import android.content.pm.ActivityInfo;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Screen orientation (src/orientation.js); the Android side of ios/App/App/OrientationPlugin.swift. */
@CapacitorPlugin(name = "ModaGirOrientation")
public class OrientationPlugin extends Plugin {

    @PluginMethod
    public void setMode(PluginCall call) {
        String mode = call.getString("mode", "portrait");
        int orientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
        if ("free".equals(mode)) orientation = ActivityInfo.SCREEN_ORIENTATION_USER; // follows the phone and its rotation lock
        else if ("landscape".equals(mode)) orientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
        int chosen = orientation;
        getActivity().runOnUiThread(() -> {
            getActivity().setRequestedOrientation(chosen);
            call.resolve();
        });
    }
}
