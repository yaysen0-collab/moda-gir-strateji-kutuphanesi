package com.modagir.app;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

/**
 * Turns Do Not Disturb on for a focus session and restores the previous state afterwards.
 *
 * The app only ever undoes what it did itself: if DND was already on when the session started,
 * or the user changed it during the session, it is left alone.
 */
final class FocusMode {

    enum Result { ENABLED, ALREADY_ON, NO_PERMISSION }

    private static final String PREFS = "modagir_focus_mode";
    private static final String KEY_ACTIVE = "active";
    private static final String KEY_PREVIOUS = "previousFilter";
    private static final int ALARM_REQUEST = 4201;

    private FocusMode() {}

    static boolean hasPermission(Context context) {
        return manager(context).isNotificationPolicyAccessGranted();
    }

    static boolean isActive(Context context) {
        return prefs(context).getBoolean(KEY_ACTIVE, false);
    }

    /** Whether Do Not Disturb is on right now, whoever switched it on. */
    static boolean isDndOn(Context context) {
        int filter = manager(context).getCurrentInterruptionFilter();
        return filter != NotificationManager.INTERRUPTION_FILTER_ALL && filter != NotificationManager.INTERRUPTION_FILTER_UNKNOWN;
    }

    /** The home screen toggle: switches Do Not Disturb off, even if it was not the app that turned it on. */
    static void disable(Context context) {
        cancelRestore(context);
        NotificationManager manager = manager(context);
        if (manager.isNotificationPolicyAccessGranted()) manager.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL);
        prefs(context).edit().putBoolean(KEY_ACTIVE, false).apply();
    }

    /** @param untilMillis wall-clock time to restore automatically, even if the app is closed (0 = never). */
    static Result enable(Context context, long untilMillis) {
        NotificationManager manager = manager(context);
        if (!manager.isNotificationPolicyAccessGranted()) return Result.NO_PERMISSION;

        SharedPreferences prefs = prefs(context);
        if (!prefs.getBoolean(KEY_ACTIVE, false)) {
            int current = manager.getCurrentInterruptionFilter();
            if (current != NotificationManager.INTERRUPTION_FILTER_ALL) return Result.ALREADY_ON;
            prefs.edit().putBoolean(KEY_ACTIVE, true).putInt(KEY_PREVIOUS, current).apply();
            // "Priority only" keeps the user's own exceptions (alarms, starred contacts, repeat callers).
            manager.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
        }
        scheduleRestore(context, untilMillis);
        return Result.ENABLED;
    }

    static void restore(Context context) {
        cancelRestore(context);
        SharedPreferences prefs = prefs(context);
        if (!prefs.getBoolean(KEY_ACTIVE, false)) return;
        NotificationManager manager = manager(context);
        if (manager.isNotificationPolicyAccessGranted()
            && manager.getCurrentInterruptionFilter() == NotificationManager.INTERRUPTION_FILTER_PRIORITY) {
            manager.setInterruptionFilter(prefs.getInt(KEY_PREVIOUS, NotificationManager.INTERRUPTION_FILTER_ALL));
        }
        prefs.edit().putBoolean(KEY_ACTIVE, false).apply();
    }

    private static void scheduleRestore(Context context, long untilMillis) {
        cancelRestore(context);
        if (untilMillis <= System.currentTimeMillis()) return;
        // Inexact is fine here: a minute or two of extra silence is harmless and needs no exact-alarm permission.
        alarms(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, untilMillis, restoreIntent(context));
    }

    private static void cancelRestore(Context context) {
        alarms(context).cancel(restoreIntent(context));
    }

    private static PendingIntent restoreIntent(Context context) {
        Intent intent = new Intent(context, FocusModeRestoreReceiver.class);
        return PendingIntent.getBroadcast(
            context, ALARM_REQUEST, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static NotificationManager manager(Context context) {
        return (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
    }

    private static AlarmManager alarms(Context context) {
        return (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
}
