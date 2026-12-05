-- Opslagene fra før profilerne er udgivet på de engelske (internationale)
-- konti (META_PAGE_ID og META_IG_USER_ID). Deres tal skal hentes med den sides
-- token, så de markeres som engelske.
UPDATE "posts" SET "profile" = 'en';
