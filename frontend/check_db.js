import * as dotenv from 'dotenv';
dotenv.config({ path: '.env' });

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
        const text = await res.text();
        console.log("Response:", res.status, text);
    } catch (e) {
        console.error(e);
    }
}
run();
