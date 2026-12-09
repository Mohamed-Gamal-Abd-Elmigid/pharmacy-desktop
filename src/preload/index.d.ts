import type { PharmacyApi } from './index'

declare global {
  interface Window {
    pharmacy: PharmacyApi
  }
}

export {}
