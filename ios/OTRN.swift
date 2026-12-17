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
