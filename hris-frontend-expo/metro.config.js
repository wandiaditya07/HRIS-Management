const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Tambahkan preferensi untuk modul browser/native agar axios tidak lari ke crypto
config.resolver.resolverMainFields = ['react-native', 'browser', 'main'];

module.exports = config;