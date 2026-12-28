Pod::Spec.new do |s|
  s.name = 'xcenter_id'
  s.version = '0.7.0'
  s.summary = 'X-Center ID Account Overview and shared sign-in'
  s.homepage = 'https://id.xcenter.it'
  s.license = { :type => 'AGPL-3.0-only' }
  s.author = 'X-Center'
  s.source = { :path => '.' }
  s.source_files = 'Classes/**/*.swift'
  s.dependency 'FlutterMacOS'
  s.platform = :osx, '10.15'
  s.swift_version = '5.9'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
