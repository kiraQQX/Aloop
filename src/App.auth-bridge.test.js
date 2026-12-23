import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, nextTick } from 'vue';

vi.mock('./lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {},
  supabaseConfigError: null,
}));

vi.mock('./lib/auth', async () => {
  const { ref } = await import('vue');
  const user = ref(null);
  const ready = ref(false);
  const listeners = new Set();
  let resolveInit;
  const initPromise = new Promise((resolve) => { resolveInit = resolve; });
  const noop = vi.fn();
  return {
    __bridge: { user, ready, listeners, resolveInit },
    authState: { user, ready, configError: null, configured: true },
    getCurrentUser: () => user.value,
    initAuth: vi.fn(() => initPromise),
    requestPasswordReset: noop,
    resendVerification: noop,
    signIn: noop,
    signOut: noop,
    signUp: noop,
    subscribeAuth: vi.fn((callback) => { listeners.add(callback); return () => listeners.delete(callback); }),
    subscribeAuthEvent: vi.fn(() => () => {}),
    updatePassword: noop,
  };
});

const authBridge = (await import('./lib/auth')).__bridge;
const App = (await import('./App.vue')).default;

describe('auth bridge push timing', () => {
  let app;

  afterEach(() => {
    app?.unmount();
    document.body.innerHTML = '';
    app = undefined;
    authBridge.listeners.clear();
    authBridge.user.value = null;
  });

  it('does not push a null session to the iframe before initAuth completes', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    app = createApp(App);
    app.mount(host);
    await nextTick();

    const frame = host.querySelector('iframe');
    expect(frame).not.toBeNull();
    const applySession = vi.fn();
    const fakeWindow = { location: { pathname: '/legacy.html' }, Aloop: { auth: { applySession } } };
    const fakeDocument = {
      location: fakeWindow.location,
      defaultView: fakeWindow,
      documentElement: { getAttribute: () => 'zh' },
      getElementById: () => null,
      querySelector: () => null,
    };
    Object.defineProperty(frame, 'contentWindow', { value: fakeWindow, configurable: true });
    Object.defineProperty(frame, 'contentDocument', { value: fakeDocument, configurable: true });

    // The iframe finishes loading while the Supabase session is still restoring.
    frame.dispatchEvent(new Event('load'));
    authBridge.listeners.forEach((callback) => callback(null));
    await nextTick();
    expect(applySession).not.toHaveBeenCalled();

    authBridge.user.value = { id: 'user-1', email: 'ada@example.com', label: 'ada' };
    authBridge.resolveInit();
    await vi.waitFor(() => expect(applySession).toHaveBeenCalledTimes(1));
    expect(applySession).toHaveBeenCalledWith({ id: 'user-1', email: 'ada@example.com', label: 'ada' });
  });
});
