-- შესვლის/დადასტურების კოდები SMS-ების ჟურნალში ღიად აღარ ინახება.
-- ძველ ჩანაწერებში კოდს ვფარავთ — ბაზის გაჟონვისას არაფერი უნდა ჩანდეს.
UPDATE "sms_messages"
SET "body" = regexp_replace("body", '[0-9]{4,8}', '••••••', 'g')
WHERE "templateKey" LIKE 'otp_%' OR "templateKey" = 'login_code';
