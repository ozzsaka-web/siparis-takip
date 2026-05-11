import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://ocjlnbynjihuqiobyxwz.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9jamxuYnluamlodXFpb2J5eHd6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg0MzM2NTEsImV4cCI6MjA5NDAwOTY1MX0.gnd5udM8btVmJ1qtApXoynMSQ8LCaKdiPqHnrcId_Xw'

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY)