Pod::Spec.new do |s|
  s.name = 'PlateBackup'
  s.version = '1.0.0'
  s.summary = 'Daily Plate portable diary backups'
  s.homepage = 'https://github.com/kelvin0520lcy/nutrient-tracker'
  s.author = 'Daily Plate'
  s.license = { :type => 'Proprietary' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.source = { :git => s.homepage + '.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
end
