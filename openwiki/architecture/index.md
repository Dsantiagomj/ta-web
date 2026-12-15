# Files

- [Cache revalidation on publish](cache-revalidation.md) - How a save in the Payload panel expires only the cached pages whose visitor-facing content changed, through per-document cache tags, a none/own/shared change classification and reverse lookups of the pages that show a document, and how every expiry schedules one debounced purge of Railway's CDN HTML.
- [Environment configuration](configuration.md) - Every environment variable the app, the tests and the GitHub workflows read, who sets it, and how each resolver turns it into behavior, including the cases that refuse to start.
- [Request pipeline](request-pipeline.md) - How an HTTP request moves through the Next.js proxy, the frontend and Payload route groups, robots.txt and Payload custom endpoints, and where server errors are reported.
