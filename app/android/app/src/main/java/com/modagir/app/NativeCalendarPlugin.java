package com.modagir.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.provider.CalendarContract;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Opens the device's own calendar app on its "new event" screen, already filled in
 * (title, start, end, description, shown as busy). The user confirms with one tap there.
 * No calendar permission is needed: the calendar app writes the event, not Moda Gir.
 */
@CapacitorPlugin(name = "NativeCalendar")
public class NativeCalendarPlugin extends Plugin {

    @PluginMethod
    public void insert(PluginCall call) {
        long begin = call.getData().optLong("begin");
        long end = call.getData().optLong("end");
        if (begin == 0 || end == 0) {
            call.reject("Start and end are needed", "INVALID");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_INSERT)
            .setData(CalendarContract.Events.CONTENT_URI)
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, begin)
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, end)
            .putExtra(CalendarContract.Events.TITLE, call.getString("title", ""))
            .putExtra(CalendarContract.Events.DESCRIPTION, call.getString("description", ""))
            .putExtra(CalendarContract.Events.AVAILABILITY, CalendarContract.Events.AVAILABILITY_BUSY);
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException error) {
            call.reject("No calendar app", "UNAVAILABLE", error);
        }
    }
}
