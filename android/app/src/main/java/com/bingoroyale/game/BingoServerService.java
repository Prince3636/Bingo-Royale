package com.bingoroyale.game;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;

import androidx.core.app.NotificationCompat;

public class BingoServerService extends Service {
    private static final String TAG = "BingoServerService";
    private static final String CHANNEL_ID = "bingo_local_server_channel";
    private static final int NOTIFICATION_ID = 87651;

    public static final String ACTION_START = "com.bingoroyale.game.ACTION_START_SERVER";
    public static final String ACTION_UPDATE = "com.bingoroyale.game.ACTION_UPDATE_SERVER";
    public static final String ACTION_STOP = "com.bingoroyale.game.ACTION_STOP_SERVER";

    public static final String EXTRA_ROOM_CODE = "extra_room_code";
    public static final String EXTRA_PORT = "extra_port";
    public static final String EXTRA_PLAYERS = "extra_players";
    public static final String EXTRA_MAX_PLAYERS = "extra_max_players";

    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;

    public static void start(Context context, String roomCode, int port) {
        try {
            Intent intent = new Intent(context, BingoServerService.class);
            intent.setAction(ACTION_START);
            intent.putExtra(EXTRA_ROOM_CODE, roomCode);
            intent.putExtra(EXTRA_PORT, port);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent);
            } else {
                context.startService(intent);
            }
        } catch (Exception e) {
            Log.e(TAG, "Failed to start BingoServerService: " + e.getMessage());
        }
    }

    public static void update(Context context, String roomCode, int players, int maxPlayers) {
        try {
            Intent intent = new Intent(context, BingoServerService.class);
            intent.setAction(ACTION_UPDATE);
            intent.putExtra(EXTRA_ROOM_CODE, roomCode);
            intent.putExtra(EXTRA_PLAYERS, players);
            intent.putExtra(EXTRA_MAX_PLAYERS, maxPlayers);
            context.startService(intent);
        } catch (Exception e) {
            Log.w(TAG, "Failed to update BingoServerService: " + e.getMessage());
        }
    }

    public static void stop(Context context) {
        try {
            Intent intent = new Intent(context, BingoServerService.class);
            intent.setAction(ACTION_STOP);
            context.startService(intent);
        } catch (Exception e) {
            Log.w(TAG, "Failed to stop BingoServerService: " + e.getMessage());
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;

        String action = intent.getAction();
        if (ACTION_START.equals(action)) {
            String roomCode = intent.getStringExtra(EXTRA_ROOM_CODE);
            if (roomCode == null) roomCode = "LOCAL";
            int port = intent.getIntExtra(EXTRA_PORT, 8765);

            Notification notification = buildNotification(roomCode, 1, 5, port);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);
                } else {
                    startForeground(NOTIFICATION_ID, notification);
                }
            } catch (Exception e) {
                Log.e(TAG, "startForeground failed: " + e.getMessage());
            }

            acquireLocks();
        } else if (ACTION_UPDATE.equals(action)) {
            String roomCode = intent.getStringExtra(EXTRA_ROOM_CODE);
            if (roomCode == null) roomCode = "LOCAL";
            int players = intent.getIntExtra(EXTRA_PLAYERS, 1);
            int maxPlayers = intent.getIntExtra(EXTRA_MAX_PLAYERS, 5);

            Notification notification = buildNotification(roomCode, players, maxPlayers, 8765);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(NOTIFICATION_ID, notification);
            }
        } else if (ACTION_STOP.equals(action)) {
            releaseLocks();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
            stopSelf();
        }

        return START_NOT_STICKY;
    }

    private void acquireLocks() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "BingoRoyale:ServerWakeLock");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire(4 * 60 * 60 * 1000L); // Max 4 hours safety timeout
                Log.i(TAG, "WakeLock acquired for local game hosting");
            }
        } catch (Exception e) {
            Log.w(TAG, "Could not acquire WakeLock: " + e.getMessage());
        }

        try {
            if (wifiLock == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) {
                    wifiLock = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "BingoRoyale:ServerWifiLock");
                    wifiLock.setReferenceCounted(false);
                }
            }
            if (wifiLock != null && !wifiLock.isHeld()) {
                wifiLock.acquire();
                Log.i(TAG, "WifiLock acquired for local game hosting");
            }
        } catch (Exception e) {
            Log.w(TAG, "Could not acquire WifiLock: " + e.getMessage());
        }
    }

    private void releaseLocks() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
                Log.i(TAG, "WakeLock released");
            }
        } catch (Exception e) {
            Log.w(TAG, "Error releasing WakeLock: " + e.getMessage());
        }

        try {
            if (wifiLock != null && wifiLock.isHeld()) {
                wifiLock.release();
                Log.i(TAG, "WifiLock released");
            }
        } catch (Exception e) {
            Log.w(TAG, "Error releasing WifiLock: " + e.getMessage());
        }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Bingo Royale Local Server",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Keeps the local multiplayer room active when the phone screen is locked or in background.");
            channel.setShowBadge(false);
            channel.setSound(null, null);

            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(String roomCode, int players, int maxPlayers, int port) {
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
                this, 0, launchIntent,
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("🎮 Bingo Royale Local Server")
                .setContentText("Room: " + roomCode + " (" + players + "/" + maxPlayers + " Players) • Port " + port)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentIntent(contentIntent)
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_SERVICE)
                .build();
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        releaseLocks();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
