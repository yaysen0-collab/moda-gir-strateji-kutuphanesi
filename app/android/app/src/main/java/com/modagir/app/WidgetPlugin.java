package com.modagir.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Hands the running session and the language to the home screen widget (src/widget.js). */
@CapacitorPlugin(name = "ModaGirWidget")
public class WidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        ModaGirWidget.save(
            getContext(),
            call.getData().optLong("startedAt"),
            call.getData().optLong("endsAt"),
            call.getData().optInt("pausedSeconds"),
            call.getString("lang", "en")
        );
        call.resolve();
    }

    /** { can: the launcher can add the widget from inside the app, added: one is on the home screen }. */
    @PluginMethod
    public void status(PluginCall call) {
        AppWidgetManager manager = AppWidgetManager.getInstance(getContext());
        JSObject result = new JSObject();
        result.put("can", manager.isRequestPinAppWidgetSupported());
        result.put("added", manager.getAppWidgetIds(widget()).length > 0);
        call.resolve(result);
    }

    /** Shows the system's "add to home screen" card. */
    @PluginMethod
    public void add(PluginCall call) {
        if (AppWidgetManager.getInstance(getContext()).requestPinAppWidget(widget(), null, null)) call.resolve();
        else call.reject("Not supported by this launcher", "UNAVAILABLE");
    }

    private ComponentName widget() {
        return new ComponentName(getContext(), ModaGirWidget.class);
    }
}
