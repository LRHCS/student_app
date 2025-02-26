import { createEventHandler } from '@cloudflare/next-on-pages'

const handler = createEventHandler({
  // Optional: Specify caching options
  cache: {
    htmlCache: {
      // Cache HTML responses for 1 hour
      maxAge: 60 * 60,
      // Serve stale content while revalidating
      staleWhileRevalidate: 60
    }
  }
})

export default handler 