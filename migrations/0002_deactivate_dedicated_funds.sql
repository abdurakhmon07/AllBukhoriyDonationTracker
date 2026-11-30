-- Existing databases may still contain the future dedicated funds.
-- Deactivate them rather than deleting historical ledger rows.
UPDATE funds
SET active = 0
WHERE name_en IN ('Zakat', 'Ramadan')
   OR name_uz IN ('Zakot', 'Ramazon')
   OR name_ru IN ('Закят', 'Рамадан');
