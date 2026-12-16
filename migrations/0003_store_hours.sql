-- Horário de funcionamento das quatro unidades (só onde ainda está vazio; edições do painel são mantidas).
UPDATE stores SET hours = 'Das 7h30 às 17h30', updated_at = datetime('now')
  WHERE slug IN ('sao-cristovao', 'camacari', 'candeias', 'arembepe') AND hours = '';
