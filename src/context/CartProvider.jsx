import { useCallback, useEffect, useState } from 'react'

import { CartContext } from './CartContext.js'
import { useAuth } from '../hooks/useAuth.js'
import { cartService, summarizeCart } from '../services/cartService.js'

const emptySummary = summarizeCart([])

function CartProvider({ children }) {
  const { user, isAuthenticated, isCustomer } = useAuth()

  const userId = isAuthenticated && isCustomer ? user?.id : null
  const cartReady = Boolean(userId)

  const [summary, setSummary] = useState(emptySummary)
  const [cartLoading, setCartLoading] = useState(false)
  const [cartError, setCartError] = useState('')
  const [busyItems, setBusyItems] = useState({})
  const [clearingCart, setClearingCart] = useState(false)

  const setItemBusy = useCallback((productId, isBusy) => {
    const key = String(productId)
    setBusyItems((prev) => {
      if (isBusy) {
        return { ...prev, [key]: true }
      }
      const next = { ...prev }
      delete next[key]
      return next
    })
  }, [])

  const refreshCart = useCallback(async () => {
    if (!userId) {
      setSummary(emptySummary)
      setCartError('')
      setCartLoading(false)
      return emptySummary
    }

    setCartLoading(true)
    setCartError('')
    try {
      const data = await cartService.getCart(userId)
      setSummary(data)
      return data
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load your cart.'
      setCartError(message)
      return null
    } finally {
      setCartLoading(false)
    }
  }, [userId])

  useEffect(() => {
    let active = true

    async function loadInitialCart() {
      if (!userId) {
        if (active) {
          setSummary(emptySummary)
          setCartError('')
          setCartLoading(false)
        }
        return
      }

      setCartLoading(true)
      setCartError('')
      try {
        const data = await cartService.getCart(userId)
        if (active) {
          setSummary(data)
        }
      } catch (err) {
        if (active) {
          setCartError(
            err instanceof Error ? err.message : 'Unable to load your cart.'
          )
        }
      } finally {
        if (active) {
          setCartLoading(false)
        }
      }
    }

    loadInitialCart()

    return () => {
      active = false
    }
  }, [userId])

  const getCartQuantity = useCallback(
    (productId) => {
      return (
        summary.items.find((item) => item.productId === String(productId))
          ?.quantity || 0
      )
    },
    [summary.items]
  )

  const isItemBusy = useCallback(
    (productId) => Boolean(busyItems[String(productId)]),
    [busyItems]
  )

  const addToCart = useCallback(
    async (productOrId, quantity = 1) => {
      if (!userId) {
        throw new Error('Please sign in to add items to your cart.')
      }

      const productId =
        typeof productOrId === 'object' ? productOrId?.id : productOrId
      if (!productId) {
        throw new Error('Invalid product selected.')
      }

      setItemBusy(productId, true)
      setCartError('')
      try {
        const updated = await cartService.addItem(userId, productId, quantity)
        setSummary(updated)
        return updated
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to add item to cart.'
        setCartError(message)
        throw new Error(message, { cause: err })
      } finally {
        setItemBusy(productId, false)
      }
    },
    [userId, setItemBusy]
  )

  const updateQuantity = useCallback(
    async (productId, quantity) => {
      if (!userId) {
        throw new Error('Please sign in to update your cart.')
      }

      setItemBusy(productId, true)
      setCartError('')
      try {
        const updated = await cartService.updateItemQuantity(
          userId,
          productId,
          quantity
        )
        setSummary(updated)
        return updated
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to update quantity.'
        setCartError(message)
        throw new Error(message, { cause: err })
      } finally {
        setItemBusy(productId, false)
      }
    },
    [userId, setItemBusy]
  )

  const removeFromCart = useCallback(
    async (productId) => {
      if (!userId) {
        throw new Error('Please sign in to modify your cart.')
      }

      setItemBusy(productId, true)
      setCartError('')
      try {
        const updated = await cartService.removeItem(userId, productId)
        setSummary(updated)
        return updated
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to remove item.'
        setCartError(message)
        throw new Error(message, { cause: err })
      } finally {
        setItemBusy(productId, false)
      }
    },
    [userId, setItemBusy]
  )

  const clearCart = useCallback(async () => {
    if (!userId) {
      throw new Error('Please sign in to clear your cart.')
    }

    setClearingCart(true)
    setCartError('')
    try {
      const updated = await cartService.clearCart(userId)
      setSummary(updated)
      return updated
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to clear your cart.'
      setCartError(message)
      throw new Error(message, { cause: err })
    } finally {
      setClearingCart(false)
    }
  }, [userId])

  return (
    <CartContext.Provider
      value={{
        cart: summary.items,
        cartCount: summary.cartCount,
        validItems: summary.validItems,
        originalTotal: summary.originalTotal,
        subtotal: summary.subtotal,
        totalSavings: summary.totalSavings,
        hasUnavailableItems: summary.hasUnavailableItems,
        cartReady,
        cartLoading,
        cartError,
        clearingCart,
        isItemBusy,
        getCartQuantity,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export default CartProvider
