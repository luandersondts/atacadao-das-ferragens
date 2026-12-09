// Interações do painel administrativo. Tudo funciona sem JS; aqui só melhoramos a experiência.

// Confirmação antes de ações destrutivas
document.querySelectorAll<HTMLFormElement>('form[data-confirm]').forEach((form) => {
  form.addEventListener('submit', (e) => {
    if (!window.confirm(form.dataset.confirm ?? 'Confirmar?')) e.preventDefault();
  });
});

// Estado de carregamento nos botões de envio (evita duplo clique)
document.querySelectorAll<HTMLFormElement>('form[data-busy-form]').forEach((form) => {
  form.addEventListener('submit', (e) => {
    if (e.defaultPrevented) return;
    const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (btn) {
      // Adia para não cancelar o próprio envio
      setTimeout(() => btn.setAttribute('aria-busy', 'true'), 0);
    }
  });
});

// Filtros que enviam ao mudar
document.querySelectorAll('select[data-autosubmit]').forEach((sel) => {
  sel.addEventListener('change', () => sel.closest('form')?.requestSubmit());
});

// Linhas de especificação
const specList = document.querySelector<HTMLElement>('[data-spec-list]');
const specTemplate = document.querySelector<HTMLTemplateElement>('#spec-row-template');
document.querySelector('[data-spec-add]')?.addEventListener('click', () => {
  if (!specList || !specTemplate) return;
  if (specList.querySelectorAll('[data-spec-row]').length >= 20) return;
  const row = specTemplate.content.firstElementChild!.cloneNode(true) as HTMLElement;
  specList.appendChild(row);
  row.querySelector<HTMLInputElement>('input')?.focus();
});
specList?.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('[data-spec-remove]');
  if (!btn) return;
  const row = btn.closest('[data-spec-row]');
  if (!row) return;
  if (specList.querySelectorAll('[data-spec-row]').length > 1) row.remove();
  else row.querySelectorAll('input').forEach((i) => (i.value = ''));
});

// Upload de imagem: pré-visualização e redução no navegador (máx. 1600 px, WebP)
const imageInput = document.querySelector<HTMLInputElement>('[data-image-input]');
const preview = document.querySelector<HTMLElement>('[data-image-preview]');
const imageError = document.querySelector<HTMLElement>('[data-image-error]');
const removeBox = document.querySelector<HTMLInputElement>('[data-image-remove]');
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 1600;

function showPreview(src: string) {
  if (!preview) return;
  preview.innerHTML = '';
  const img = document.createElement('img');
  img.src = src;
  img.alt = 'Pré-visualização da nova imagem';
  preview.appendChild(img);
}

async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.type === 'image/webp' && file.size < 800 * 1024) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
  if (!blob || blob.type !== 'image/webp') return file; // navegador sem suporte a WebP: envia o original
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.webp', { type: 'image/webp' });
}

imageInput?.addEventListener('change', async () => {
  const file = imageInput.files?.[0];
  if (imageError) imageError.textContent = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    if (imageError) imageError.textContent = 'Formato não suportado. Use JPG, PNG ou WebP.';
    imageInput.value = '';
    return;
  }
  try {
    const processed = await shrink(file);
    if (processed.size > MAX_BYTES) {
      if (imageError) imageError.textContent = 'A imagem continua maior que 5 MB. Escolha outra.';
      imageInput.value = '';
      return;
    }
    if (processed !== file) {
      const dt = new DataTransfer();
      dt.items.add(processed);
      imageInput.files = dt.files;
    }
    showPreview(URL.createObjectURL(processed));
    if (removeBox) removeBox.checked = false;
  } catch {
    if (file.size > MAX_BYTES) {
      if (imageError) imageError.textContent = 'A imagem deve ter no máximo 5 MB.';
      imageInput.value = '';
    } else {
      showPreview(URL.createObjectURL(file));
    }
  }
});

removeBox?.addEventListener('change', () => {
  if (!preview) return;
  preview.style.opacity = removeBox.checked ? '0.35' : '1';
});
