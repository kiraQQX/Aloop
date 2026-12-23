import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const DICT = {
  'auth.resend': '重新发送验证邮件',
  'auth.resendSent': '验证邮件已重新发送',
  'auth.resendCountdown': '重新发送（{seconds} 秒）',
  'auth.rateLimit': '操作过于频繁，请稍后再试。',
  'auth.emailSendFailed': '验证邮件发送失败，请稍后重试。',
  'auth.network': '网络异常，请稍后重试。',
  'auth.signoutConfirm': '确定退出当前账号吗？',
  'auth.signoutUnsavedConfirm': '有 {count} 条云端灵感存在未同步的修改，退出登录后这些修改会丢失。确定仍要退出吗？',
};

function buildModalDom() {
  document.body.innerHTML = `
    <button id="authOpen" type="button"></button>
    <div id="authBackdrop" hidden>
      <section id="authModal" role="dialog">
        <button id="authClose" type="button"></button>
        <h2 id="authTitle"></h2>
        <button id="authLoginTab" type="button"></button>
        <button id="authSignupTab" type="button"></button>
        <form id="authForm">
          <div id="authEmailWrap"><input id="authEmail" type="email" /></div>
          <div><label id="authPasswordLabel"></label><input id="authPassword" type="password" /></div>
          <div id="authConfirmWrap"><input id="authConfirm" type="password" /></div>
          <div id="authCaptcha" hidden></div>
          <button class="auth-submit" type="submit"><span></span></button>
        </form>
        <p id="authMessage"></p>
        <button id="authResend" type="button" hidden data-i18n="auth.resend">重新发送验证邮件</button>
        <button id="authForgot" type="button" hidden></button>
      </section>
    </div>`;
}

async function loadModal(resendVerification = vi.fn().mockResolvedValue({ ok: true })) {
  vi.resetModules();
  buildModalDom();
  window.Aloop = {
    i18n: { t: (key) => DICT[key] ?? key },
    auth: {
      configured: true,
      user: null,
      onChange: vi.fn(),
      resendVerification,
    },
  };
  await import('../assets/js/ui/authmodal.js');
  window.Aloop.authModal.open();
  document.getElementById('authEmail').value = 'ada@example.com';
  const resend = document.getElementById('authResend');
  resend.hidden = false;
  return { resend, resendVerification };
}

describe('account dialog resend verification', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
    delete window.Aloop;
  });

  it('starts a 60 second cooldown after a successful resend', async () => {
    const { resend, resendVerification } = await loadModal();
    resend.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(resendVerification).toHaveBeenCalledWith('ada@example.com', { captchaToken: '' });
    expect(document.getElementById('authMessage').textContent).toBe(DICT['auth.resendSent']);
    expect(resend.disabled).toBe(true);
    expect(resend.textContent).toBe('重新发送（60 秒）');

    await vi.advanceTimersByTimeAsync(1000);
    expect(resend.textContent).toBe('重新发送（59 秒）');
    // Clicks during the cooldown are ignored.
    resend.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(resendVerification).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(59000);
    expect(resend.disabled).toBe(false);
    expect(resend.textContent).toBe(DICT['auth.resend']);
    resend.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(resendVerification).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['rate_limit', '操作过于频繁，请稍后再试。'],
    ['email_send_failed', '验证邮件发送失败，请稍后重试。'],
    ['network', '网络异常，请稍后重试。'],
  ])('shows a distinct message for %s without starting the cooldown', async (reason, expected) => {
    const { resend } = await loadModal(vi.fn().mockResolvedValue({ ok: false, reason }));
    resend.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(document.getElementById('authMessage').textContent).toBe(expected);
    expect(resend.disabled).toBe(false);
    expect(resend.textContent).toBe(DICT['auth.resend']);
  });

  it('warns that unsynced cloud changes will be lost before signing out', async () => {
    await loadModal();
    const signOut = vi.fn().mockResolvedValue({ ok: true });
    const unsyncedCount = vi.fn().mockResolvedValue(2);
    window.Aloop.auth.user = { id: 'user-1', label: 'ada' };
    window.Aloop.auth.signOut = signOut;
    window.Aloop.auth.unsyncedSparkCount = unsyncedCount;
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);

    document.getElementById('authOpen').click();
    await vi.advanceTimersByTimeAsync(0);
    expect(confirm).toHaveBeenCalledWith(
      '有 2 条云端灵感存在未同步的修改，退出登录后这些修改会丢失。确定仍要退出吗？',
    );
    expect(signOut).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    document.getElementById('authOpen').click();
    await vi.advanceTimersByTimeAsync(0);
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
