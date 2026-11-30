-- Repair the four affected strings if the initial hosted migration was
-- transported through a legacy console encoding. Fresh UTF-8 installs are unchanged.
do $$
declare
    v_function regprocedure;
    v_definition text;
    v_fixed text;
begin
    foreach v_function in array array[
        'expenseflow.hash_password(text)'::regprocedure,
        'expenseflow.actor(text, boolean)'::regprocedure,
        'expenseflow.check_role(expenseflow.accounts, expenseflow.account_role)'::regprocedure,
        'public.ef_identity(text, text, jsonb)'::regprocedure
    ] loop
        v_definition := pg_get_functiondef(v_function);
        v_fixed := replace(v_definition, 'ben' || chr(65533) || 'tigt', 'benötigt');
        v_fixed := replace(v_fixed, 'h' || chr(65533) || 'chstens', 'höchstens');
        v_fixed := replace(v_fixed, 'und ' || chr(65533) || 'ndere', 'und ändere');
        v_fixed := replace(v_fixed, 'F' || chr(65533) || 'r diese', 'Für diese');
        v_fixed := replace(v_fixed, 'W' || chr(65533) || 'hle', 'Wähle');
        if v_fixed <> v_definition then
            execute v_fixed;
        end if;
    end loop;
end $$;
