//
//  OTRN.swift
//  OpenTokReactNative
//
//  Created by Manik Sachdeva on 1/16/18.
//  Copyright © 2018 Facebook. All rights reserved.
//

import Foundation
import OpenTok
import React

@MainActor
final class OTRN: NSObject {
  static let sharedState = OTRN()
  var opentokModule: OpentokReactNative?
  var sessions = [String: OTSession]()
  var subscriberStreams = [String: OTStream]()
  var subscribers = [String: OTSubscriber]()
  var publishers = [String: OTPublisher]()
  var publisherStreams = [String: OTStream]()
  var publisherDestroyedCallbacks = [String: RCTResponseSenderBlock]()
  var sessionConnectCallbacks = [String: RCTResponseSenderBlock]()
  var sessionDisconnectCallbacks = [String: RCTResponseSenderBlock]()
  var isPublishing = [String: Bool]()
  var streamObservers = [String: [NSKeyValueObservation]]()
  var connections = [String: OTConnection]()
  private var connectionSessionIds = [String: String]()
  var sessionDelegateHandlers = [String: AnyObject]()
  private var pendingPublishes = [String: String]()

  override init() {
    super.init()
  }

  /// Publishes right away when the native publisher exists. Otherwise the request is kept until the
  /// publisher view creates the publisher (see `registerPublisher`), instead of being silently dropped.
  func requestPublish(sessionId: String, publisherId: String) {
    guard publishers[publisherId] != nil else {
      pendingPublishes[publisherId] = sessionId
      return
    }
    publishNow(sessionId: sessionId, publisherId: publisherId)
  }

  /// Makes the publisher visible to `requestPublish` only once it is fully configured, and runs a
  /// publish request that arrived before that. Main-actor isolation orders the store and lookup.
  func registerPublisher(_ publisher: OTPublisher, publisherId: String) {
    publishers[publisherId] = publisher
    let sessionId = pendingPublishes.removeValue(forKey: publisherId)
    if let sessionId = sessionId {
      publishNow(sessionId: sessionId, publisherId: publisherId)
    }
  }

  func cancelPendingPublish(publisherId: String) {
    pendingPublishes.removeValue(forKey: publisherId)
  }

  func registerConnection(_ connection: OTConnection, sessionId: String) {
    connections[connection.connectionId] = connection
    connectionSessionIds[connection.connectionId] = sessionId
  }

  func removeConnection(_ connectionId: String) {
    connections.removeValue(forKey: connectionId)
    connectionSessionIds.removeValue(forKey: connectionId)
  }

  /// Removes only state owned by this exact session instance. A replacement
  /// created with the same session ID remains untouched when an old callback arrives.
  func cleanupSession(_ session: OTSession) {
    let sessionId = session.sessionId
    guard sessions[sessionId] === session else { return }

    session.delegate = nil
    sessions.removeValue(forKey: sessionId)
    sessionDelegateHandlers.removeValue(forKey: sessionId)
    sessionConnectCallbacks.removeValue(forKey: sessionId)
    sessionDisconnectCallbacks.removeValue(forKey: sessionId)

    let publisherIds = publishers.compactMap { publisherId, publisher in
      publisher.session?.sessionId == sessionId ? publisherId : nil
    }
    for publisherId in publisherIds {
      guard let publisher = publishers.removeValue(forKey: publisherId) else { continue }
      publisher.delegate = nil
      publisher.audioLevelDelegate = nil
      publisher.networkStatsDelegate = nil
      publisher.rtcStatsReportDelegate = nil
      publisher.view?.removeFromSuperview()
      isPublishing.removeValue(forKey: publisherId)
      publisherDestroyedCallbacks.removeValue(forKey: publisherId)
    }

    let subscriberIds = subscribers.compactMap { streamId, subscriber in
      subscriber.stream?.session.sessionId == sessionId ? streamId : nil
    }
    for streamId in subscriberIds {
      guard let subscriber = subscribers.removeValue(forKey: streamId) else { continue }
      subscriber.delegate = nil
      subscriber.audioLevelDelegate = nil
      subscriber.networkStatsDelegate = nil
      subscriber.rtcStatsReportDelegate = nil
      subscriber.captionsDelegate = nil
      subscriber.view?.removeFromSuperview()
    }

    let streamIds = Set(
      subscriberStreams.compactMap { streamId, stream in
        stream.session.sessionId == sessionId ? streamId : nil
      } + publisherStreams.compactMap { streamId, stream in
        stream.session.sessionId == sessionId ? streamId : nil
      }
    )
    for streamId in streamIds {
      subscriberStreams.removeValue(forKey: streamId)
      publisherStreams.removeValue(forKey: streamId)
      streamObservers.removeValue(forKey: streamId)
    }

    let connectionIds = connectionSessionIds.compactMap { connectionId, ownerSessionId in
      ownerSessionId == sessionId ? connectionId : nil
    }
    for connectionId in connectionIds {
      removeConnection(connectionId)
    }
    pendingPublishes = pendingPublishes.filter { $0.value != sessionId }
  }

  private func publishNow(sessionId: String, publisherId: String) {
    guard let publisher = publishers[publisherId],
      let session = sessions[sessionId]
    else {
      return
    }
    var error: OTError?
    session.publish(publisher, error: &error)
  }
}
