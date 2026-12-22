import { Link } from 'react-router-dom'

import {
  Sprout,
  MapPin,
  Mail,
  Phone,
  Camera,
  Globe,
  MessageCircle,
  CreditCard,
} from 'lucide-react'

// =========================================
// QUICK NAVIGATION LINKS
// =========================================

const quickLinks = [
  {
    name: 'Shop',
    path: '/shop',
  },
  {
    name: 'About Us',
    path: '/about-us',
  },
  {
    name: 'Wishlist',
    path: '/wishlist',
  },
  {
    name: 'Shopping Cart',
    path: '/cart',
  },
  {
    name: 'My Orders',
    path: '/my-orders',
  },
]

// =========================================
// CUSTOMER SERVICE LINKS
// =========================================

const customerLinks = [
  {
    name: 'My Profile',
    path: '/profile',
  },
  {
    name: 'Delivery Addresses',
    path: '/addresses',
  },
  {
    name: 'Notifications',
    path: '/notifications',
  },
  {
    name: 'Account Settings',
    path: '/account/settings',
  },
]

// =========================================
// POLICY LINKS
// =========================================

const legalLinks = [
  {
    name: 'Terms of Service',
    path: '/terms-of-service',
  },
  {
    name: 'Privacy Policy',
    path: '/privacy-policy',
  },
  {
    name: 'Refund & Cancellation Policy',
    path: '/refund-policy',
  },
  {
    name: 'Shipping & Delivery Policy',
    path: '/shipping-policy',
  },
]

// =========================================
// VALIDATE EXTERNAL SOCIAL MEDIA LINKS
// =========================================

function getValidUrl(value) {
  if (!value) return null

  try {
    const url = new URL(value)

    if (
      url.protocol !== 'https:' &&
      url.protocol !== 'http:'
    ) {
      return null
    }

    return url.href
  } catch {
    return null
  }
}

// =========================================
// FOOTER COMPONENT
// =========================================

function Footer({
  businessName = 'Syntu Ksiar',
  email = '',
  phone = '',
  instagramUrl = '',
  facebookUrl = '',
  whatsappUrl = '',
}) {

  const currentYear = new Date().getFullYear()

  // =========================================
  // SOCIAL MEDIA LINKS
  // =========================================

  const socialLinks = [
    {
      name: 'Instagram',
      icon: Camera,
      url: getValidUrl(instagramUrl),
    },
    {
      name: 'Facebook',
      icon: Globe,
      url: getValidUrl(facebookUrl),
    },
    {
      name: 'WhatsApp',
      icon: MessageCircle,
      url: getValidUrl(whatsappUrl),
    },
  ].filter((item) => item.url)

  return (
    <footer className="bg-primary-green text-cream mt-12">

      {/* =========================================
          MAIN FOOTER SECTION
      ========================================= */}

      <div className="max-w-screen-2xl mx-auto px-6 py-12 lg:px-10">

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">

          {/* BUSINESS INFORMATION */}

          <div>

            <Link
              to="/shop"
              className="inline-flex items-center gap-3 mb-5"
            >

              <Sprout size={32} />

              <span className="text-2xl font-bold">

                {businessName}

              </span>

            </Link>

            <p className="text-sm text-cream/80 leading-relaxed max-w-sm">

              Bringing the beauty of plants and
              flowers to your doorstep across Meghalaya.

            </p>

            {/* SOCIAL MEDIA */}

            {socialLinks.length > 0 && (

              <div className="flex items-center gap-3 mt-6">

                {socialLinks.map((social) => {

                  const Icon = social.icon

                  return (

                    <a
                      key={social.name}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={social.name}
                      className="w-10 h-10 rounded-full border border-cream/30 flex items-center justify-center hover:bg-cream hover:text-primary-green transition"
                    >

                      <Icon size={19} />

                    </a>

                  )
                })}

              </div>

            )}

          </div>

          {/* QUICK LINKS */}

          <div>

            <h3 className="text-lg font-semibold mb-5">

              Quick Links

            </h3>

            <ul className="space-y-3">

              {quickLinks.map((link) => (

                <li key={link.path}>

                  <Link
                    to={link.path}
                    className="text-sm text-cream/80 hover:text-white hover:underline transition"
                  >

                    {link.name}

                  </Link>

                </li>

              ))}

            </ul>

          </div>

          {/* CUSTOMER SERVICE */}

          <div>

            <h3 className="text-lg font-semibold mb-5">

              Customer Service

            </h3>

            <ul className="space-y-3">

              {customerLinks.map((link) => (

                <li key={link.path}>

                  <Link
                    to={link.path}
                    className="text-sm text-cream/80 hover:text-white hover:underline transition"
                  >

                    {link.name}

                  </Link>

                </li>

              ))}

            </ul>

          </div>

          {/* CONTACT AND PAYMENT INFORMATION */}

          <div>

            <h3 className="text-lg font-semibold mb-5">

              Contact Us

            </h3>

            <div className="space-y-4">

              {/* BUSINESS LOCATION */}

              <div className="flex items-start gap-3">

                <MapPin
                  size={19}
                  className="shrink-0 mt-0.5"
                />

                <div>

                  <p className="text-sm text-cream/80">

                    Meghalaya, India

                  </p>

                  <p className="text-xs text-cream/60 mt-1">

                    Delivery within Meghalaya

                  </p>

                </div>

              </div>

              {/* BUSINESS EMAIL */}

              {email && (

                <a
                  href={`mailto:${email}`}
                  className="flex items-center gap-3 text-sm text-cream/80 hover:text-white break-all transition"
                >

                  <Mail
                    size={19}
                    className="shrink-0"
                  />

                  {email}

                </a>

              )}

              {/* BUSINESS PHONE */}

              {phone && (

                <a
                  href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                  className="flex items-center gap-3 text-sm text-cream/80 hover:text-white transition"
                >

                  <Phone
                    size={19}
                    className="shrink-0"
                  />

                  {phone}

                </a>

              )}

            </div>

            {/* PAYMENT METHOD */}

            <div className="border-t border-cream/20 mt-6 pt-5">

              <h4 className="text-sm font-semibold mb-3">

                Payment Method

              </h4>

              <div className="inline-flex items-center gap-2 bg-cream text-primary-green rounded-lg px-4 py-2">

                <CreditCard size={20} />

                <span className="font-bold">

                  UPI

                </span>

              </div>

            </div>

          </div>

        </div>

      </div>

      {/* =========================================
          LEGAL AND POLICY LINKS
      ========================================= */}

      <div className="border-t border-cream/20">

        <div className="max-w-screen-2xl mx-auto px-6 py-6 lg:px-10">

          <nav
            aria-label="Store policies"
            className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4"
          >

            {legalLinks.map((link) => (

              <Link
                key={link.path}
                to={link.path}
                className="text-sm text-cream/80 hover:text-white hover:underline transition text-center"
              >

                {link.name}

              </Link>

            ))}

          </nav>

        </div>

      </div>

      {/* =========================================
          COPYRIGHT SECTION
      ========================================= */}

      <div className="border-t border-cream/10">

        <div className="max-w-screen-2xl mx-auto px-6 py-4 lg:px-10">

          <p className="text-xs sm:text-sm text-cream/70 text-center">

            © {currentYear} {businessName}.
            All rights reserved.

          </p>

        </div>

      </div>

    </footer>
  )
}

export default Footer