import { useEffect, useState } from 'react'

import { WishlistContext } from './WishlistContext.js'
import { useAuth } from '../hooks/useAuth.js'

function loadWishlist(storageKey) {
  if (!storageKey) return []

  try {
    const saved = localStorage.getItem(storageKey)

    if (!saved) return []

    const data = JSON.parse(saved)

    return Array.isArray(data)
      ? [...new Set(data.map(String))]
      : []
  } catch {
    return []
  }
}

function WishlistState({ children, storageKey }) {
  const [wishlist, setWishlist] = useState(
    () => loadWishlist(storageKey)
  )

  const wishlistReady = Boolean(storageKey)

  // Save wishlist whenever it changes
  useEffect(() => {
    if (!storageKey) return

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(wishlist)
      )
    } catch {
      // Wishlist remains available in memory
      // if browser storage is unavailable.
    }
  }, [wishlist, storageKey])

  // Check whether product is already saved
  const isWishlisted = (productId) => {
    return wishlist.includes(String(productId))
  }

  // Add product
  const addToWishlist = (productId) => {
    if (!wishlistReady || productId == null) return

    const id = String(productId)

    setWishlist((previous) =>
      previous.includes(id)
        ? previous
        : [...previous, id]
    )
  }

  // Remove product
  const removeFromWishlist = (productId) => {
    if (!wishlistReady) return

    const id = String(productId)

    setWishlist((previous) =>
      previous.filter((item) => item !== id)
    )
  }

  // Add or remove using the heart button
  const toggleWishlist = (productId) => {
    if (!wishlistReady || productId == null) return

    const id = String(productId)

    setWishlist((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    )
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
    profile?.id

  const storageKey = accountId
    ? `syntu-ksiar-wishlist-${accountId}`
    : null

  return (
    <WishlistState
      key={storageKey || 'no-account'}
      storageKey={storageKey}
    >
      {children}
    </WishlistState>
  )
}

export default WishlistProvider