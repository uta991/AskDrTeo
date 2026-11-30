-- წაშლილი ანგარიშების სახელი, ფოსტა და ნომერი ისტორიიდანაც იშლება —
-- რჩება მხოლოდ როლი და სტატუსი.
UPDATE "audit_logs"
SET "before" = jsonb_build_object('role', "before"->'role', 'status', "before"->'status')
WHERE "entityType" = 'User' AND "action" = 'DELETE' AND "before" IS NOT NULL;

-- თანამშრომლის შექმნისას მთელი პროფილი იწერებოდა — ვტოვებთ მხოლოდ როლს.
UPDATE "audit_logs"
SET "after" = jsonb_build_object('role', "after"->'role'),
    "description" = regexp_replace("description", ':\s*\S+@\S+$', '')
WHERE "entityType" = 'User' AND "action" = 'CREATE' AND "after" IS NOT NULL;
