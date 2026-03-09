import * as fs from 'fs';
import * as dotenv from 'dotenv';
dotenv.config({ path: 'frontend/.env' });

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || '';

async function run() {
    try {
        const res = await fetch(`${supabaseUrl}/rest/v1/product_promotions?select=*&limit=1`, {
            headers: {
                'apikey': supabaseKey,
                'Authorization': `Bearer ${supabaseKey}`
            }
        });
        const data = await res.json();
        console.log("Response:", res.status, data);
    } catch (e) {
        console.error(e);
    }
}
run();
