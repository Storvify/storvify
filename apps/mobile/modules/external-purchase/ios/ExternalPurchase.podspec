Pod::Spec.new do |s|
  s.name           = 'ExternalPurchase'
  s.version        = '1.0.0'
  s.summary        = 'Apples besked om betaling uden om App Store'
  s.author         = 'Storvify'
  s.homepage       = 'https://storvify.com'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
