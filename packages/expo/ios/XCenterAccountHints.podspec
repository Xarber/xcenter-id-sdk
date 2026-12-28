Pod::Spec.new do |s|
  s.name = 'XCenterAccountHints'
  s.version = '1.0.0'
  s.summary = 'X-Center ID device-only account suggestions'
  s.license = 'AGPL-3.0-only'
  s.author = 'X-Center'
  s.homepage = 'https://id.xcenter.it'
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.source = { :git => 'https://github.com/Xarber/xcenter-id-sdk.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
