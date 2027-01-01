package com.modagir.app;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** JS bridge for {@link FocusMode}. Used by src/silence.js. */
@CapacitorPlugin(name = "FocusMode")
public class FocusModePlugin extends Plugin {

    /** The system drops alarms when the app is force-stopped or loses the alarm permission: set again on opening. */
    @Override
    public void load() {
        FocusMode.resume(getContext());
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject result = new JSObject();
        result.put("platform", "android");
        result.put("dnd", true);
        result.put("permission", FocusMode.hasPermission(getContext()) ? "granted" : "prompt");
        result.put("active", FocusMode.isActive(getContext()));
        result.put("dndOn", FocusMode.isDndOn(getContext()));
        result.put("exact", FocusMode.canBeExact(getContext()));
        call.resolve(result);
    }

    /**
     * Opens the system screen where the user allows the app to control Do Not Disturb: the app's own switch
     * where the phone has that screen, else the list of apps.
     */
    @PluginMethod
    public void requestPermission(PluginCall call) {
        Intent own = new Intent("android.settings.NOTIFICATION_POLICY_ACCESS_DETAIL_SETTINGS")
            .setData(Uri.parse("package:" + getContext().getPackageName()));
        openFirst(call, own, new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS));
    }

    private void openFirst(PluginCall call, Intent... screens) {
        for (Intent screen : screens) {
            try {
                getActivity().startActivity(screen);
                call.resolve();
                return;
            } catch (Exception ignored) {
                // Not available on this device: try the next screen.
            }
        }
        call.reject("No settings screen", "UNAVAILABLE");
    }

    @PluginMethod
    public void enable(PluginCall call) {
        // Not call.getDouble(): it does not see whole numbers as large as a time in milliseconds.
        FocusMode.Result outcome = FocusMode.enable(getContext(), call.getData().optLong("until"));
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
