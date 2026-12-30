/*
 * Rise and Grin for Android. When the phone has been turned on, sends a notification that opens the app, if you
 * switched that on in the settings. (Android does not let an app open itself.)
 * Copyright (C) 2026 Carol and Josh (jhdrummer3). GNU AGPL v3 or later.
 */
package com.carolweeks.riseandgrin;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import java.util.Calendar;

public class BootReceiver extends BroadcastReceiver {
    static final String PREFS = "start", ON = "on";

    @Override
    public void onReceive(Context c, Intent i) {
        if (!Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())) return;
        if (!c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(ON, false)) return;
        NotificationManager m = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        m.createNotificationChannel(new NotificationChannel("hello", "Hello when the phone is turned on", NotificationManager.IMPORTANCE_DEFAULT));
        int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        String part = h >= 4 && h < 12 ? "morning" : h >= 12 && h < 17 ? "afternoon" : "evening";
        PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE);
        m.notify(1, new Notification.Builder(c, "hello").setSmallIcon(R.drawable.smile).setContentTitle("Good " + part + "!")
            .setContentText("A new joke and a Bible verse are waiting. Touch to open.").setContentIntent(open).setAutoCancel(true).build());
    }
}
