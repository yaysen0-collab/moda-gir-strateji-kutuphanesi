package com.modagir.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Restores Do Not Disturb when a focus session ends while the app is in the background or closed. */
public class FocusModeRestoreReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        FocusMode.restore(context);
    }
}
