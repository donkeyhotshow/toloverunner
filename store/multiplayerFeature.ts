/**
 * Multiplayer remains opt-in until the network flow is fully implemented and tested.
 * Vite replaces this flag at build time; missing or malformed values stay disabled.
 */
export const MULTIPLAYER_ENABLED = import.meta.env.VITE_ENABLE_MULTIPLAYER === 'true';
