package com.opentokreactnative;

import android.app.Activity;
import android.app.Application;
import android.os.Bundle;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import java.util.List;
import java.util.ArrayList;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.UiThreadUtil;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.module.annotations.ReactModule;
import com.opentok.android.Connection;
import com.opentok.android.MuteForcedInfo;
import com.opentok.android.OpentokError;
import com.opentok.android.Publisher;
import com.opentok.android.PublisherKit;
import com.opentok.android.Session;
import com.opentok.android.Session.Builder.TransportPolicy;
import com.opentok.android.Session.Builder.IncludeServers;
import com.opentok.android.Session.Builder.IceServer;
import com.opentok.android.Session.SessionOptions;
import com.opentok.android.Session.SessionListener;
import com.opentok.android.Session.SignalListener;
import com.opentok.android.Stream;
import com.opentok.android.Subscriber;
import com.opentokreactnative.utils.EventUtils;
import com.opentokreactnative.utils.Utils;


/**
 * Publisher lifecycle threading contract:
 * publish()/unpublish() (TurboModule thread) and OTRNPublisher.publishStream()
 * (UI thread) race over the publishers/pendingPublishers maps. Run every mutation
 * on the UI thread so these check-then-act sequences stay atomic and keep JS call
 * order. Session.publish()/unpublish() must also run there (they touch the view).
 * Keep UI-thread bodies to cheap map ops + the SDK call — no blocking work (ANR).
 */
@ReactModule(name = OpentokReactNativeModule.NAME)
public class OpentokReactNativeModule extends NativeOpentokSpec implements
        SessionListener,
        SignalListener,
        Session.ConnectionListener,
        Session.ReconnectionListener,
        Session.ArchiveListener,
        Session.MuteListener,
        Session.StreamPropertiesListener,
        Session.StreamCaptionsPropertiesListener,
        // Revisit this
        Application.ActivityLifecycleCallbacks {
    public static final String NAME = "OpentokReactNative";
    private static final long RELEASE_TIMEOUT_MS = 2000;

    private ReactApplicationContext context = null;
    private OTRN sharedState = OTRN.getSharedState();

    @Override
    public String getName() {
        return NAME;
    }

    public OpentokReactNativeModule(ReactApplicationContext reactContext) {
        super(reactContext);
        context = reactContext;
    }

    @Override
    public void invalidate() {
        // Release publishers and subscribers before invalidating. Teardown is
        // serialized with publish/unpublish and Fabric view cleanup on the UI thread.
        if (UiThreadUtil.isOnUiThread()) {
            releaseAll();
        } else {
            final CountDownLatch released = new CountDownLatch(1);
            UiThreadUtil.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        releaseAll();
                    } finally {
                        released.countDown();
                    }
                }
            });
            try {
                released.await(RELEASE_TIMEOUT_MS, TimeUnit.MILLISECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        super.invalidate();
    }

    private void releaseAll() {
        // Stop callbacks into the old React instance before releasing media.
        for (Session session : sharedState.getSessions().values()) {
            session.setSessionListener(null);
            session.setConnectionListener(null);
            session.setSignalListener(null);
            session.setArchiveListener(null);
            session.setReconnectionListener(null);
            session.setMuteListener(null);
            session.setStreamPropertiesListener(null);
            session.setStreamCaptionsPropertiesListener(null);
        }
        for (Publisher publisher : sharedState.getPublishers().values()) {
            publisher.setPublisherListener(null);
            publisher.setAudioLevelListener(null);
            publisher.setAudioStatsListener(null);
            publisher.setMuteListener(null);
            publisher.setVideoListener(null);
            publisher.setVideoStatsListener(null);
            publisher.setRtcStatsReportListener(null);
            Session session = publisher.getSession();
            if (session != null) {
                session.unpublish(publisher);
            }
            publisher.destroy();
        }
        for (Subscriber subscriber : sharedState.getSubscribers().values()) {
            subscriber.setSubscriberListener(null);
            subscriber.setRtcStatsReportListener(null);
            subscriber.setCaptionsListener(null);
            subscriber.setAudioStatsListener(null);
            subscriber.setVideoStatsListener(null);
            subscriber.setVideoListener(null);
            subscriber.setStreamListener(null);
            subscriber.setAudioLevelListener(null);
            Session session = subscriber.getSession();
            if (session != null) {
                session.unsubscribe(subscriber);
            }
            subscriber.destroy();
        }
        for (Session session : sharedState.getSessions().values()) {
            session.disconnect();
        }
        sharedState.getSessions().clear();
        sharedState.getPublishers().clear();
        sharedState.getPendingPublishers().clear();
        sharedState.getSubscribers().clear();
        sharedState.getConnections().clear();
        sharedState.getConnectionSessionIds().clear();
        sharedState.getSubscriberStreams().clear();
        sharedState.getPublisherStreams().clear();
        sharedState.getStreamSessionIds().clear();
        sharedState.getAndroidOnTopMap().clear();
        sharedState.getAndroidZOrderMap().clear();
    }

    private boolean isCurrentSession(Session session) {
        if (session == null || session.getSessionId() == null) {
            return false;
        }
        return sharedState.getSessions().get(session.getSessionId()) == session;
    }

    private void cleanupSession(Session session) {
        String sessionId = session.getSessionId();
        if (sessionId == null || !sharedState.getSessions().remove(sessionId, session)) {
            return;
        }

        session.setSessionListener(null);
        session.setConnectionListener(null);
        session.setSignalListener(null);
        session.setArchiveListener(null);
        session.setReconnectionListener(null);
        session.setMuteListener(null);
        session.setStreamPropertiesListener(null);
        session.setStreamCaptionsPropertiesListener(null);

        for (Map.Entry<String, Publisher> entry : sharedState.getPublishers().entrySet()) {
            Publisher publisher = entry.getValue();
            Session publisherSession = publisher.getSession();
            if (publisherSession == session
                    || (publisherSession != null && sessionId.equals(publisherSession.getSessionId()))) {
                if (sharedState.getPublishers().remove(entry.getKey(), publisher)) {
                    publisher.setPublisherListener(null);
                    publisher.setAudioLevelListener(null);
                    publisher.setAudioStatsListener(null);
                    publisher.setMuteListener(null);
                    publisher.setVideoListener(null);
                    publisher.setVideoStatsListener(null);
                    publisher.setRtcStatsReportListener(null);
                    Stream stream = publisher.getStream();
                    if (stream != null) {
                        sharedState.getPublisherStreams().remove(stream.getStreamId());
                        sharedState.getStreamSessionIds().remove(stream.getStreamId());
                    }
                    publisher.destroy();
                }
            }
        }

        for (Map.Entry<String, Subscriber> entry : sharedState.getSubscribers().entrySet()) {
            Subscriber subscriber = entry.getValue();
            Session subscriberSession = subscriber.getSession();
            if (subscriberSession == session
                    || (subscriberSession != null && sessionId.equals(subscriberSession.getSessionId()))) {
                if (sharedState.getSubscribers().remove(entry.getKey(), subscriber)) {
                    subscriber.setSubscriberListener(null);
                    subscriber.setRtcStatsReportListener(null);
                    subscriber.setCaptionsListener(null);
                    subscriber.setAudioStatsListener(null);
                    subscriber.setVideoStatsListener(null);
                    subscriber.setStreamListener(null);
                    subscriber.setAudioLevelListener(null);
                    subscriber.setVideoListener(null);
                    subscriber.destroy();
                }
            }
        }

        for (Map.Entry<String, String> entry : sharedState.getStreamSessionIds().entrySet()) {
            if (sessionId.equals(entry.getValue())
                    && sharedState.getStreamSessionIds().remove(entry.getKey(), sessionId)) {
                sharedState.getSubscriberStreams().remove(entry.getKey());
                sharedState.getPublisherStreams().remove(entry.getKey());
            }
        }
        for (Map.Entry<String, String> entry : sharedState.getConnectionSessionIds().entrySet()) {
            if (sessionId.equals(entry.getValue())
                    && sharedState.getConnectionSessionIds().remove(entry.getKey(), sessionId)) {
                sharedState.getConnections().remove(entry.getKey());
            }
        }
        for (Map.Entry<String, String> entry : sharedState.getPendingPublishers().entrySet()) {
            if (sessionId.equals(entry.getValue())) {
                sharedState.getPendingPublishers().remove(entry.getKey(), sessionId);
            }
        }
        sharedState.getAndroidOnTopMap().remove(sessionId);
        sharedState.getAndroidZOrderMap().remove(sessionId);
    }

    @Override
    public void initSession(String apiKey, String sessionId, ReadableMap options) {

        final boolean useTextureViews = options.getBoolean("useTextureViews");
        final boolean connectionEventsSuppressed = options.getBoolean("connectionEventsSuppressed");
        final boolean ipWhitelist = options.getBoolean("ipWhitelist");
        final List<IceServer> iceServersList = Utils.sanitizeIceServer(options.getArray("customServers"));
        final IncludeServers includeServers = Utils.sanitizeIncludeServer(options.getString("includeServers"));
        final TransportPolicy transportPolicy = Utils.sanitizeTransportPolicy(options.getString("transportPolicy"));
        final String proxyUrl = options.getString("proxyUrl");
        final String apiUrl = options.getString("apiUrl");
        final String androidOnTop = options.getString("androidOnTop");
        final String androidZOrder = options.getString("androidZOrder");
        final boolean singlePeerConnection = options.getBoolean("enableSinglePeerConnection");
        final boolean sessionMigration = options.getBoolean("sessionMigration");
        ConcurrentHashMap<String, String> androidOnTopMap = sharedState.getAndroidOnTopMap();
        ConcurrentHashMap<String, String> androidZOrderMap = sharedState.getAndroidZOrderMap();

        Session.Builder sessionBuilder = new Session.Builder(context, apiKey, sessionId)
            .sessionOptions(new Session.SessionOptions() {
                @Override
                public boolean useTextureViews() {
                    return useTextureViews;
                }
            })
            .connectionEventsSuppressed(connectionEventsSuppressed)
            .setCustomIceServers(iceServersList, includeServers)
            .setIceRouting(transportPolicy)
            .setIpWhitelist(ipWhitelist)
            .setProxyUrl(proxyUrl)
            .setSinglePeerConnection(singlePeerConnection)
            .setSessionMigration(sessionMigration);

        // Set custom API URL if provided
        if (apiUrl != null && !apiUrl.isEmpty()) {
            try {
                sessionBuilder.setApiUrl(new java.net.URL(apiUrl));
            } catch (java.net.MalformedURLException e) {
                android.util.Log.e(NAME, "Invalid API URL: " + apiUrl, e);
            }
        }

        Session session = sessionBuilder.build();

        sharedState.getSessions().put(sessionId, session);

        session.setArchiveListener(this);
        session.setConnectionListener(this);
        session.setReconnectionListener(this);
        session.setMuteListener(this);
        session.setSessionListener(this);
        session.setSignalListener(this);
        session.setStreamCaptionsPropertiesListener(this);
        session.setStreamPropertiesListener(this);
        androidOnTopMap.put(sessionId, androidOnTop);
        androidZOrderMap.put(sessionId, androidZOrder);
    }

    @Override
    public void connect(String sessionId, String token, Promise promise) {
        ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
        Session mSession = mSessions.get(sessionId);
        if (mSession != null) {
            mSession.connect(token);
        promise.resolve(null);
        } else {
            promise.reject("Error connecting to session. Could not find native session instance");
        }
    }

    @Override
    public void disconnect(String sessionId, Promise promise) {
        ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
        Session mSession = mSessions.get(sessionId);
        if (mSession != null) {
            mSession.disconnect();
            promise.resolve(null);
        } else {
            promise.reject("ERROR", "Error disconnecting from session. Could not find native session instance");
        }
    }

    @Override
    public void sendSignal(String sessionId, String type, String data, String to) {
        ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
        Session mSession = mSessions.get(sessionId);
        if (mSession == null) {
            return;
        }
        String connectionId = to;
        if (connectionId == null || connectionId.equals("")) {
            mSession.sendSignal(type, data);
            return;
        }
        ConcurrentHashMap<String, Connection> mConnections = sharedState.getConnections();
        Connection mConnection = mConnections.get(connectionId);
        if (mConnection == null) {
            // TODO: surface errror if Connection not found
            return;
        }
        mSession.sendSignal(type, data, mConnection);
    }

    @Override
    public void getSubscriberRtcStatsReport(String sessionId) {
        ConcurrentHashMap<String, Subscriber> subscribers = sharedState.getSubscribers();
        ArrayList<Subscriber> subscriberList = new ArrayList<>(subscribers.values());
        for (Subscriber subscriber : subscriberList) {
            subscriber.getRtcStatsReport();
        }
    }

    @Override
    public void publish(String sessionId, String publisherId) {
        // See class threading contract. UI thread coordinates with publishStream().
        UiThreadUtil.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
                Session mSession = mSessions.get(sessionId);
                if (mSession == null) {
                    return;
                }
                ConcurrentHashMap<String, Publisher> publishers = sharedState.getPublishers();
                Publisher publisher = publishers.get(publisherId);
                if (publisher != null) {
                    sharedState.getPendingPublishers().remove(publisherId);
                    mSession.publish(publisher);
                } else {
                    // View not attached yet; publishStream() completes this on attach.
                    sharedState.getPendingPublishers().put(publisherId, sessionId);
                }
            }
        });
    }

    @Override
    public void unpublish(String sessionId, String publisherId) {
        // See class threading contract. UI thread keeps ordering with publish().
        UiThreadUtil.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                // Cancel any pending publish so a late-attaching view won't republish.
                sharedState.getPendingPublishers().remove(publisherId);

                ConcurrentHashMap<String, Publisher> publishers = sharedState.getPublishers();
                Publisher publisher = publishers.get(publisherId);
                if (publisher == null) {
                    return;
                }
                Session mSession = sharedState.getSessions().get(sessionId);
                if (mSession != null) {
                    mSession.unpublish(publisher);
                }
                Utils.releasePublisherIfSame(publisherId, publisher, "unpublish");
            }
        });
    }

    @Override
    public void removeSubscriber(String sessionId, String streamId) {
        UiThreadUtil.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
                Session mSession = mSessions.get(sessionId);
                if (mSession == null) {
                    return;
                }
                ConcurrentHashMap<String, Subscriber> subscribers = sharedState.getSubscribers();
                Subscriber subscriber = subscribers.get(streamId);
                if (subscriber != null) {
                    mSession.unsubscribe(subscriber);
                    subscribers.remove(streamId);
                }
            };
        });
    }

    @Override
    public void disableForceMute(String sessionId, Promise promise) {
        ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
        Session mSession = mSessions.get(sessionId);
        if (mSession == null) {
            promise.reject("Session not found.");
            return;
        }
        mSession.disableForceMute();
        promise.resolve(true);
    }

    @Override
    public void forceMuteAll(String sessionId, ReadableArray excludedStreamIds, Promise promise) {
        ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
        Session mSession = mSessions.get(sessionId);
        ConcurrentHashMap<String, Stream> subscriberStreams = sharedState.getSubscriberStreams();
        ConcurrentHashMap<String, Stream> publisherStreams = sharedState.getPublisherStreams();
        ArrayList<Stream> mExcludedStreams = new ArrayList<Stream>();
        if (mSession == null) {
            promise.reject("Session not found.");
            return;
        }
        for (int i = 0; i < excludedStreamIds.size(); i++) {
            String streamId = excludedStreamIds.getString(i);
            Stream mStream = subscriberStreams.get(streamId);
            if (mStream == null) {
                mStream = publisherStreams.get(streamId);
            }
            if (mStream == null) {
                continue;
            }
            mExcludedStreams.add(mStream);
        }
        mSession.forceMuteAll(mExcludedStreams);
        promise.resolve(true);
    }

    @Override
    public void forceMuteStream(String sessionId, String streamId, Promise promise) {
        ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
        Session mSession = mSessions.get(sessionId);
        ConcurrentHashMap<String, Stream> streams = sharedState.getSubscriberStreams();
        if (mSession == null) {
            promise.reject("Session not found.");
            return;
        }
        Stream mStream = streams.get(streamId);
        if (mStream == null) {
            promise.reject("Stream not found.");
            return;
        }
        mSession.forceMuteStream(mStream);
        promise.resolve(null);
    }

    @Override
    public void forceDisconnect(String sessionId, String connectionId, Promise promise) {
        ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
        Session mSession = mSessions.get(sessionId);
        ConcurrentHashMap<String, Connection> connections = sharedState.getConnections();
        if (mSession == null) {
            promise.reject("Session not found.");
            return;
        }
        Connection mConnection = connections.get(connectionId);
        if (mConnection == null) {
            promise.reject("Connection not found.");
            return;
        }
        mSession.forceDisconnect(mConnection);
        promise.resolve(null);
    }

    @Override
    public void getPublisherRtcStatsReport(String sessionId, String publisherId) {
        ConcurrentHashMap<String, Publisher> publishers = sharedState.getPublishers();
        Publisher publisher = publishers.get(publisherId);
        if (publisher != null) {
            publisher.getRtcStatsReport();
        }
    }

    // @Override Move this to publisher code
    public void setAudioTransformers(String sessionId, String publisherId, ReadableArray audioTransformers) {
        ConcurrentHashMap<String, Publisher> publishers = sharedState.getPublishers();
        Publisher publisher = publishers.get(publisherId);
        if (publisher != null) {
            ArrayList<PublisherKit.AudioTransformer> nativeAudioTransformers = Utils.sanitizeAudioTransformerList(publisher, audioTransformers);
            publisher.setAudioTransformers(nativeAudioTransformers);
        }
    }

    @Override
    public void setVideoTransformers(String sessionId, String publisherId, ReadableArray videoTransformers, Promise promise) {
        UiThreadUtil.runOnUiThread(() -> {
            Publisher publisher = sharedState.getPublishers().get(publisherId);
            if (publisher == null) {
                promise.reject("OT_INVALID_STATE", "Publisher not found.");
                return;
            }
            try {
                // Construct every transformer before replacing the current list.
                ArrayList<PublisherKit.VideoTransformer> nativeVideoTransformers = Utils.sanitizeVideoTransformerList(publisher, videoTransformers);
                publisher.setVideoTransformers(nativeVideoTransformers);
                // Publishers are created on the UI thread. The SDK posts its setter
                // to that same looper, so acknowledge after the queued setter runs.
                new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> {
                    if (sharedState.getPublishers().get(publisherId) != publisher) {
                        promise.reject("OT_INVALID_STATE", "Publisher was removed during the video transformer update.");
                    } else {
                        promise.resolve(null);
                    }
                });
            } catch (Exception error) {
                promise.reject("OT_VIDEO_FILTER_ERROR", error.getMessage(), error);
            }
        });
    }

    @Override
    public void getCapabilities(String sessionId, Promise promise) {
        ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
        Session mSession = mSessions.get(sessionId);
        if (mSession == null) {
            promise.reject("Session not found.");
            return;
        }
        // The native getCapabilities() segfaults (SIGSEGV in libopentok) when the
        // session is not yet connected. The connection is null until onConnected
        // fires, so guard on it before touching capabilities.
        if (mSession.getConnection() == null) {
            promise.reject("Capabilities are unavailable until the session is connected.");
            return;
        }
        WritableMap sessionCapabilitiesMap = Arguments.createMap();
        Session.Capabilities sessionCapabilities = mSession.getCapabilities();
        sessionCapabilitiesMap.putBoolean("canForceMute", sessionCapabilities.canForceMute);
        sessionCapabilitiesMap.putBoolean("canPublish", sessionCapabilities.canPublish);
        // Bug in OT Android SDK. This should always be true, but it is set to false:
        sessionCapabilitiesMap.putBoolean("canSubscribe", true);
        sessionCapabilitiesMap.putBoolean("canForceDisconnect", sessionCapabilities.canForceDisconnect);
        promise.resolve(sessionCapabilitiesMap);
    }

    @Override
    public void reportIssue(String sessionId, Promise promise) {
        ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
        Session mSession = mSessions.get(sessionId);
        if (mSession != null){
            promise.resolve(mSession.reportIssue());
        } else {
            promise.reject("Error connecting to session. Could not find native session instance.");
        }
    }

    @Override
    public void setEncryptionSecret(String sessionId, String secret, Promise promise) {
        ConcurrentHashMap<String, Session> mSessions = sharedState.getSessions();
        Session mSession = mSessions.get(sessionId);
        if (mSession != null) {
            mSession.setEncryptionSecret(secret);
            promise.resolve(null);
        } else {
            promise.reject("There was an error setting the encryption secret. The native session instance could not be found.");
        }
    }

    @Override
    public void onConnected(Session session) {
        if (!isCurrentSession(session)) {
            return;
        }
        Connection connection = session.getConnection();
        if (connection == null) {
          return;
        }
        sharedState.getConnections().put(connection.getConnectionId(), connection);
        sharedState.getConnectionSessionIds().put(connection.getConnectionId(), session.getSessionId());
        WritableMap payload = EventUtils.prepareJSSessionMap(session);
        emitOnSessionConnected(payload);
    }

    @Override
    public void onDisconnected(Session session) {
        if (!isCurrentSession(session)) {
            return;
        }
        WritableMap payload = EventUtils.prepareJSSessionMap(session);
        emitOnSessionDisconnected(payload);
        cleanupSession(session);
    }

    @Override
    public void onStreamReceived(Session session, Stream stream) {
        if (!isCurrentSession(session)) {
            return;
        }
        sharedState.getSubscriberStreams().put(stream.getStreamId(), stream);
        sharedState.getStreamSessionIds().put(stream.getStreamId(), session.getSessionId());
        WritableMap payload = EventUtils.prepareJSStreamMap(stream, session);
        emitOnStreamCreated(payload);
    }

    @Override
    public void onStreamDropped(Session session, Stream stream) {
        if (!isCurrentSession(session)) {
            return;
        }
        WritableMap payload = EventUtils.prepareJSStreamMap(stream, session);
        emitOnStreamDestroyed(payload);
        sharedState.getSubscriberStreams().remove(stream.getStreamId());
        sharedState.getStreamSessionIds().remove(stream.getStreamId());
    }

    @Override
    public void onError(Session session, OpentokError opentokError) {
        if (!isCurrentSession(session)) {
            return;
        }
        WritableMap payload = EventUtils.prepareJSErrorMap(opentokError);
        payload.putString("sessionId", session.getSessionId());
        emitOnSessionError(payload);
    }

    @Override
    public void onSignalReceived(Session session, String type, String data, Connection connection) {
        if (!isCurrentSession(session)) {
            return;
        }
        WritableMap payload = Arguments.createMap();
        payload.putString("sessionId", session.getSessionId());
        payload.putString("connectionId", connection.getConnectionId());
        payload.putString("type", type);
        payload.putString("data", data);
        emitOnSignalReceived(payload);
    }

    @Override
    public void onArchiveStarted(Session session, String id, String name) {
        if (!isCurrentSession(session)) {
            return;
        }
        WritableMap payload = Arguments.createMap();
        payload.putString("sessionId", session.getSessionId());
        payload.putString("archiveId", id);
        payload.putString("name", name);
        emitOnArchiveStarted(payload);
    }

    @Override
    public void onArchiveStopped(Session session, String id) {
        if (!isCurrentSession(session)) {
            return;
        }
        WritableMap archiveInfo = Arguments.createMap();
        archiveInfo.putString("archiveId", id);
        archiveInfo.putString("name", "");
        archiveInfo.putString("sessionId", session.getSessionId());
        emitOnArchiveStopped(archiveInfo);
    }

    @Override
    public void onConnectionCreated(Session session, Connection connection) {
        if (!isCurrentSession(session)) {
            return;
        }
        sharedState.getConnections().put(connection.getConnectionId(), connection);
        sharedState.getConnectionSessionIds().put(connection.getConnectionId(), session.getSessionId());
        WritableMap eventData = EventUtils.prepareJSConnectionMap(
        connection);
        eventData.putString("sessionId", session.getSessionId());
        emitOnConnectionCreated(eventData);
    }

    @Override
    public void onConnectionDestroyed(Session session, Connection connection) {
        if (!isCurrentSession(session)) {
            return;
        }
        ConcurrentHashMap<String, Connection> mConnections = sharedState.getConnections();
        mConnections.remove(connection.getConnectionId());
        sharedState.getConnectionSessionIds().remove(connection.getConnectionId());
        WritableMap eventData = EventUtils.prepareJSConnectionMap(
        connection);
        eventData.putString("sessionId", session.getSessionId());
        emitOnConnectionDestroyed(eventData);
    }

    @Override
    public void onMuteForced(Session session, MuteForcedInfo muteForcedInfo) {
        if (!isCurrentSession(session)) {
            return;
        }
        WritableMap info = Arguments.createMap();
        info.putBoolean("active", muteForcedInfo.getActive());
        info.putString("sessionId", session.getSessionId());
        emitOnMuteForced(info);
    }

    @Override
    public void onReconnecting(Session session) {
        if (!isCurrentSession(session)) {
            return;
        }
        emitOnSessionReconnecting(EventUtils.prepareJSSessionMap(session));
    }

    @Override
    public void onReconnected(Session session) {
        if (!isCurrentSession(session)) {
            return;
        }
        emitOnSessionReconnected(EventUtils.prepareJSSessionMap(session));
    }

    @Override
    public void onStreamHasCaptionsChanged(Session session, Stream stream, boolean hasCaptions) {
        if (!isCurrentSession(session)) {
            return;
        }
        WritableMap eventData = EventUtils.prepareStreamPropertyChangedEventData(
                "hasCaptions", !hasCaptions, hasCaptions, stream, session);
        emitOnStreamPropertyChanged(eventData);
    }

    @Override
    public void onStreamHasAudioChanged(Session session, Stream stream, boolean hasAudio) {
        if (!isCurrentSession(session)) {
            return;
        }
        WritableMap eventData = EventUtils.prepareStreamPropertyChangedEventData(
                "hasAudio", !hasAudio, hasAudio, stream, session);
        emitOnStreamPropertyChanged(eventData);
        OTRNSubscriber.applyHasAudioChangeForStream(stream.getStreamId(),
                                                    hasAudio);
    }

    @Override
    public void onStreamHasVideoChanged(Session session, Stream stream, boolean hasVideo) {
        if (!isCurrentSession(session)) {
            return;
        }
        WritableMap eventData = EventUtils.prepareStreamPropertyChangedEventData(
                "hasVideo", !hasVideo, hasVideo, stream, session);
        emitOnStreamPropertyChanged(eventData);
        OTRNSubscriber.applyHasVideoChangeForStream(stream.getStreamId(),
                                                    hasVideo);
    }

    @Override
    public void onStreamVideoDimensionsChanged(Session session, Stream stream, int width, int height) {
        if (!isCurrentSession(session)) {
            return;
        }
        ConcurrentHashMap<String, Stream> mSubscriberStreams = sharedState.getSubscriberStreams();
        Stream mStream = mSubscriberStreams.get(stream.getStreamId());
        WritableMap oldVideoDimensions = Arguments.createMap();
        if (mStream != null) {
            oldVideoDimensions.putInt("height", mStream.getVideoHeight());
            oldVideoDimensions.putInt("width", mStream.getVideoWidth());
        }
        WritableMap newVideoDimensions = Arguments.createMap();
        newVideoDimensions.putInt("height", height);
        newVideoDimensions.putInt("width", width);
        WritableMap eventData = EventUtils.prepareStreamPropertyChangedEventData(
                "videoDimensions", oldVideoDimensions, newVideoDimensions, stream, session);
        emitOnStreamPropertyChanged(eventData);
        OTRNSubscriber.applyVideoDimensionsChangeForStream(stream.getStreamId(),
                                                           width, height);
    }

    @Override
    public void onStreamVideoTypeChanged(Session session, Stream stream, Stream.StreamVideoType streamVideoType) {
        if (!isCurrentSession(session)) {
            return;
        }
        ConcurrentHashMap<String, Stream> mSubscriberStreams = sharedState.getSubscriberStreams();
        String oldVideoType = stream.getStreamVideoType().toString();
        WritableMap eventData = EventUtils.prepareStreamPropertyChangedEventData(
                "videoType", oldVideoType, streamVideoType.toString(), stream, session);
        emitOnStreamPropertyChanged(eventData);
        String normalisedVideoType =
            streamVideoType == Stream.StreamVideoType.StreamVideoTypeScreen
                ? "screen"
                : "camera";
        OTRNSubscriber.applyVideoTypeChangeForStream(stream.getStreamId(),
                                                     normalisedVideoType);
    }

    @Override
    public void onActivityCreated(@NonNull Activity activity, @Nullable Bundle bundle) {

    }

    @Override
    public void onActivityStarted(@NonNull Activity activity) {

    }

    @Override
    public void onActivityResumed(@NonNull Activity activity) {

    }

    @Override
    public void onActivityPaused(@NonNull Activity activity) {

    }

    @Override
    public void onActivityStopped(@NonNull Activity activity) {

    }

    @Override
    public void onActivitySaveInstanceState(@NonNull Activity activity, @NonNull Bundle bundle) {

    }

    @Override
    public void onActivityDestroyed(@NonNull Activity activity) {

    }
}
