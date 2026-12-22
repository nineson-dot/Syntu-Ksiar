import { Link } from 'react-router-dom'

import {
  Sprout,
  Leaf,
  Heart,
  Truck,
  MapPin,
  ShoppingBag,
  Target,
  Eye,
  ArrowRight,
} from 'lucide-react'

// =========================================
// OUR SERVICES
// =========================================

const features = [
  {
    icon: Sprout,
    title: 'Plants & Flowers',
    description:
      'Explore a selection of plants and flowers to brighten your home, garden and special occasions.',
  },
  {
    icon: Leaf,
    title: 'Care & Quality',
    description:
      'We aim to provide healthy plants and quality flowers with careful preparation and handling.',
  },
  {
    icon: Truck,
    title: 'Local Delivery',
    description:
      'Convenient delivery across supported locations within Meghalaya.',
  },
  {
    icon: Heart,
    title: 'Customer Care',
    description:
      'We aim to make your shopping experience simple, convenient and enjoyable.',
  },
]

// =========================================
// ABOUT US PAGE
// =========================================

function AboutUs() {

  return (

    <div className="max-w-6xl mx-auto py-6 sm:py-10 space-y-12">

      {/* BUSINESS INTRODUCTION */}

      <section className="bg-cream rounded-2xl border border-light-green px-6 py-12 sm:px-12 text-center">

        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-light-green mb-5">

          <Sprout size={42} />

        </div>

        <h1 className="text-3xl sm:text-4xl font-bold text-primary-green mb-4">

          About Syntu Ksiar

        </h1>

        <p className="text-lg text-secondary-green mb-5">

          Bringing nature closer to you.

        </p>

        <p className="max-w-3xl mx-auto text-primary-green/80 leading-relaxed">

          Syntu Ksiar is an online plant and flower store
          dedicated to bringing the beauty of nature into
          homes and gardens across Meghalaya.

          We believe that plants and flowers can brighten
          everyday life, create welcoming spaces and make
          special moments more meaningful.

        </p>

      </section>

      {/* OUR MISSION AND VISION */}

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* MISSION */}

        <div className="bg-cream border border-light-green rounded-2xl p-7">

          <div className="w-12 h-12 rounded-xl bg-light-green flex items-center justify-center mb-4">

            <Target size={25} />

          </div>

          <h2 className="text-2xl font-bold mb-3">

            Our Mission

          </h2>

          <p className="text-primary-green/80 leading-relaxed">

            To make plants and flowers accessible to
            customers through a convenient online shopping
            experience, careful product handling and
            local delivery services.

          </p>

        </div>

        {/* VISION */}

        <div className="bg-cream border border-light-green rounded-2xl p-7">

          <div className="w-12 h-12 rounded-xl bg-light-green flex items-center justify-center mb-4">

            <Eye size={25} />

          </div>

          <h2 className="text-2xl font-bold mb-3">

            Our Vision

          </h2>

          <p className="text-primary-green/80 leading-relaxed">

            To become a trusted destination for plants
            and flowers in Meghalaya while encouraging
            people to create greener and more beautiful
            living spaces.

          </p>

        </div>

      </section>

      {/* WHY SHOP WITH US */}

      <section>

        <h2 className="text-2xl sm:text-3xl font-bold text-center mb-8">

          Why Shop With Us?

        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

          {features.map((feature) => {

            const Icon = feature.icon

            return (

              <div
                key={feature.title}
                className="bg-cream border border-light-green rounded-xl p-6 text-center"
              >

                <div className="w-14 h-14 rounded-full bg-light-green flex items-center justify-center mx-auto mb-4">

                  <Icon size={27} />

                </div>

                <h3 className="text-lg font-semibold mb-3">

                  {feature.title}

                </h3>

                <p className="text-sm text-primary-green/75 leading-relaxed">

                  {feature.description}

                </p>

              </div>

            )

          })}

        </div>

      </section>

      {/* DELIVERY COVERAGE */}

      <section className="bg-light-green rounded-2xl p-8 sm:p-10">

        <div className="flex flex-col sm:flex-row items-center gap-6">

          <div className="w-16 h-16 shrink-0 rounded-full bg-cream flex items-center justify-center">

            <MapPin size={32} />

          </div>

          <div className="text-center sm:text-left">

            <h2 className="text-2xl font-bold mb-3">

              Delivering Within Meghalaya

            </h2>

            <p className="text-primary-green/80 leading-relaxed">

              Our delivery services are available in
              supported areas across Meghalaya. Delivery
              availability depends on your location and
              registered PIN code.

            </p>

            <Link
              to="/shipping-policy"
              className="inline-flex items-center gap-2 mt-4 text-sm font-semibold hover:underline"
            >

              View Shipping & Delivery Policy

              <ArrowRight size={16} />

            </Link>

          </div>

        </div>

      </section>

      {/* SHOP NOW */}

      <section className="bg-primary-green text-cream rounded-2xl px-6 py-10 text-center">

        <h2 className="text-2xl sm:text-3xl font-bold mb-3">

          Bring a Little Nature Home

        </h2>

        <p className="text-cream/80 mb-6">

          Explore our collection of plants and flowers.

        </p>

        <Link
          to="/shop"
          className="inline-flex items-center gap-3 bg-cream text-primary-green px-7 py-3 rounded-lg font-semibold hover:bg-light-green transition"
        >

          <ShoppingBag size={20} />

          Shop Now

          <ArrowRight size={18} />

        </Link>

      </section>

    </div>

  )

}

export default AboutUs