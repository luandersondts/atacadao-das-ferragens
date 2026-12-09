// Formulário de contato: validação no cliente, envio assíncrono e feedback visual.
// Sem JavaScript, o formulário continua funcionando por POST tradicional.

const form = document.querySelector<HTMLFormElement>('[data-contact-form]');

if (form) {
  const success = document.querySelector<HTMLElement>('[data-success]')!;
  const formError = document.querySelector<HTMLElement>('[data-form-error]')!;
  const formErrorText = document.querySelector<HTMLElement>('[data-form-error-text]')!;
  const submit = form.querySelector<HTMLButtonElement>('[data-submit]')!;
  const submitLabel = form.querySelector<HTMLElement>('[data-submit-label]')!;
  const newMessage = document.querySelector<HTMLButtonElement>('[data-new-message]');
  const message = form.querySelector<HTMLTextAreaElement>('textarea[name="message"]')!;
  const counter = form.querySelector<HTMLElement>('[data-char-count]');
  const phone = form.querySelector<HTMLInputElement>('[data-phone-mask]');

  const updateCount = () => counter && (counter.textContent = String(message.value.length));
  message.addEventListener('input', updateCount);
  updateCount();

  // Máscara simples de telefone brasileiro
  phone?.addEventListener('input', () => {
    const d = phone.value.replace(/\D/g, '').slice(0, 11);
    let out = d;
    if (d.length > 2) out = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 6) out = `(${d.slice(0, 2)}) ${d.slice(2, d.length === 11 ? 7 : 6)}-${d.slice(d.length === 11 ? 7 : 6)}`;
    phone.value = out;
  });

  function setError(name: string, text: string) {
    const el = form!.querySelector<HTMLElement>(`[data-error-for="${name}"]`);
    const input = form!.querySelector<HTMLElement>(`[name="${name}"]`);
    if (el) el.textContent = text;
    if (input) {
      if (text) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }

  function clearErrors() {
    form!.querySelectorAll<HTMLElement>('[data-error-for]').forEach((el) => (el.textContent = ''));
    form!.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    formError.hidden = true;
  }

  function validate(fd: FormData): Record<string, string> {
    const errors: Record<string, string> = {};
    const name = String(fd.get('name') ?? '').trim();
    const email = String(fd.get('email') ?? '').trim();
    const tel = String(fd.get('phone') ?? '').replace(/\D/g, '');
    const msg = String(fd.get('message') ?? '').trim();
    if (name.length < 2) errors.name = 'Informe seu nome.';
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'E-mail inválido.';
    if (tel && ![10, 11, 12, 13].includes(tel.length)) errors.phone = 'Telefone inválido. Use DDD + número.';
    if (!email && !tel) errors.phone = 'Informe um e-mail ou telefone para retorno.';
    if (msg.length < 10) errors.message = 'Escreva uma mensagem com pelo menos 10 caracteres.';
    if (!fd.get('consent')) errors.consent = 'É preciso concordar com o uso dos dados para responder.';
    return errors;
  }

  function focusFirstError(errors: Record<string, string>) {
    const first = Object.keys(errors)[0];
    form!.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();
    const fd = new FormData(form);
    const errors = validate(fd);
    if (Object.keys(errors).length) {
      for (const [k, v] of Object.entries(errors)) setError(k, v);
      focusFirstError(errors);
      return;
    }

    submit.setAttribute('aria-busy', 'true');
    submitLabel.textContent = 'Enviando…';
    try {
      const res = await fetch(form.action, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; fields?: Record<string, string> };
      if (res.ok && data.ok) {
        form.reset();
        updateCount();
        form.hidden = true;
        success.hidden = false;
        if (newMessage) newMessage.hidden = false;
        success.scrollIntoView({ behavior: 'smooth', block: 'center' });
        success.focus?.();
        return;
      }
      if (data.fields) {
        for (const [k, v] of Object.entries(data.fields)) setError(k, v);
        focusFirstError(data.fields);
      }
      formErrorText.textContent = data.error ?? 'Não foi possível enviar agora. Tente novamente em instantes.';
      formError.hidden = false;
    } catch {
      formErrorText.textContent = 'Sem conexão com o servidor. Verifique sua internet e tente novamente.';
      formError.hidden = false;
    } finally {
      submit.removeAttribute('aria-busy');
      submitLabel.textContent = 'Enviar mensagem';
      // Reinicia o desafio do Turnstile, se ativo
      (window as unknown as { turnstile?: { reset: () => void } }).turnstile?.reset();
    }
  });

  newMessage?.addEventListener('click', () => {
    success.hidden = true;
    newMessage.hidden = true;
    form.hidden = false;
    // Remove ?enviado=1 da URL
    history.replaceState(null, '', location.pathname);
    form.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
  });
}
