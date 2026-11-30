-- The admin order list also returns the full delivery address exactly as the customer entered it at checkout
-- (recipient, address lines, city, province, postal code, country, delivery phone), so the owner can see
-- where to deliver straight from the Orders list and the Dashboard. Only admins can call this function.
-- Same signature as before, so existing grants are kept.
create or replace function public.admin_list_orders(
  p_search text default null,
  p_fulfilment text default null,
  p_payment text default null,
  p_attention boolean default null,
  p_include_test boolean default true,
  p_limit integer default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  lim integer := greatest(1, least(coalesce(p_limit, 25), 100));
  off integer := greatest(0, coalesce(p_offset, 0));
  pattern text;
  digits text;
  total bigint;
  rows jsonb;
begin
  perform private.require_admin();
  pattern := case when coalesce(btrim(p_search), '') = '' then null
                  else '%' || replace(replace(replace(lower(left(btrim(p_search), 80)), '\', '\\'), '%', '\%'), '_', '\_') || '%' end;
  digits := nullif(regexp_replace(coalesce(left(p_search, 80), ''), '[^0-9]', '', 'g'), '');
  if digits is not null and char_length(digits) < 4 then
    digits := null;
  end if;
  select count(*) into total from public.orders o
   where (pattern is null or lower(o.order_number) like pattern escape '\' or lower(o.customer_email) like pattern escape '\' or lower(o.customer_name) like pattern escape '\'
          or (digits is not null and regexp_replace(o.customer_phone, '[^0-9]', '', 'g') like '%' || digits || '%'))
     and (p_fulfilment is null or o.fulfilment_status = p_fulfilment)
     and (p_payment is null or o.payment_status = p_payment)
     and (p_attention is null or o.needs_attention = p_attention)
     and (coalesce(p_include_test, true) or not o.is_test);
  select coalesce(jsonb_agg(r order by r.placed_at desc), '[]'::jsonb) into rows from (
    select o.id, o.order_number, o.placed_at, o.customer_name, o.customer_email, o.customer_phone,
           o.shipping_address ->> 'city' as shipping_city, o.shipping_address ->> 'province' as shipping_province,
           o.shipping_address,
           o.total_pkr, o.payment_status, o.fulfilment_status,
           o.payment_method_label, o.needs_attention, o.attention_reason, o.is_test,
           (select coalesce(sum(i.quantity), 0) from public.order_items i where i.order_id = o.id) as item_count
      from public.orders o
     where (pattern is null or lower(o.order_number) like pattern escape '\' or lower(o.customer_email) like pattern escape '\' or lower(o.customer_name) like pattern escape '\'
            or (digits is not null and regexp_replace(o.customer_phone, '[^0-9]', '', 'g') like '%' || digits || '%'))
       and (p_fulfilment is null or o.fulfilment_status = p_fulfilment)
       and (p_payment is null or o.payment_status = p_payment)
       and (p_attention is null or o.needs_attention = p_attention)
       and (coalesce(p_include_test, true) or not o.is_test)
     order by o.placed_at desc limit lim offset off) r;
  return jsonb_build_object('total', total, 'rows', rows);
end;
$$;
