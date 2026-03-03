import { supabase } from "@/lib/supabase";

/**
 * Anti-Fraud Service
 * Device fingerprinting, IP tracking, and fraud detection
 */

// FingerprintJS-like lightweight browser fingerprint
async function generateDeviceFingerprint(): Promise<string> {
    const components: string[] = [];

    // Screen info
    components.push(`${screen.width}x${screen.height}x${screen.colorDepth}`);

    // Timezone
    components.push(Intl.DateTimeFormat().resolvedOptions().timeZone);

    // Language
    components.push(navigator.language);

    // Platform
    components.push(navigator.platform);

    // Hardware concurrency
    components.push(String(navigator.hardwareConcurrency || 0));

    // Device memory (if available)
    components.push(String((navigator as any).deviceMemory || 0));

    // WebGL renderer
    try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        if (gl && gl instanceof WebGLRenderingContext) {
            const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
            if (debugInfo) {
                components.push(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL));
            }
        }
    } catch { /* skip */ }

    // Canvas fingerprint
    try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.textBaseline = 'top';
            ctx.font = '14px Arial';
            ctx.fillStyle = '#f60';
            ctx.fillRect(0, 0, 100, 30);
            ctx.fillStyle = '#069';
            ctx.fillText('HouseMobile', 2, 15);
            components.push(canvas.toDataURL().slice(-50));
        }
    } catch { /* skip */ }

    // Hash all components
    const raw = components.join('|');
    const encoder = new TextEncoder();
    const data = encoder.encode(raw);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export const antifraudService = {
    /**
     * Get device fingerprint (cached per session)
     */
    async getDeviceFingerprint(): Promise<string> {
        const cached = sessionStorage.getItem('_dfp');
        if (cached) return cached;

        const fp = await generateDeviceFingerprint();
        sessionStorage.setItem('_dfp', fp);
        return fp;
    },

    /**
     * Get user's IP address (via public API)
     */
    async getIPAddress(): Promise<string> {
        try {
            const cached = sessionStorage.getItem('_uip');
            if (cached) return cached;

            const res = await fetch('https://api.ipify.org?format=json');
            const data = await res.json();
            const ip = data.ip || '0.0.0.0';
            sessionStorage.setItem('_uip', ip);
            return ip;
        } catch {
            return '0.0.0.0';
        }
    },

    /**
     * Collect all fraud prevention data
     */
    async collectFraudData(): Promise<{
        deviceFingerprint: string;
        ipAddress: string;
        userAgent: string;
    }> {
        const [deviceFingerprint, ipAddress] = await Promise.all([
            this.getDeviceFingerprint(),
            this.getIPAddress()
        ]);

        return {
            deviceFingerprint,
            ipAddress,
            userAgent: navigator.userAgent
        };
    },

    /**
     * Check if device fingerprint is already used
     */
    async checkDuplicateDevice(fingerprint: string): Promise<boolean> {
        const { data } = await supabase
            .from('referrals')
            .select('id')
            .eq('device_fingerprint', fingerprint)
            .limit(1);

        return (data?.length || 0) > 0;
    },

    /**
     * Log fraud event (admin visibility only)
     */
    async logFraudEvent(
        eventType: string,
        details: Record<string, unknown>
    ): Promise<void> {
        try {
            const fraudData = await this.collectFraudData();

            await supabase.from('fraud_logs').insert({
                event_type: eventType,
                severity: 'medium',
                details,
                ip_address: fraudData.ipAddress,
                device_fingerprint: fraudData.deviceFingerprint
            });
        } catch (err) {
            console.error('Failed to log fraud event:', err);
        }
    }
};
