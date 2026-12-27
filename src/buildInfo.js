// Build-time constants injected by Vite's define plugin
export const BUILD_VERSION = __BUILD_HASH__ || 'dev';
export const BUILD_TIMESTAMP = __BUILD_TIMESTAMP__ || new Date().toISOString();
