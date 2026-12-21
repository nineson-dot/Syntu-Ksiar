import { useEffect, useState } from 'react'

import { WishlistContext } from './WishlistContext.js'
import { useAuth } from '../hooks/useAuth.js'
import { wishlistService } from '../services/wishlistService.js'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function loadLegacyWishlist(storageKey) {
  if (!storageKey) return []

  try {
    const saved = localStorage.getItem(storageKey)
    if (!saved) return []
    const data = JSON.parse(saved)
    return Array.isArray(data) ? [...new Set(data.map(String))] : []
  } catch {
    return []
  }
}

function saveLegacyWishlist(storageKey, items) {
  if (!storageKey) return
  try {
    localStorage.setItem(storageKey, JSON.stringify(items))
  } catch {
    // Ignore storage quota errors
  }
}

function clearLegacyWishlist(storageKey) {
  if (!storageKey) return
  try {
    localStorage.removeItem(storageKey)
  } catch {
    // Ignore storage errors
  }
}

function WishlistState({ children, accountId, storageKey }) {
  const [wishlist, setWishlist] = useState(() =>
    loadLegacyWishlist(storageKey)
  )
  const [usingSupabase, setUsingSupabase] = useState(false)

  const wishlistReady = Boolean(accountId)

  // Hydrate wishlist from Supabase and migrate any legacy localStorage items once
  useEffect(() => {
    if (!accountId) return

    let active = true

    async function hydrateWishlist() {
      try {
        const rows = await wishlistService.getMyWishlist(accountId)
        if (!active) return

        const remoteIds = rows.map((row) => String(row.product_id))
        const legacyIds = loadLegacyWishlist(storageKey)
        const missingLegacyIds = legacyIds.filter(
          (id) => UUID_REGEX.test(id) && !remoteIds.includes(id)
        )

        if (missingLegacyIds.length > 0) {
          for (const legacyProductId of missingLegacyIds) {
            try {
              await wishlistService.addToWishlist(accountId, legacyProductId)
              remoteIds.unshift(legacyProductId)
            } catch {
              // Skip deleted or invalid legacy product IDs safely
            }
          }
        }

        if (!active) return

        const merged = [...new Set(remoteIds)]
        setWishlist(merged)
        setUsingSupabase(true)

        if (legacyIds.length > 0) {
          clearLegacyWishlist(storageKey)
        }
      } catch {
        // Keep legacy localStorage fallback intact if migration is not yet applied
        if (active) {
          setUsingSupabase(false)
        }
      }
    }

    hydrateWishlist()

    return () => {
      active = false
    }
  }, [accountId, storageKey])

  // Check whether product is already saved
  const isWishlisted = (productId) => {
    return wishlist.includes(String(productId))
  }

  // Add product
  const addToWishlist = async (productId) => {
    if (!wishlistReady || productId == null) return

    const id = String(productId)
    if (wishlist.includes(id)) return

    setWishlist((previous) =>
      previous.includes(id) ? previous : [id, ...previous]
    )

    if (!usingSupabase) {
      saveLegacyWishlist(storageKey, [id, ...wishlist])
      return
    }

    try {
      await wishlistService.addToWishlist(accountId, id)
    } catch {
      setWishlist((previous) => previous.filter((item) => item !== id))
    }
  }

  // Remove product
  const removeFromWishlist = async (productId) => {
    if (!wishlistReady || productId == null) return

    const id = String(productId)
    const previousSnapshot = wishlist

    setWishlist((previous) => previous.filter((item) => item !== id))

    if (!usingSupabase) {
      saveLegacyWishlist(
        storageKey,
        previousSnapshot.filter((item) => item !== id)
      )
      return
    }

    try {
      await wishlistService.removeFromWishlist(accountId, id)
    } catch {
      setWishlist(previousSnapshot)
    }
  }

  // Add or remove using the heart button
  const toggleWishlist = (productId) => {
    if (!wishlistReady || productId == null) return

    const id = String(productId)
    if (wishlist.includes(id)) {
      removeFromWishlist(id)
    } else {
      addToWishlist(id)
    }
  }

  // Clear entire wishlist
  const clearWishlist = async () => {
    if (!wishlistReady) return

    const previousSnapshot = wishlist
    setWishlist([])

    if (!usingSupabase) {
      saveLegacyWishlist(storageKey, [])
      return
    }

    try {
      await wishlistService.clearWishlist(accountId)
    } catch {
      setWishlist(previousSnapshot)
    }
  }

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        wishlistCount: wishlist.length,
        wishlistReady,
        isWishlisted,
        addToWishlist,
        removeFromWishlist,
        toggleWishlist,
        clearWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  )
}

function WishlistProvider({ children }) {
  const { user, session, profile } = useAuth()

  const accountId =
    user?.id ||
    session?.user?.id ||
    profile?.user_id ||
    profile?.id ||
    null

  const storageKey = accountId
    ? `syntu-ksiar-wishlist-${accountId}`
    : null

  return (
    <WishlistState
      key={accountId || 'no-account'}
      accountId={accountId}
      storageKey={storageKey}
    >
      {children}
    </WishlistState>
  )
}

export default WishlistProvider
