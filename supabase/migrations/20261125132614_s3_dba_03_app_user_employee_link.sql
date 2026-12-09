-- S3-DBA-03: preserve existing application users without an employee record.
ALTER TABLE public.app_user
    ADD COLUMN empno varchar(5);

ALTER TABLE public.app_user
    ADD CONSTRAINT app_user_empno_fkey
    FOREIGN KEY (empno) REFERENCES public.employee(empno);

COMMENT ON COLUMN public.app_user.empno IS
    'Optional Employee link. This association does not grant Human Resources or salary rights.';
