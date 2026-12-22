import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  Link,
  NavLink,
} from 'react-router-dom'

import {
  Sprout,
  Heart,
  ShoppingCart,
  UserRound,
  ChevronDown,
  MapPin,
  ShoppingBag,
  Bell,
  Settings,
  LogOut,
  LogIn,
  Menu,
  X,
  Home,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'

import { categoryService } from '../../services/categoryService.js'

// =========================================
// ACCOUNT MENU ITEMS
// =========================================

const accountItems = [
  {
    name: 'My Profile',
    icon: UserRound,
    path: '/profile',
  },
  {
    name: 'My Orders',
    icon: ShoppingBag,
    path: '/my-orders',
  },
  {
    name: 'My Addresses',
    icon: MapPin,
    path: '/addresses',
  },
  {
    name: 'Notifications',
    icon: Bell,
    path: '/notifications',
  },
  {
    name: 'Account Settings',
    icon: Settings,
    path: '/account/settings',
  },
]

// =========================================
// SHARED STYLES
// =========================================

const iconButton =
  'relative flex h-11 w-11 items-center justify-center rounded-lg hover:bg-light-green transition disabled:cursor-not-allowed disabled:opacity-40'

const accountLink =
  'flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm text-primary-green hover:bg-light-green disabled:opacity-40 disabled:cursor-not-allowed'

const navigationLink = ({ isActive }) =>
  `font-medium transition hover:text-secondary-green ${
    isActive
      ? 'border-b-2 border-primary-green pb-1'
      : ''
  }`

// =========================================
// MAIN NAVBAR
// =========================================

function Navbar({
  categories,
  cartCount = 0,
  businessName = 'Syntu Ksiar',
  enabledPages = [],
  onSignOut,
}) {

  const { isAuthenticated, profile } = useAuth()

  const navbarRef = useRef(null)

  const [activeMenu, setActiveMenu] = useState(null)

  const [mobileMenu, setMobileMenu] = useState(false)

  const [loadedCategories, setLoadedCategories] =
    useState([])

  const [categoryStatus, setCategoryStatus] =
    useState('loading')

  // =========================================
  // LOAD CATEGORIES FROM DATABASE
  // =========================================

  useEffect(() => {

    if (Array.isArray(categories)) return

    let active = true

    async function loadCategories() {

      try {

        setCategoryStatus('loading')

        const data =
          await categoryService.listCategories()

        if (!active) return

        setLoadedCategories(
          Array.isArray(data) ? data : []
        )

        setCategoryStatus('success')

      } catch {

        if (!active) return

        setLoadedCategories([])
        setCategoryStatus('error')

      }

    }

    loadCategories()

    return () => {
      active = false
    }

  }, [categories, isAuthenticated])

  // =========================================
  // ACTIVE CATEGORIES
  // =========================================

  const activeCategories = (
    Array.isArray(categories)
      ? categories
      : loadedCategories
  ).filter(
    (category) => category.is_active === true
  )

  // =========================================
  // CLOSE MENUS WHEN CLICKING OUTSIDE
  // =========================================

  useEffect(() => {

    function handleOutsideClick(event) {

      if (
        navbarRef.current &&
        !navbarRef.current.contains(event.target)
      ) {

        setActiveMenu(null)
        setMobileMenu(false)

      }

    }

    function handleKeyDown(event) {

      if (event.key === 'Escape') {

        setActiveMenu(null)
        setMobileMenu(false)

      }

    }

    document.addEventListener(
      'pointerdown',
      handleOutsideClick
    )

    document.addEventListener(
      'keydown',
      handleKeyDown
    )

    return () => {

      document.removeEventListener(
        'pointerdown',
        handleOutsideClick
      )

      document.removeEventListener(
        'keydown',
        handleKeyDown
      )

    }

  }, [])

  // =========================================
  // TOGGLE DROPDOWN
  // =========================================

  function toggleMenu(menu) {

    setActiveMenu((previous) =>
      previous === menu ? null : menu
    )

    setMobileMenu(false)

  }

  // =========================================
  // CLOSE NAVIGATION MENUS
  // =========================================

  function closeMenus() {

    setActiveMenu(null)
    setMobileMenu(false)

  }

  // =========================================
  // CATEGORY LINKS
  // =========================================

  function renderCategoryLinks() {

    return (
      <>

        <Link
          to="/shop"
          onClick={closeMenus}
          className={accountLink}
        >

          All Products

        </Link>

        {activeCategories.map((category) => (

          <Link
            key={category.id}
            to={`/shop?category=${encodeURIComponent(category.id)}`}
            onClick={closeMenus}
            className={accountLink}
          >

            {category.name}

          </Link>

        ))}

        {activeCategories.length === 0 && (

          <p className="px-4 py-3 text-sm text-secondary-green">

            {!Array.isArray(categories) &&
            categoryStatus === 'loading'
              ? 'Loading categories...'
              : !Array.isArray(categories) &&
                categoryStatus === 'error'
              ? 'Unable to load categories.'
              : 'No categories available.'}

          </p>

        )}

      </>
    )

  }

  return (

    <header
      ref={navbarRef}
      className="sticky top-0 z-40 border-b border-light-green bg-cream text-primary-green"
    >

      {/* =========================================
          MAIN NAVIGATION
      ========================================= */}

      <div className="mx-auto flex max-w-screen-2xl items-center justify-between gap-2 sm:gap-4 px-4 py-4 lg:px-8 lg:grid lg:grid-cols-[1fr_auto_1fr]">

        {/* WEBSITE LOGO */}

        <Link
          to="/"
          onClick={closeMenus}
          className="flex min-w-0 items-center gap-2 lg:justify-self-start"
        >

          <Sprout
            size={30}
            className="shrink-0"
          />

          <span className="truncate text-lg font-bold sm:text-2xl">

            {businessName}

          </span>

        </Link>

        {/* =========================================
            DESKTOP NAVIGATION
        ========================================= */}

        <nav
          aria-label="Main navigation"
          className="hidden items-center justify-center gap-8 lg:flex"
        >

          {/* HOME */}

          <NavLink
            to="/"
            end
            onClick={closeMenus}
            className={navigationLink}
          >

            Home

          </NavLink>

          {/* SHOP */}

          <NavLink
            to="/shop"
            onClick={closeMenus}
            className={navigationLink}
          >

            Shop

          </NavLink>

          {/* CATEGORIES DROPDOWN */}

          <div className="relative">

            <button
              type="button"
              aria-expanded={
                activeMenu === 'categories'
              }
              onClick={() =>
                toggleMenu('categories')
              }
              className="flex items-center gap-2 font-medium hover:text-secondary-green cursor-pointer"
            >

              Categories

              <ChevronDown
                size={17}
                className={`transition-transform ${
                  activeMenu === 'categories'
                    ? 'rotate-180'
                    : ''
                }`}
              />

            </button>

            {activeMenu === 'categories' && (

              <div className="absolute left-0 top-full mt-4 min-w-56 max-h-96 overflow-y-auto rounded-xl border border-light-green bg-cream p-2 shadow-lg">

                {renderCategoryLinks()}

              </div>

            )}

          </div>

        </nav>

        {/* =========================================
            NAVIGATION ICONS
        ========================================= */}

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-2 lg:justify-self-end">

          {/* WISHLIST */}

          {enabledPages.includes('/wishlist') && (

            <Link
              to="/wishlist"
              onClick={closeMenus}
              title="My Wishlist"
              aria-label="My Wishlist"
              className={iconButton}
            >

              <Heart size={23} />

            </Link>

          )}

          {/* SHOPPING CART */}

          {enabledPages.includes('/cart') && (

            <Link
              to="/cart"
              onClick={closeMenus}
              title="Shopping Cart"
              aria-label={`Shopping cart, ${
                isAuthenticated ? cartCount : 0
              } items`}
              className={iconButton}
            >

              <ShoppingCart size={23} />

              {isAuthenticated && cartCount > 0 && (

                <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-green px-1 text-xs text-white">

                  {cartCount}

                </span>

              )}

            </Link>

          )}

          {/* =========================================
              ACCOUNT DROPDOWN
          ========================================= */}

          <div className="relative">

            <button
              type="button"
              title="My Account"
              aria-label="My Account"
              aria-expanded={
                activeMenu === 'account'
              }
              onClick={() =>
                toggleMenu('account')
              }
              className={iconButton}
            >

              <UserRound size={24} />

            </button>

            {activeMenu === 'account' && (

              <div className="absolute right-0 top-full mt-3 w-64 rounded-xl border border-light-green bg-cream p-2 shadow-xl">

                {isAuthenticated ? (

                  <>

                    {/* LOGGED-IN CUSTOMER */}

                    <div className="flex items-center gap-3 border-b border-light-green p-4">

                      <div className="rounded-full bg-light-green p-3 shrink-0">

                        <UserRound size={23} />

                      </div>

                      <div className="min-w-0">

                        <h3 className="font-semibold truncate">

                          {profile?.full_name || 'My Account'}

                        </h3>

                        <p className="text-xs text-secondary-green">

                          Manage your account

                        </p>

                      </div>

                    </div>

                    {/* ACCOUNT MENU LINKS */}

                    <div className="space-y-1 py-2">

                      {accountItems.map(
                        ({ name, icon: Icon, path }) => {

                          const enabled =
                            path === '/profile' ||
                            enabledPages.includes(path)

                          return enabled ? (

                            <Link
                              key={path}
                              to={path}
                              onClick={closeMenus}
                              className={accountLink}
                            >

                              <Icon size={18} />

                              {name}

                            </Link>

                          ) : (

                            <button
                              key={path}
                              type="button"
                              disabled
                              className={accountLink}
                            >

                              <Icon size={18} />

                              {name}

                            </button>

                          )

                        }
                      )}

                    </div>

                    {/* SIGN OUT */}

                    <div className="border-t border-light-green pt-2">

                      <button
                        type="button"
                        disabled={!onSignOut}
                        onClick={() => {

                          closeMenus()

                          onSignOut?.()

                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm text-red-700 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                      >

                        <LogOut size={18} />

                        Sign Out

                      </button>

                    </div>

                  </>

                ) : (

                  <>

                    {/* GUEST VISITOR */}

                    <div className="flex items-center gap-3 border-b border-light-green p-4">

                      <div className="rounded-full bg-light-green p-3">

                        <UserRound size={23} />

                      </div>

                      <div>

                        <h3 className="font-semibold">

                          Welcome

                        </h3>

                        <p className="text-xs text-secondary-green">

                          Sign in to your account

                        </p>

                      </div>

                    </div>

                    {/* GUEST AUTHENTICATION BUTTONS */}

                    <div className="space-y-3 p-3">

                      <Link
                        to="/login"
                        onClick={closeMenus}
                        className="flex items-center justify-center gap-2 bg-primary-green text-cream py-3 rounded-lg font-semibold hover:bg-secondary-green transition"
                      >

                        <LogIn size={18} />

                        Sign In

                      </Link>

                      <Link
                        to="/register"
                        onClick={closeMenus}
                        className="flex items-center justify-center border border-primary-green text-primary-green py-3 rounded-lg font-semibold hover:bg-light-green transition"
                      >

                        Create Account

                      </Link>

                    </div>

                  </>

                )}

              </div>

            )}

          </div>

          {/* =========================================
              MOBILE NAVIGATION BUTTON
          ========================================= */}

          <button
            type="button"
            aria-label="Toggle mobile navigation"
            aria-expanded={mobileMenu}
            onClick={() => {

              setMobileMenu(
                (previous) => !previous
              )

              setActiveMenu(null)

            }}
            className={`${iconButton} lg:hidden`}
          >

            {mobileMenu
              ? <X size={24} />
              : <Menu size={24} />}

          </button>

        </div>

      </div>

      {/* =========================================
          MOBILE NAVIGATION MENU
      ========================================= */}

      {mobileMenu && (

        <nav
          aria-label="Mobile navigation"
          className="max-h-[60vh] overflow-y-auto border-t border-light-green px-4 py-4 lg:hidden"
        >

          {/* HOME */}

          <Link
            to="/"
            onClick={closeMenus}
            className={accountLink}
          >

            <Home size={19} />

            Home

          </Link>

          {/* SHOP */}

          <Link
            to="/shop"
            onClick={closeMenus}
            className={accountLink}
          >

            <ShoppingBag size={19} />

            Shop

          </Link>

          {/* CATEGORIES */}

          <h3 className="px-4 pb-2 pt-4 text-sm font-bold">

            Categories

          </h3>

          {renderCategoryLinks()}

        </nav>

      )}

      {/* =========================================
          DELIVERY COVERAGE
      ========================================= */}

      <div className="flex items-center justify-center gap-2 bg-light-green px-4 py-2 text-xs font-medium sm:text-sm">

        <MapPin size={15} />

        Delivering within Meghalaya

      </div>

    </header>

  )

}

export default Navbar