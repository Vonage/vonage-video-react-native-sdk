Pod::Spec.new do |s|
  s.name         = "VonageClientSDKVideo"
  s.version      = "2.35.2"
  s.summary      = "Vonage lets you weave interactive live WebRTC video streaming right into your application"
  s.description  = <<-DESC
    The Vonage iOS SDK lets you use WebRTC video sessions in apps you build for iPad,
    iPhone, and iPod touch devices.
  DESC
  s.homepage     = "https://tokbox.com/developer/sdks/ios/"
  s.license      = { :type => "Commercial", :text => "https://tokbox.com/support/tos" }
  s.authors      = { "TokBox, Inc." => "support@tokbox.com" }
  s.platforms    = { :ios => "17.0" }
  s.source       = {
    :http => "https://s3.us-east-1.amazonaws.com/artifact.tokbox.com/rel/otkit-ios-sdk-xcframework/vonage-ios-sdk-#{s.version}.zip",
    :sha256 => "d1e56c899b43b2ce62a85ebcf6a35826c972c9449b943c93c46029ea8127b4d9"
  }

  s.vendored_frameworks = "OpenTok.xcframework"
  s.resource_bundles = {
    "OTPrivacyResources" => ["OpenTok.xcframework/ios-arm64/**/OpenTok.framework/PrivacyInfo.xcprivacy"]
  }
  s.frameworks = %w[
    Foundation AVFoundation AudioToolbox CoreFoundation CoreGraphics CoreMedia CoreTelephony
    CoreVideo GLKit OpenGLES QuartzCore SystemConfiguration UIKit VideoToolbox Accelerate
    Network MetalKit
  ]
  s.libraries    = "c++"
  s.requires_arc = false
end
