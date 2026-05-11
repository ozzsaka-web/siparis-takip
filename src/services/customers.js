import { sb } from '../lib/supabase'

export async function getCustomers() {
  const { data, error } = await sb
    .from('customers')
    .select('*')
    .order('name')
  if (error) throw error
  return data
}

export async function createCustomer(name) {
  const { data, error } = await sb
    .from('customers')
    .insert({ name })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function getOrCreateCustomer(name) {
  const upper = name.toUpperCase().trim()
  const { data: existing } = await sb
    .from('customers')
    .select('*')
    .ilike('name', upper)
    .single()
  if (existing) return existing
  return await createCustomer(upper)
}

export async function getCustomersWithBalance() {
  const { data: customers, error } = await sb
    .from('customers')
    .select(`
      *,
      orders(
        id, status,
        order_items(
          id,
          shipments(quantity_m, sale_price, currency, exchange_rate)
        )
      ),
      collections(*)
    `)
    .order('name')
  if (error) throw error
  return customers
}

export async function addCollection({ customer_id, amount, currency, exchange_rate, collection_date, notes }) {
  const { error } = await sb
    .from('collections')
    .insert({ customer_id, amount, currency, exchange_rate, collection_date, notes })
  if (error) throw error
}

export async function deleteCustomer(id) {
  const { error } = await sb
    .from('customers')
    .delete()
    .eq('id', id)
  if (error) throw error
}