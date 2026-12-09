import { z } from 'zod';
import { onlyDigits } from './text';

const trimmed = (max: number) => z.string().trim().max(max, `Use no máximo ${max} caracteres.`);
const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || /^https:\/\/[^\s<>"']+$/i.test(v), 'Informe um endereço que comece com https://');
const phone = z
  .string()
  .trim()
  .max(30)
  .refine((v) => v === '' || [10, 11, 12, 13].includes(onlyDigits(v).length), 'Telefone inválido. Use DDD + número.');

export const contactSchema = z
  .object({
    name: trimmed(100).min(2, 'Informe seu nome.'),
    email: z.string().trim().max(160).refine((v) => v === '' || z.email().safeParse(v).success, 'E-mail inválido.'),
    phone,
    store_id: z.coerce.number().int().positive().optional().or(z.literal('').transform(() => undefined)),
    product_id: z.coerce.number().int().positive().optional().or(z.literal('').transform(() => undefined)),
    subject: z.enum(['orcamento', 'disponibilidade', 'duvida', 'outro'], { message: 'Escolha um assunto.' }),
    message: trimmed(3000).min(10, 'Escreva uma mensagem com pelo menos 10 caracteres.'),
    consent: z.literal('on', { message: 'É preciso concordar com o uso dos dados para responder.' }),
  })
  .refine((d) => d.email !== '' || d.phone !== '', {
    message: 'Informe um e-mail ou telefone para retorno.',
    path: ['phone'],
  });

export const SUBJECT_LABELS: Record<string, string> = {
  orcamento: 'Orçamento',
  disponibilidade: 'Disponibilidade de produto',
  duvida: 'Dúvida técnica',
  outro: 'Outro assunto',
};

export const specSchema = z.object({ label: trimmed(60).min(1), value: trimmed(400).min(1) });

export const productSchema = z.object({
  name: trimmed(160).min(2, 'Informe o nome do produto.'),
  slug: z
    .string()
    .trim()
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use apenas letras minúsculas, números e hífens.')
    .or(z.literal('')),
  code: trimmed(40),
  category_id: z.coerce.number().int().positive('Escolha uma categoria.'),
  colors: z.array(trimmed(40).min(1)).max(20),
  description: trimmed(4000),
  specs: z.array(specSchema).max(20),
  image_url: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === '' || /^\/(catalogo|media)\/[A-Za-z0-9._\/-]+$/.test(v), 'Imagem inválida.'),
  is_new: z.boolean(),
  is_active: z.boolean(),
  sort_order: z.coerce.number().int().min(0).max(100000),
});
export type ProductInput = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  name: trimmed(80).min(2, 'Informe o nome.'),
  slug: z.string().trim().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use apenas letras minúsculas, números e hífens.').or(z.literal('')),
  family: trimmed(80).min(2, 'Informe a família (ex.: Perfis em alumínio).'),
  description: trimmed(400),
  sort_order: z.coerce.number().int().min(0).max(1000),
});

export const storeSchema = z.object({
  name: trimmed(80).min(2, 'Informe o nome da loja.'),
  city: trimmed(80).min(2, 'Informe a cidade.'),
  state: z.string().trim().length(2, 'UF com 2 letras.').transform((v) => v.toUpperCase()),
  neighborhood: trimmed(80),
  address: trimmed(200),
  postal_code: z.string().trim().max(9).refine((v) => v === '' || onlyDigits(v).length === 8, 'CEP inválido.'),
  phone,
  whatsapp: phone,
  email: z.string().trim().max(160).refine((v) => v === '' || z.email().safeParse(v).success, 'E-mail inválido.'),
  hours: trimmed(300),
  maps_url: optionalUrl,
  is_active: z.boolean(),
  sort_order: z.coerce.number().int().min(0).max(1000),
});

export const settingsSchema = z.object({
  company_name: trimmed(100).min(2, 'Informe o nome.'),
  legal_name: trimmed(160),
  instagram_url: optionalUrl,
  contact_email: z.string().trim().max(160).refine((v) => v === '' || z.email().safeParse(v).success, 'E-mail inválido.'),
  maxsystem_video: optionalUrl,
});

export const passwordSchema = z
  .object({
    current: z.string().min(1, 'Informe a senha atual.').max(200),
    next: z
      .string()
      .min(10, 'A nova senha precisa ter pelo menos 10 caracteres.')
      .max(200)
      .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Use letras e números.'),
    confirm: z.string(),
  })
  .refine((d) => d.next === d.confirm, { message: 'As senhas não conferem.', path: ['confirm'] });

/** Converte erros do Zod em { campo: mensagem }. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_form');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export const str = (fd: FormData, key: string): string => {
  const v = fd.get(key);
  return typeof v === 'string' ? v : '';
};
