-- SMS-ზე თანხმობა ყველა არსებულ მშობელს ჩაერთოს (opt-out მოდელი):
-- ვისაც არ უნდა, პროფილიდან გამორთავს.
UPDATE "users"
SET "marketingConsentAt" = NOW()
WHERE "role" = 'PARENT' AND "marketingConsentAt" IS NULL AND "deletedAt" IS NULL;
