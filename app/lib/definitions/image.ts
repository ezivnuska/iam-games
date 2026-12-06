// app/lib/definitions/image.ts

// Wire-format types live in @iam/shared-types — re-export so existing imports work.
export { type ImageVariant, type Image } from '@iam/shared-types'

// DB-level document lives in the local model — re-export for server-side callers.
export type { ImageDocument } from '@/app/lib/models/image'
