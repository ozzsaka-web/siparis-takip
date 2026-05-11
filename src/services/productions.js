import { sb } from '../lib/supabase'

export async function addProduction({ order_item_id, quantity_m, unit_cost, currency, exchange_rate, production_date }) {
  const { data, error } = await sb
    .from('productions')
    .insert({ order_item_id, quantity_m, unit_cost, currency, exchange_rate, production_date })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateProduction(id, fields) {
  const { error } = await sb
    .from('productions')
    .update(fields)
    .eq('id', id)
  if (error) throw error
}

export async function deleteProduction(id) {
  const { error } = await sb
    .from('productions')
    .delete()
    .eq('id', id)
  if (error) throw error
}
