package com.modagir.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Home screen widget; the Android twin of ios/App/ModaGirWidget/ModaGirWidget.swift.
 *   Small:  "Break the first 30 seconds" (or the running session's time); a tap opens modagir://focus,
 *           where the clock starts at once.
 *   Wide:   the starting ritual on the left, "Random Focus" (modagir://random) and "Start Focus"
 *           (modagir://focus) on the right.
 * The app saves the session and its language here (WidgetPlugin); the running time is drawn by a Chronometer,
 * so the widget needs no refreshes while it counts.
 */
public class ModaGirWidget extends AppWidgetProvider {

    private static final String PREFS = "modagir_widget";
    private static final String ACTION_REFRESH = "com.modagir.app.WIDGET_REFRESH";
    /** The app ends a forgotten counting-up session here (OPEN_MAX_MS in src/timer.js). */
    private static final long OPEN_LIMIT_MS = 8 * 60 * 60 * 1000L;
    private static final int WIDE_FROM_DP = 230;

    static void save(Context context, long startedAt, long endsAt, int pausedSeconds, String lang) {
        prefs(context).edit()
            .putLong("startedAt", startedAt * 1000)
            .putLong("endsAt", endsAt * 1000)
            .putInt("pausedSeconds", pausedSeconds)
            .putString("lang", lang)
            .apply();
        refresh(context);
    }

    private static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        draw(context, manager, manager.getAppWidgetIds(new ComponentName(context, ModaGirWidget.class)));
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (ACTION_REFRESH.equals(intent.getAction())) refresh(context);
        else super.onReceive(context, intent);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        draw(context, manager, ids);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        draw(context, manager, new int[] { id });
    }

    private static void draw(Context context, AppWidgetManager manager, int[] ids) {
        if (ids.length == 0) return;
        State state = State.read(context);
        for (int id : ids) {
            RemoteViews views;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                // The launcher picks the one that fits, also while the widget is being resized.
                Map<SizeF, RemoteViews> sizes = new LinkedHashMap<>();
                sizes.put(new SizeF(100, 100), face(context, state, false));
                sizes.put(new SizeF(WIDE_FROM_DP, 100), face(context, state, true));
                views = new RemoteViews(sizes);
            } else {
                int width = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, WIDE_FROM_DP);
                views = face(context, state, width >= WIDE_FROM_DP);
            }
            manager.updateAppWidget(id, views);
        }
        // Back to the idle face when the session ends, without waiting for the app.
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent end = PendingIntent.getBroadcast(
            context, 0, new Intent(context, ModaGirWidget.class).setAction(ACTION_REFRESH),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.cancel(end);
        long at = state.end();
        if (at == 0) return;
        if (FocusMode.canBeExact(context)) alarms.setExact(AlarmManager.RTC, at, end);
        else alarms.set(AlarmManager.RTC, at, end);
    }

    private static RemoteViews face(Context context, State state, boolean wide) {
        RemoteViews views = new RemoteViews(context.getPackageName(), wide ? R.layout.widget_wide : R.layout.widget_small);
        boolean tr = state.turkish;
        boolean paused = state.pausedSeconds > 0;
        boolean running = state.end() > 0 || paused;
        views.setViewVisibility(R.id.widget_idle, running ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.widget_session, running ? View.VISIBLE : View.GONE);

        if (wide) {
            views.setTextViewText(R.id.widget_kicker,
                paused ? (tr ? "Kaset bekliyor" : "Tape is waiting")
                    : running ? (tr ? "Kaset dönüyor" : "Tape is rolling")
                    : (tr ? "Günün başlangıç ritüeli" : "Today's starting ritual"));
            views.setTextViewText(R.id.widget_rule, tr ? "30 saniye kuralı:" : "The 30-second rule:");
            views.setTextViewText(R.id.widget_just_start, tr ? "Sadece başla." : "Just start.");
            views.setTextViewText(R.id.widget_random_text, tr ? "Rastgele Odak" : "Random Focus");
            views.setTextViewText(R.id.widget_start_text, running ? (tr ? "Saati Aç" : "Open Clock") : (tr ? "Odak Başlat" : "Start Focus"));
            views.setOnClickPendingIntent(R.id.widget_random, open(context, "random"));
            views.setOnClickPendingIntent(R.id.widget_start, open(context, "focus"));
        } else {
            views.setTextViewText(R.id.widget_idle, tr ? "İlk 30 saniyeyi kır" : "Break the first 30 seconds");
            views.setTextViewText(R.id.widget_badge, (tr ? "Moda Gir" : "Taped In") + " ▶");
        }
        views.setOnClickPendingIntent(android.R.id.background, open(context, "focus"));

        if (!running) return views;
        views.setViewVisibility(R.id.widget_clock, paused ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.widget_paused, paused ? View.VISIBLE : View.GONE);
        if (paused) {
            views.setTextViewText(R.id.widget_paused, clock(state.pausedSeconds));
            views.setTextViewText(R.id.widget_state, tr ? "Duraklatıldı" : "Paused");
            return views;
        }
        boolean up = state.startedAt > 0;
        long base = SystemClock.elapsedRealtime() + (up ? state.startedAt : state.endsAt) - System.currentTimeMillis();
        views.setChronometerCountDown(R.id.widget_clock, !up);
        views.setChronometer(R.id.widget_clock, base, null, true);
        views.setTextViewText(R.id.widget_state, up ? (tr ? "odaktasın" : "in focus") : (tr ? "kaldı" : "left"));
        return views;
    }

    private static String clock(int seconds) {
        return seconds >= 3600
            ? String.format(Locale.ROOT, "%d:%02d:%02d", seconds / 3600, seconds / 60 % 60, seconds % 60)
            : String.format(Locale.ROOT, "%02d:%02d", seconds / 60, seconds % 60);
    }

    /** An address the app already knows (src/silence.js). */
    private static PendingIntent open(Context context, String host) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("modagir://" + host), context, MainActivity.class);
        return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** The saved session, or nothing if it has ended meanwhile. */
    private static final class State {

        final long startedAt; // counts up from here (ms), or 0
        final long endsAt; // counts down to here (ms), or 0
        final int pausedSeconds;
        final boolean turkish;

        private State(long startedAt, long endsAt, int pausedSeconds, boolean turkish) {
            this.startedAt = startedAt;
            this.endsAt = endsAt;
            this.pausedSeconds = pausedSeconds;
            this.turkish = turkish;
        }

        long end() {
            return endsAt > 0 ? endsAt : startedAt > 0 ? startedAt + OPEN_LIMIT_MS : 0;
        }

        static State read(Context context) {
            SharedPreferences saved = prefs(context);
            long now = System.currentTimeMillis();
            long started = saved.getLong("startedAt", 0);
            long ends = saved.getLong("endsAt", 0);
            // Until the app has been opened once: the phone's language.
            String lang = saved.getString("lang", Locale.getDefault().getLanguage());
            return new State(
                started > 0 && started + OPEN_LIMIT_MS > now ? started : 0,
                ends > now ? ends : 0,
                saved.getInt("pausedSeconds", 0),
                "tr".equals(lang)
            );
        }
    }
}
