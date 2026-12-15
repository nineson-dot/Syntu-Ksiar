import { useEffect, useState } from 'react'

import { CartContext } from './CartContext.js'
import { useAuth } from '../hooks/useAuth.js'

function loadCart(storageKey) {
  if (!storageKey) return []

  try {
    const saved = localStorage.getItem(storageKey)

    if (!saved) return []

    const data = JSON.parse(saved)

    if (!Array.isArray(data)) return []

    const items = new Map()

    data.forEach((item) => {
      const quantity = Number(item?.quantity)

      if (
        item?.productId != null &&
        Number.isSafeInteger(quantity) &&
        quantity > 0
      ) {
        items.set(String(item.productId), {
          productId: String(item.productId),
          quantity,
        })
      }
    })

    return [...items.values()]
  } catch {
    return []
  }
}

function CartState({ children, storageKey }) {
  const [cart, setCart] = useState(
    () => loadCart(storageKey)
  )

  const cartReady = Boolean(storageKey)

  // Save cart in browser storage
  useEffect(() => {
    if (!storageKey) return

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(cart)
      )
    } catch {
      // Keep cart in memory if storage is unavailable.
    }
  }, [cart, storageKey])

  // Total quantity of products
  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  )

  // Check product quantity already in cart
  const getCartQuantity = (productId) => {
    return (
      cart.find(
        (item) => item.productId === String(productId)
      )?.quantity || 0
    )
  }

  // Add product to cart
  const addToCart = (product, quantity = 1) => {
    if (
      !cartReady ||
      product?.id == null ||
      product.is_active !== true
    ) {
      return
    }

    const productId = String(product.id)
    const stock = Math.floor(
      Number(product.stock_quantity) || 0
    )

    const requestedQuantity = Math.floor(
      Number(quantity) || 0
    )

    if (stock <= 0 || requestedQuantity <= 0) {
      return
    }

    setCart((previous) => {
      const existingItem = previous.find(
        (item) => item.productId === productId
      )

      if (existingItem) {
        if (existingItem.quantity >= stock) {
          return previous
        }

        return previous.map((item) =>
          item.productId === productId
            ? {
                ...item,
                quantity: Math.min(
                  item.quantity + requestedQuantity,
                  stock
                ),
              }
            : item
        )
      }

      return [
        ...previous,
        {
          productId,
          quantity: Math.min(requestedQuantity, stock),
        },
      ]
    })
  }

  // Update quantity
  const updateQuantity = (
    productId,
    quantity,
    availableStock
  ) => {
    if (!cartReady) return

    const stock = Math.floor(
      Number(availableStock) || 0
    )

    if (stock < 1) return

    const newQuantity = Math.max(
      1,
      Math.min(
        Math.floor(Number(quantity) || 1),
        stock
      )
    )

    setCart((previous) =>
      previous.map((item) =>
        item.productId === String(productId)
          ? {
              ...item,
              quantity: newQuantity,
            }
          : item
      )
    )
  }

  // Remove product
  const removeFromCart = (productId) => {
    if (!cartReady) return

    setCart((previous) =>
      previous.filter(
        (item) => item.productId !== String(productId)
      )
    )
  }

  // Clear all cart products
  const clearCart = () => {
    if (!cartReady) return

    setCart([])
  }

  return (
    <CartContext.Provider
      value={{
        cart,
        cartCount,
        cartReady,
        getCartQuantity,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

function CartProvider({ children }) {
  const { user, session, profile } = useAuth()

  const accountId =
    user?.id ||
    session?.user?.id ||
    profile?.user_id ||
    profile?.id

  const storageKey = accountId
    ? `syntu-ksiar-cart-${accountId}`
    : null

  return (
    <CartState
      key={storageKey || 'no-account'}
      storageKey={storageKey}
    >
      {children}
    </CartState>
  )
}

export default CartProvider