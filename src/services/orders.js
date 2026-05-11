import { sb } from '../lib/supabase'

export async function getActiveOrders() {
  const { data, error } = await sb
    .from('orders')
    .select(`
      *,
      customers(id, name),
      order_items(
        *,
        productions(*),
        shipments(*)
      )
    `)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function getClosedOrders() {
  const { data, error } = await sb
    .from('orders')
    .select(`
      *,
      customers(id, name),
      order_items(
        *,
        productions(*),
        shipments(*)
      )
    `)
    .eq('status', 'closed')
    .order('closed_at', { ascending: false })
  if (error) throw error
  return data
}

export async function createOrder({ order_code, customer_id, order_date }) {
  const { data, error } = await sb
    .from('orders')
    .insert({ order_code, customer_id, order_date, status: 'active' })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateOrder(id, fields) {
  const { data, error } = await sb
    .from('orders')
    .update(fields)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function closeOrder(id) {
  const { error } = await sb
    .from('orders')
    .update({ status: 'closed', closed_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function reopenOrder(id) {
  const { error } = await sb
    .from('orders')
    .update({ status: 'active', closed_at: null })
    .eq('id', id)
  if (error) throw error
}

export async function deleteOrder(id) {
  const { error } = await sb
    .from('orders')
    .delete()
    .eq('id', id)
  if (error) throw error
}

export async function createOrderItem(item) {
  const { data, error } = await sb
    .from('order_items')
    .insert(item)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateOrderItem(id, fields) {
  const { error } = await sb
    .from('order_items')
    .update(fields)
    .eq('id', id)
  if (error) throw error
}

export async function deleteOrderItem(id) {
  const { error } = await sb
    .from('order_items')
    .delete()
    .eq('id', id)
  if (error) throw error
}