package com.modagir.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Restores Do Not Disturb when a focus session ends while the app is in the background or closed. The system also
 * calls it after a restart, an update of the app and when the user allows alarms on the minute: the alarm is then set again.
 */
public class FocusModeRestoreReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent.getAction() != null) FocusMode.resume(context);
        else FocusMode.restore(context);
    }
}
