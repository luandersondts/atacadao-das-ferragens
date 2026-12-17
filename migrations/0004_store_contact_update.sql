-- Atualização de contato (pedido do cliente):
--  - São Cristóvão: novo telefone/WhatsApp
--  - Camaçari: novo endereço
--  - Arembepe: novo endereço
-- Só altera quando o valor ainda é o anterior (ou vazio): uma edição feita no painel depois disso é mantida.
UPDATE stores SET phone = '(71) 98744-3223', updated_at = datetime('now')
  WHERE slug = 'sao-cristovao' AND phone IN ('', '(71) 98553-6526');
UPDATE stores SET whatsapp = '(71) 98744-3223', updated_at = datetime('now')
  WHERE slug = 'sao-cristovao' AND whatsapp IN ('', '(71) 98553-6526');
UPDATE stores SET address = 'R. dos Vencedores, 168 (Posto BR, ao lado do Espaço 2000)', neighborhood = 'Nova Vitória',
  city = 'Camaçari', postal_code = '42800-970', updated_at = datetime('now')
  WHERE slug = 'camacari' AND address IN ('', 'Av. Jorge Amado, S/N');
UPDATE stores SET address = 'Rua das Alfazemas, Quadra B, Lote 4', neighborhood = 'Arembepe', city = 'Camaçari',
  postal_code = '', updated_at = datetime('now')
  WHERE slug = 'arembepe' AND address IN ('', 'R. Campinas');
