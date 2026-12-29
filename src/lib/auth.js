import { readonly, ref } from 'vue';
import { supabase, supabaseConfigError, isSupabaseConfigured } from './supabase';
import { ensureProfile, getProfile, updateProfile as saveProfile } from './data';

const currentUser = ref(null);
const sessionReady = ref(false);
const listeners = new Set();
const eventListeners = new Set();
let initialized = false;

// Supabase emits PASSWORD_RECOVERY when a recovery link is opened. The shell
// listens for it so the account dialog can ask for a new password.
function emitEvent(event) {
  if (!event) return;
  eventListeners.forEach((callback) => {
    try { callback(event); } catch (error) { console.error('Aloop auth event listener failed', error); }
  });
  document.dispatchEvent(new CustomEvent('aloop:auth-event', { detail: { event } }));
}

export function toAppUser(authUser) {
  if (!authUser) return null;
  const email = authUser.email || '';
  const label = authUser.user_metadata?.display_name || email.split('@')[0] || 'account';
  return { id: authUser.id, email, label, mode: 'supabase' };
}

function emit() {
  const user = currentUser.value;
  listeners.forEach((callback) => {
    try { callback(user); } catch (error) { console.error('Aloop auth listener failed', error); }
  });
  document.dispatchEvent(new CustomEvent('aloop:auth-change', { detail: { user } }));
}

export function subscribeAuth(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function subscribeAuthEvent(callback) {
  eventListeners.add(callback);
  return () => eventListeners.delete(callback);
}

export function getCurrentUser() {
  return currentUser.value;
}

export async function updateUserProfile(profile) {
  if (!supabase || !currentUser.value?.id) return { ok: false, reason: 'not_configured' };
  const result = await saveProfile(currentUser.value.id, profile);
  if (!result.ok) return result;
  const { error } = await supabase.auth.updateUser({ data: {
    display_name: profile?.displayName?.trim() || null,
    gender: profile?.gender || null,
    age: profile?.age ? Number(profile.age) : null,
    major: profile?.major || null,
    major_detail: profile?.majorDetail?.trim() || null,
  } });
  if (error) return { ok: false, reason: 'write_failed', message: error.message };
  currentUser.value = { ...currentUser.value, label: profile?.displayName?.trim() || currentUser.value.label, profile: result.data };
  emit();
  return { ok: true, data: result.data };
}

/**
 * Restores the persisted session once per page load and subscribes to later
 * auth changes. Safe to call from multiple components: the work happens once.
 */
export async function initAuth() {
  if (initialized) {
    return { configured: isSupabaseConfigured, error: supabaseConfigError, user: currentUser.value };
  }
  initialized = true;

  if (!supabase) {
    sessionReady.value = true;
    emit();
    return { configured: false, error: supabaseConfigError, user: null };
  }

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) console.warn('Supabase session restore failed:', error.message);
    currentUser.value = toAppUser(data?.session?.user);
    if (currentUser.value) {
      const profile = await getProfile(currentUser.value.id);
      if (profile.ok && profile.data) currentUser.value = { ...currentUser.value, label: profile.data.display_name || currentUser.value.label, profile: profile.data };
    }
  } catch (error) {
    console.warn('Supabase session restore failed:', error);
  }
  sessionReady.value = true;

  supabase.auth.onAuthStateChange((event, session) => {
    currentUser.value = toAppUser(session?.user);
    if (currentUser.value) {
      const user = currentUser.value;
      ensureProfile(currentUser.value).catch((error) => console.warn('Profile sync failed:', error?.message || error));
      getProfile(user.id).then((profile) => { if (profile.ok && profile.data && currentUser.value?.id === user.id) { currentUser.value = { ...currentUser.value, label: profile.data.display_name || currentUser.value.label, profile: profile.data }; emit(); } });
    }
    emit();
    emitEvent(event);
  });

  if (currentUser.value) {
    ensureProfile(currentUser.value).catch((error) => console.warn('Profile sync failed:', error?.message || error));
    const user = currentUser.value;
    getProfile(user.id).then((profile) => { if (profile.ok && profile.data && currentUser.value?.id === user.id) { currentUser.value = { ...currentUser.value, label: profile.data.display_name || currentUser.value.label, profile: profile.data }; emit(); } });
  }
  emit();
  return { configured: true, error: null, user: currentUser.value };
}

export async function signIn(email, password, options = {}) {
  if (!supabase) {
    return { ok: false, reason: 'not_configured', message: supabaseConfigError?.message };
  }
  try {
    const credentials = { email: String(email || '').trim(), password: String(password || '') };
    const { data, error } = options.captchaToken
      ? await supabase.auth.signInWithPassword(credentials, { captchaToken: options.captchaToken })
      : await supabase.auth.signInWithPassword(credentials);
    if (error) return { ok: false, reason: error.code || 'auth_error', message: error.message };
    currentUser.value = toAppUser(data.user);
    emit();
    return { ok: true, user: currentUser.value };
  } catch (error) {
    return { ok: false, reason: 'network_error', message: error?.message || 'network_error' };
  }
}

export async function signUp(email, password, options = {}) {
  if (!supabase) {
    return { ok: false, reason: 'not_configured', message: supabaseConfigError?.message };
  }
  try {
    const { data, error } = await supabase.auth.signUp({
      email: String(email || '').trim(),
      password: String(password || ''),
      options: {
        // Return verification links to the site the user actually signed up on
        // (localhost in development, the production domain after deployment).
        emailRedirectTo: `${window.location.origin}/`,
        ...(options.profile ? { data: { display_name: options.profile.displayName || null, gender: options.profile.gender || null, age: options.profile.age || null, major: options.profile.major || null, major_detail: options.profile.majorDetail || null } } : {}),
        ...(options.captchaToken ? { captchaToken: options.captchaToken } : {}),
      },
    });
    if (error) return { ok: false, reason: error.code || 'auth_error', message: error.message };
    // With email confirmation enabled Supabase returns a user but no session.
    // An unverified account must not look signed in or pass requireLogin.
    const needsConfirmation = !data.session;
    if (data.session) {
      currentUser.value = toAppUser(data.session.user || data.user);
      emit();
    }
    return { ok: true, needsConfirmation, user: data.session ? currentUser.value : null };
  } catch (error) {
    return { ok: false, reason: 'network_error', message: error?.message || 'network_error' };
  }
}

export async function signOut() {
  if (!supabase) {
    currentUser.value = null;
    emit();
    return { ok: true };
  }
  try {
    const { error } = await supabase.auth.signOut();
    if (error) return { ok: false, reason: error.code || 'auth_error', message: error.message };
    currentUser.value = null;
    emit();
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: 'network_error', message: error?.message || 'network_error' };
  }
}

function classifyResendError(error) {
  const status = Number(error?.status) || 0;
  const code = String(error?.code || error?.name || '').toLowerCase();
  const message = String(error?.message || '').toLowerCase();
  const text = `${code} ${message}`;
  if (status === 429 || text.includes('rate_limit') || /rate limit|too many/.test(message)) return 'rate_limit';
  if (status >= 500 || /smtp|email_sending|error sending|sending.*email|send.*email/.test(text)) return 'email_send_failed';
  if (status === 0 || /fetch|network|timeout|econn|abort/.test(text)) return 'network';
  return error?.code || 'auth_error';
}

export async function resendVerification(email, options = {}) {
  if (!supabase) return { ok: false, reason: 'not_configured', message: supabaseConfigError?.message };
  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: String(email || '').trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        ...(options.captchaToken ? { captchaToken: options.captchaToken } : {}),
      },
    });
    if (error) return { ok: false, reason: classifyResendError(error), message: error.message };
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: 'network', message: error?.message || 'network_error' };
  }
}

export async function requestPasswordReset(email, options = {}) {
  if (!supabase) return { ok: false, reason: 'not_configured', message: supabaseConfigError?.message };
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(String(email || '').trim(), {
      redirectTo: `${window.location.origin}/`,
      ...(options.captchaToken ? { captchaToken: options.captchaToken } : {}),
    });
    if (error) return { ok: false, reason: error.code || 'auth_error', message: error.message };
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: 'network_error', message: error?.message || 'network_error' };
  }
}

export async function updatePassword(password) {
  if (!supabase) return { ok: false, reason: 'not_configured', message: supabaseConfigError?.message };
  try {
    const { error } = await supabase.auth.updateUser({ password: String(password || '') });
    if (error) return { ok: false, reason: error.code || 'auth_error', message: error.message };
    currentUser.value = toAppUser((await supabase.auth.getUser()).data?.user);
    emit();
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: 'network_error', message: error?.message || 'network_error' };
  }
}

export const authState = {
  user: readonly(currentUser),
  ready: readonly(sessionReady),
  configError: supabaseConfigError,
  configured: isSupabaseConfigured,
};
