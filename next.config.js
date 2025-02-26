/** @type {import('next').NextConfig} */
const nextConfig = {
    output: 'standalone',
    images: {
        unoptimized: true, // Required for Cloudflare Workers
        domains: [
            // Add your image domains here
            'your-supabase-storage-url.supabase.co'
        ],
    },
    // Enable edge runtime
    experimental: {
        runtime: 'edge',
    }
}

module.exports = nextConfig 