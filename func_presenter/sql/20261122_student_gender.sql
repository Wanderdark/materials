BEGIN;

ALTER TABLE public.classroom_students
  ADD COLUMN IF NOT EXISTS gender text
  CONSTRAINT classroom_students_gender_check CHECK (gender IN ('M', 'F'));

NOTIFY pgrst, 'reload schema';

COMMIT;
