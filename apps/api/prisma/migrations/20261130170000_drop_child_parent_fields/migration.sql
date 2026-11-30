-- დედისა და მამის სახელი, გვარი და დაბადების თარიღი — არავინ იყენებდა,
-- ამიტომ აღარ ვინახავთ და უკვე შეგროვებულიც იშლება.
ALTER TABLE "children"
  DROP COLUMN "motherFirstName",
  DROP COLUMN "motherLastName",
  DROP COLUMN "motherBirthDate",
  DROP COLUMN "fatherFirstName",
  DROP COLUMN "fatherLastName",
  DROP COLUMN "fatherBirthDate";
