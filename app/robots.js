export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: '/api/',
    },
    sitemap: 'https://learnindoo.com/sitemap.xml',
    host: 'https://learnindoo.com',
  }
} 