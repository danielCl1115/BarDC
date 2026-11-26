  -- =============================================================================
  --  CATEGORÍAS DE PRODUCTOS: pega TODO este archivo en Supabase -> SQL Editor
  --  -> Run. Es seguro correrlo más de una vez. No cambia ningún dato: solo
  --  agrega una columna nueva y vacía (categoria) a la tabla de productos.
  --  Los productos que ya existen quedan "sin categoría" hasta que les pongas una.
  -- =============================================================================
  
  -- 15. CATEGORÍAS DE PRODUCTOS
  --     Una categoría por producto (Cervezas, Aguardientes, Snacks...). Al abrir
  --     una cuenta se elige primero la categoría y solo salen esos productos.
  alter table public.productos
    add column if not exists categoria text;
  
  do $$
  begin
    if not exists (
      select 1 from pg_constraint
      where conname = 'productos_categoria_check' and conrelid = 'public.productos'::regclass
    ) then
      alter table public.productos
        add constraint productos_categoria_check
        check (categoria is null or char_length(btrim(categoria)) between 1 and 40);
    end if;
  end $$;
  
  create index if not exists productos_categoria_idx on public.productos (bar_id, categoria);
