package com.modagir.app;

import android.content.Intent;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** JS bridge for {@link FocusMode}. Mirrors src/focus-mode.js. */
@CapacitorPlugin(name = "FocusMode")
public class FocusModePlugin extends Plugin {

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject result = new JSObject();
        result.put("platform", "android");
        result.put("dnd", true);
        result.put("permission", FocusMode.hasPermission(getContext()) ? "granted" : "prompt");
        result.put("active", FocusMode.isActive(getContext()));
        result.put("dndOn", FocusMode.isDndOn(getContext()));
        call.resolve(result);
    }

    /** Opens the system screen where the user allows Moda Gir to control Do Not Disturb. */
    @PluginMethod
    public void requestPermission(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Ayarlar açılamadı.", "UNAVAILABLE", error);
        }
    }

    /**
     * Opens the system Do Not Disturb screen directly. ZEN_MODE_PRIORITY_SETTINGS is the public
     * action (API 23+); some OEM builds lack it, so the hidden "android.settings.ZEN_MODE_SETTINGS"
     * and then the access screen are tried before giving up.
     */
    @PluginMethod
    public void openSettings(PluginCall call) {
        String[] actions = {
            Settings.ACTION_ZEN_MODE_PRIORITY_SETTINGS,
            "android.settings.ZEN_MODE_SETTINGS",
            Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS,
        };
        for (String action : actions) {
            try {
                getActivity().startActivity(new Intent(action));
                call.resolve();
                return;
            } catch (Exception ignored) {
                // Not available on this device: try the next screen.
            }
        }
        call.reject("Ayarlar açılamadı.", "UNAVAILABLE");
    }

    @PluginMethod
    public void enable(PluginCall call) {
        Double until = call.getDouble("until", 0.0);
        FocusMode.Result outcome = FocusMode.enable(getContext(), until == null ? 0L : until.longValue());
        JSObject result = new JSObject();
        String state = "needs-permission";
        if (outcome == FocusMode.Result.ENABLED) state = "on";
        else if (outcome == FocusMode.Result.ALREADY_ON) state = "already-on";
        result.put("state", state);
        call.resolve(result);
    }

    /** Home screen toggle "off": Do Not Disturb off, whoever turned it on. */
    @PluginMethod
    public void disable(PluginCall call) {
        FocusMode.disable(getContext());
        call.resolve();
    }

    @PluginMethod
    public void restore(PluginCall call) {
        FocusMode.restore(getContext());
        call.resolve();
    }
}
