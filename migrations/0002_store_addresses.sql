-- Endereços e telefones das quatro unidades.
-- Só preenche onde o endereço ainda está vazio: o que já foi editado no painel (/admin/lojas) é mantido.
UPDATE stores SET address = 'R. São Jorge, 08', neighborhood = 'São Cristóvão', city = 'Salvador', postal_code = '41500-080',
  maps_url = CASE WHEN maps_url = '' THEN 'https://www.google.com/maps?cid=2247495499198127317' ELSE maps_url END,
  updated_at = datetime('now')
  WHERE slug = 'sao-cristovao' AND address = '';
UPDATE stores SET address = 'Av. Jorge Amado, S/N', city = 'Camaçari', postal_code = '42801-170', updated_at = datetime('now')
  WHERE slug = 'camacari' AND address = '';
UPDATE stores SET address = 'Rua B, S/N', neighborhood = 'Nova Brasília', city = 'Candeias', postal_code = '43810-200', updated_at = datetime('now')
  WHERE slug = 'candeias' AND address = '';
UPDATE stores SET address = 'R. Campinas', neighborhood = 'Abrantes', city = 'Camaçari', updated_at = datetime('now')
  WHERE slug = 'arembepe' AND address = '';

-- Telefones (ligação e WhatsApp): também só onde ainda estão vazios.
UPDATE stores SET phone = CASE WHEN phone = '' THEN '(71) 98553-6526' ELSE phone END,
  whatsapp = CASE WHEN whatsapp = '' THEN '(71) 98553-6526' ELSE whatsapp END, updated_at = datetime('now')
  WHERE slug = 'sao-cristovao';
UPDATE stores SET phone = CASE WHEN phone = '' THEN '(71) 99217-1018' ELSE phone END,
  whatsapp = CASE WHEN whatsapp = '' THEN '(71) 99217-1018' ELSE whatsapp END, updated_at = datetime('now')
  WHERE slug = 'camacari';
UPDATE stores SET phone = CASE WHEN phone = '' THEN '(71) 99151-1441' ELSE phone END,
  whatsapp = CASE WHEN whatsapp = '' THEN '(71) 99151-1441' ELSE whatsapp END, updated_at = datetime('now')
  WHERE slug = 'candeias';
UPDATE stores SET phone = CASE WHEN phone = '' THEN '(71) 98165-4545' ELSE phone END,
  whatsapp = CASE WHEN whatsapp = '' THEN '(71) 98165-4545' ELSE whatsapp END, updated_at = datetime('now')
  WHERE slug = 'arembepe';
