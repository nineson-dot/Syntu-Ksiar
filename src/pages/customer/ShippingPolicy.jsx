import { Link } from 'react-router-dom'
import PolicyPage from '../../components/customer/PolicyPage.jsx'

const sections = [
  {
    title: '1. Delivery Coverage',
    content: [
      'Syntu Ksiar currently provides delivery services within supported areas of Meghalaya.',
      'Delivery availability depends on the district, locality and PIN code registered in our delivery system.',
      'Orders can only be placed for locations that are currently supported by our delivery service.',
    ],
  },

  {
    title: '2. Delivery Charges',
    content: [
      'Delivery charges are determined according to the applicable delivery area and store delivery settings.',
      'The applicable delivery fee will be displayed during checkout before the customer confirms the order.',
      'Free delivery or discounted delivery may be available under selected offers, where applicable.',
    ],
  },

  {
    title: '3. Order Processing',
    content: [
      'Orders are processed after confirmation, subject to product availability and applicable payment verification.',
      'Our team prepares and packs plants, flowers and other products before assigning them for delivery.',
      'Processing times may vary depending on product availability and operational conditions.',
    ],
  },

  {
    title: '4. Estimated Delivery Time',
    content: [
      'Estimated delivery times may vary depending on the customer’s location, order volume, product availability and transportation conditions.',
      'Customers will be informed of applicable delivery estimates where available.',
      'Weather conditions, road restrictions and other unforeseen circumstances may affect delivery schedules.',
    ],
  },

  {
    title: '5. Order Tracking',
    content: [
      'Customers can view their order progress through the My Orders section of their account.',
      'Depending on the progress of an order, the following statuses may be displayed:',
    ],
    items: [
      'Pending',
      'Confirmed',
      'Processing',
      'Ready for Dispatch',
      'Out for Delivery',
      'Delivered',
      'Cancelled',
    ],
  },

  {
    title: '6. Delivery Address Requirements',
    content: [
      'Customers must provide accurate delivery information when placing an order.',
      'The delivery address should include the following details:',
    ],
    items: [
      'Customer name',
      'Contact number',
      'House or street address',
      'Town or village',
      'District',
      'PIN code',
      'Nearby landmark, where applicable',
    ],
    additional:
      'Incorrect or incomplete address information may result in delivery delays or unsuccessful delivery attempts.',
  },

  {
    title: '7. Delivery Personnel',
    content: [
      'Orders are delivered by authorized delivery personnel assigned by Syntu Ksiar.',
      'Delivery personnel may contact customers using the phone number provided with the order to obtain directions or coordinate delivery.',
      'Customers should ensure that their contact number is reachable during the delivery process.',
    ],
  },

  {
    title: '8. Packaging and Product Handling',
    content: [
      'Plants and flowers require careful handling during transportation.',
      'We aim to use appropriate packaging to protect products during preparation, transportation and delivery.',
      'Minor natural variations in plants and flowers may occur without affecting their advertised quality requirements.',
    ],
  },

  {
    title: '9. Unsuccessful Delivery Attempts',
    content: [
      'A delivery attempt may be unsuccessful under certain circumstances, including:',
    ],
    items: [
      'The customer is unavailable',
      'The provided contact number is unreachable',
      'Incorrect or incomplete delivery address',
      'Restricted access to the delivery location',
      'Unsafe weather or transportation conditions',
    ],
    additional:
      'Where a delivery attempt is unsuccessful, we will communicate the available options to the customer.',
  },

  {
    title: '10. Damaged or Incorrect Deliveries',
    content: [
      'Customers who receive damaged, defective or incorrect products should contact our customer support team as soon as possible.',
      'Applicable returns, replacements and refunds will be handled according to our Refund and Cancellation Policy and consumer protection laws.',
    ],
  },

  {
    title: '11. Delivery Restrictions',
    content: [
      'We currently do not offer nationwide or international shipping.',
      'Delivery services are limited to eligible locations within Meghalaya.',
      'Available delivery areas may change as our delivery network expands.',
    ],
  },

  {
    title: '12. Changes to This Policy',
    content: [
      'Syntu Ksiar may update this Shipping and Delivery Policy to reflect changes in delivery coverage, charges, services or operational requirements.',
    ],
  },
]

function ShippingPolicy() {
  return (
    <PolicyPage
      title="Shipping & Delivery Policy"
      description="Information about delivery coverage, charges, order processing and delivery services at Syntu Ksiar."
    >

      {/* Draft notice */}

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

        Draft policy — pending business review and approval.

      </div>

      {/* Policy sections */}

      {sections.map((section) => (

        <section key={section.title}>

          <h2 className="text-lg sm:text-xl font-semibold mb-3">

            {section.title}

          </h2>

          <div className="space-y-3">

            {section.content.map((paragraph, index) => (

              <p
                key={index}
                className="text-sm sm:text-base text-primary-green/80 leading-relaxed"
              >

                {paragraph}

              </p>

            ))}

          </div>

          {/* List items */}

          {section.items && (

            <ul className="list-disc pl-6 mt-4 space-y-2 text-sm sm:text-base text-primary-green/80">

              {section.items.map((item) => (

                <li key={item}>

                  {item}

                </li>

              ))}

            </ul>

          )}

          {/* Additional information */}

          {section.additional && (

            <p className="text-sm sm:text-base text-primary-green/80 leading-relaxed mt-4">

              {section.additional}

            </p>

          )}

        </section>

      ))}

      {/* Related policy links */}

      <section className="border-t border-primary-green/20 pt-6">

        <h2 className="text-lg sm:text-xl font-semibold mb-3">

          Related Policies

        </h2>

        <div className="flex flex-col items-start gap-3">

          <Link
            to="/refund-policy"
            className="text-sm font-medium underline hover:opacity-70"
          >

            Refund & Cancellation Policy

          </Link>

          <Link
            to="/terms-of-service"
            className="text-sm font-medium underline hover:opacity-70"
          >

            Terms of Service

          </Link>

          <Link
            to="/privacy-policy"
            className="text-sm font-medium underline hover:opacity-70"
          >

            Privacy Policy

          </Link>

        </div>

      </section>

      {/* Contact information */}

      <section>

        <h2 className="text-lg sm:text-xl font-semibold mb-3">

          13. Contact Us

        </h2>

        <p className="text-sm sm:text-base text-primary-green/80 leading-relaxed mb-4">

          For questions about delivery availability,
          delivery charges or order status, please
          contact our customer support team.

        </p>

        <div className="bg-primary-green/5 rounded-xl p-5 space-y-3 text-sm">

          <p>
            <strong>Business Name:</strong> Syntu Ksiar
          </p>

          <p>
            <strong>Email:</strong> Pending confirmation
          </p>

          <p>
            <strong>Phone:</strong> Pending confirmation
          </p>

          <p>
            <strong>Location:</strong> Meghalaya, India
          </p>

          <p>
            <strong>Delivery Coverage:</strong> Supported areas within Meghalaya
          </p>

        </div>

      </section>

    </PolicyPage>
  )
}

export default ShippingPolicy