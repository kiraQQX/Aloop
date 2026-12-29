import { beforeEach, describe, expect, it, vi } from 'vitest';

const fakeAuth = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  resend: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}));

vi.mock('../src/lib/supabase', () => ({
  supabase: { auth: fakeAuth },
  supabaseConfigError: null,
  isSupabaseConfigured: true,
}));

vi.mock('../src/lib/data', () => ({
  ensureProfile: vi.fn().mockResolvedValue(null),
  getProfile: vi.fn().mockResolvedValue({ ok: true, data: null }),
  updateProfile: vi.fn(),
}));

const authModule = await import('../src/lib/auth.js');
const dataModule = await import('../src/lib/data.js');

const authUser = { id: 'user-1', email: 'ada@example.com', user_metadata: { display_name: 'Ada' } };

describe('Supabase auth service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dataModule.ensureProfile.mockResolvedValue(null);
    dataModule.getProfile.mockResolvedValue({ ok: true, data: null });
    fakeAuth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  });

  it('restores a persisted session on init', async () => {
    fakeAuth.getSession.mockResolvedValue({ data: { session: { user: authUser } }, error: null });
    const result = await authModule.initAuth();
    expect(result.configured).toBe(true);
    expect(authModule.authState.user.value).toEqual({ id: 'user-1', email: 'ada@example.com', label: 'Ada', mode: 'supabase' });
    expect(fakeAuth.onAuthStateChange).toHaveBeenCalledTimes(1);
  });

  it('signs in with the official password grant', async () => {
    fakeAuth.signInWithPassword.mockResolvedValue({ data: { user: authUser }, error: null });
    const result = await authModule.signIn('ada@example.com', 'secret');
    expect(fakeAuth.signInWithPassword).toHaveBeenCalledWith({ email: 'ada@example.com', password: 'secret' });
    expect(result.ok).toBe(true);
    expect(result.user.label).toBe('Ada');
  });

  it('maps invalid credentials to a failure without throwing', async () => {
    fakeAuth.signInWithPassword.mockResolvedValue({ data: { user: null }, error: { code: 'invalid_credentials', message: 'Invalid login credentials' } });
    const result = await authModule.signIn('ada@example.com', 'wrong');
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('invalid_credentials');
  });

  it('reports a network failure explicitly', async () => {
    fakeAuth.signInWithPassword.mockRejectedValue(new Error('fetch failed'));
    const result = await authModule.signIn('ada@example.com', 'secret');
    expect(result).toEqual({ ok: false, reason: 'network_error', message: 'fetch failed' });
  });

  it('flags a signup that still needs email confirmation without marking the user as signed in', async () => {
    fakeAuth.signOut.mockResolvedValue({ error: null });
    await authModule.signOut();
    fakeAuth.signUp.mockResolvedValue({ data: { user: authUser, session: null }, error: null });
    const result = await authModule.signUp('ada@example.com', 'secret');
    expect(result.ok).toBe(true);
    expect(result.needsConfirmation).toBe(true);
    expect(result.user).toBeNull();
    expect(authModule.authState.user.value).toBeNull();
    expect(authModule.getCurrentUser()).toBeNull();
  });

  it('treats an already-registered email with empty identities as a generic pending signup', async () => {
    fakeAuth.signOut.mockResolvedValue({ error: null });
    await authModule.signOut();
    fakeAuth.signUp.mockResolvedValue({
      data: { user: { ...authUser, identities: [] }, session: null },
      error: null,
    });
    const result = await authModule.signUp('ada@example.com', 'secret');
    expect(result).toMatchObject({ ok: true, needsConfirmation: true, user: null });
    expect(authModule.authState.user.value).toBeNull();
  });

  it('keeps the signed-in user when signup returns a session', async () => {
    fakeAuth.signUp.mockResolvedValue({ data: { user: authUser, session: { access_token: 'token' } }, error: null });
    const result = await authModule.signUp('ada@example.com', 'secret');
    expect(result.ok).toBe(true);
    expect(result.needsConfirmation).toBe(false);
    expect(result.user).toMatchObject({ id: 'user-1', email: 'ada@example.com' });
    expect(authModule.authState.user.value).toMatchObject({ id: 'user-1' });
  });

  it('forwards the CAPTCHA token for signup, login, resend and password reset', async () => {
    fakeAuth.signUp.mockResolvedValue({ data: { user: authUser, session: null }, error: null });
    fakeAuth.signInWithPassword.mockResolvedValue({ data: { user: authUser }, error: null });
    fakeAuth.resend.mockResolvedValue({ error: null });
    fakeAuth.resetPasswordForEmail.mockResolvedValue({ error: null });
    await authModule.signUp('ada@example.com', 'secret', { captchaToken: 'captcha-signup' });
    expect(fakeAuth.signUp).toHaveBeenCalledWith({
      email: 'ada@example.com',
      password: 'secret',
      options: { emailRedirectTo: expect.stringMatching(/^https?:\/\/.+\/$/), captchaToken: 'captcha-signup' },
    });
    await authModule.signIn('ada@example.com', 'secret', { captchaToken: 'captcha-login' });
    expect(fakeAuth.signInWithPassword).toHaveBeenCalledWith(
      { email: 'ada@example.com', password: 'secret' },
      { captchaToken: 'captcha-login' },
    );
    await authModule.resendVerification('ada@example.com', { captchaToken: 'captcha-resend' });
    expect(fakeAuth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'ada@example.com',
      options: { emailRedirectTo: expect.stringMatching(/^https?:\/\/.+\/$/), captchaToken: 'captcha-resend' },
    });
    await authModule.requestPasswordReset('ada@example.com', { captchaToken: 'captcha-reset' });
    expect(fakeAuth.resetPasswordForEmail).toHaveBeenCalledWith('ada@example.com', {
      redirectTo: expect.stringMatching(/^https?:\/\/.+\/$/),
      captchaToken: 'captcha-reset',
    });
  });

  it('classifies resend failures into rate limit, send failure and network errors', async () => {
    fakeAuth.resend.mockResolvedValueOnce({ error: { status: 429, code: 'over_email_send_rate_limit', message: 'Email rate limit exceeded' } });
    await expect(authModule.resendVerification('ada@example.com')).resolves.toMatchObject({ ok: false, reason: 'rate_limit' });
    fakeAuth.resend.mockResolvedValueOnce({ error: { status: 500, code: 'unexpected_failure', message: 'Error sending confirmation email' } });
    await expect(authModule.resendVerification('ada@example.com')).resolves.toMatchObject({ ok: false, reason: 'email_send_failed' });
    fakeAuth.resend.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(authModule.resendVerification('ada@example.com')).resolves.toMatchObject({ ok: false, reason: 'network' });
  });

  it('clears the user on sign out', async () => {
    fakeAuth.signOut.mockResolvedValue({ error: null });
    const result = await authModule.signOut();
    expect(result.ok).toBe(true);
    expect(authModule.authState.user.value).toBeNull();
  });

  it('does not double-subscribe when initAuth runs twice', async () => {
    // initAuth is idempotent: later calls must not add another auth listener.
    const before = fakeAuth.onAuthStateChange.mock.calls.length;
    await authModule.initAuth();
    await authModule.initAuth();
    expect(fakeAuth.onAuthStateChange.mock.calls.length).toBe(before);
  });
});
