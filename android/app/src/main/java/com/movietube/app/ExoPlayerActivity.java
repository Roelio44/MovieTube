package com.movietube.app;

import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.OptIn;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.PlayerView;

public class ExoPlayerActivity extends AppCompatActivity {

    public static final String EXTRA_STREAM_URL = "extra_stream_url";
    public static final String EXTRA_STREAM_TITLE = "extra_stream_title";
    public static final String EXTRA_MIME_TYPE = "extra_mime_type";

    private PlayerView playerView;
    private ExoPlayer player;
    private ProgressBar loadingSpinner;
    private LinearLayout topBar;
    private LinearLayout errorContainer;
    private TextView errorText;
    private String streamUrl;
    private String mimeType;
    private long playbackPosition = 0L;
    private boolean playWhenReady = true;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setContentView(R.layout.activity_exoplayer);
        hideSystemUI();

        playerView = findViewById(R.id.exo_player_view);
        loadingSpinner = findViewById(R.id.exo_loading_spinner);
        topBar = findViewById(R.id.exo_top_bar);
        errorContainer = findViewById(R.id.exo_error_container);
        errorText = findViewById(R.id.exo_error_text);
        TextView titleView = findViewById(R.id.exo_title_text);
        ImageButton backButton = findViewById(R.id.exo_back_button);
        Button retryButton = findViewById(R.id.exo_retry_button);

        streamUrl = getIntent().getStringExtra(EXTRA_STREAM_URL);
        String streamTitle = getIntent().getStringExtra(EXTRA_STREAM_TITLE);
        mimeType = getIntent().getStringExtra(EXTRA_MIME_TYPE);

        if (!TextUtils.isEmpty(streamTitle)) {
            titleView.setText(streamTitle);
        }

        backButton.setOnClickListener(v -> finish());
        retryButton.setOnClickListener(v -> {
            errorContainer.setVisibility(View.GONE);
            loadingSpinner.setVisibility(View.VISIBLE);
            if (player != null) {
                player.prepare();
                player.play();
            } else {
                initializePlayer();
            }
        });

        playerView.setControllerVisibilityListener((PlayerView.ControllerVisibilityListener) visibility -> {
            if (topBar != null) {
                topBar.setVisibility(visibility);
            }
        });

        if (savedInstanceState != null) {
            playbackPosition = savedInstanceState.getLong("playback_position", 0L);
            playWhenReady = savedInstanceState.getBoolean("play_when_ready", true);
        }
    }

    @OptIn(markerClass = UnstableApi.class)
    private void initializePlayer() {
        if (TextUtils.isEmpty(streamUrl)) {
            showError("No stream URL provided.");
            return;
        }

        if (player != null) {
            return;
        }

        DefaultHttpDataSource.Factory httpDataSourceFactory = new DefaultHttpDataSource.Factory()
                .setUserAgent("MovieTube-ExoPlayer/1.0 (Android)")
                .setAllowCrossProtocolRedirects(true)
                .setConnectTimeoutMs(15000)
                .setReadTimeoutMs(30000);

        DefaultMediaSourceFactory mediaSourceFactory = new DefaultMediaSourceFactory(this)
                .setDataSourceFactory(httpDataSourceFactory);

        player = new ExoPlayer.Builder(this)
                .setMediaSourceFactory(mediaSourceFactory)
                .build();

        playerView.setPlayer(player);

        MediaItem.Builder itemBuilder = new MediaItem.Builder().setUri(Uri.parse(streamUrl));
        // Set explicit MIME type only for unambiguous formats; otherwise let Media3 sniff HTTP Content-Type
        if ("application/x-mpegURL".equalsIgnoreCase(mimeType)
                || "application/dash+xml".equalsIgnoreCase(mimeType)) {
            itemBuilder.setMimeType(mimeType);
        }

        player.setMediaItem(itemBuilder.build());
        player.setPlayWhenReady(playWhenReady);
        if (playbackPosition > 0L) {
            player.seekTo(playbackPosition);
        }

        player.addListener(new Player.Listener() {
            @Override
            public void onPlaybackStateChanged(int playbackState) {
                if (playbackState == Player.STATE_BUFFERING) {
                    loadingSpinner.setVisibility(View.VISIBLE);
                } else if (playbackState == Player.STATE_READY || playbackState == Player.STATE_ENDED) {
                    loadingSpinner.setVisibility(View.GONE);
                    errorContainer.setVisibility(View.GONE);
                } else if (playbackState == Player.STATE_IDLE) {
                    loadingSpinner.setVisibility(View.GONE);
                }
            }

            @Override
            public void onPlayerError(@NonNull PlaybackException error) {
                String msg = error.getLocalizedMessage();
                if (TextUtils.isEmpty(msg)) {
                    msg = "Stream playback error (" + error.getErrorCodeName() + ")";
                }
                showError(msg);
            }
        });

        player.prepare();
    }

    private void showError(String message) {
        loadingSpinner.setVisibility(View.GONE);
        errorText.setText(message);
        errorContainer.setVisibility(View.VISIBLE);
    }

    private void releasePlayer() {
        if (player != null) {
            playbackPosition = player.getCurrentPosition();
            playWhenReady = player.getPlayWhenReady();
            playerView.setPlayer(null);
            player.release();
            player = null;
        }
    }

    private void hideSystemUI() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        }
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        if (player != null) {
            playbackPosition = player.getCurrentPosition();
            playWhenReady = player.getPlayWhenReady();
        }
        outState.putLong("playback_position", playbackPosition);
        outState.putBoolean("play_when_ready", playWhenReady);
    }

    @Override
    protected void onStart() {
        super.onStart();
        initializePlayer();
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemUI();
        if (player == null) {
            initializePlayer();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (player != null) {
            playbackPosition = player.getCurrentPosition();
            playWhenReady = player.getPlayWhenReady();
            player.pause();
        }
    }

    @Override
    protected void onStop() {
        super.onStop();
        releasePlayer();
    }
}
