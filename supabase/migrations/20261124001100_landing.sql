-- =============================================================================
-- 1100 · Landing (fase 7): tipo de cambio aproximado por país (editable en /admin/paises)
-- =============================================================================
alter table public.country_settings add column usd_rate numeric(14, 4);

update public.country_settings set usd_rate = v.rate
from (values ('CO', 4000), ('MX', 18), ('EC', 1), ('GT', 7.7), ('CL', 950), ('PE', 3.7), ('AR', 1200), ('US', 1)) as v(code, rate)
where country_code = v.code and usd_rate is null;
