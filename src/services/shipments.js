import { sb } from '../lib/supabase'

export async function addShipment({ order_item_id, quantity_m, sale_price, currency, exchange_rate, shipped_at }) {
  const { data, error } = await sb
    .from('shipments')
    .insert({ order_item_id, quantity_m, sale_price, currency, exchange_rate, shipped_at })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateShipment(id, fields) {
  const { error } = await sb
    .from('shipments')
    .update(fields)
    .eq('id', id)
  if (error) throw error
}

export async function deleteShipment(id) {
  const { error } = await sb
    .from('shipments')
    .delete()
    .eq('id', id)
  if (error) throw error
}