import { Link } from 'react-router-dom'
import PolicyPage from '../../components/customer/PolicyPage.jsx'

// =========================================
// BUSINESS AND POLICY DETAILS
// =========================================

const policyDetails = {
  approved: false,
  lastUpdated: '',

  businessName: 'Syntu Ksiar',
  email: 'syntuksiar0.1@gmail.com',
  phone: '9863234249',
  location: 'Meghalaya, India, West Jaintia Hills District Jowai, 793150',

  deliveryTimeframe: '',
}

const isPolicyFinal =
  policyDetails.approved === true &&
  Boolean(
    policyDetails.lastUpdated &&
    policyDetails.email &&
    policyDetails.phone &&
    policyDetails.deliveryTimeframe
  )

// =========================================
// SHIPPING AND DELIVERY POLICY
// =========================================

const sections = [
  {
    title: '1. Delivery Coverage',
    content: [
      'Syntu Ksiar provides delivery services within supported areas of Meghalaya.',
      'Delivery availability depends on the district, town, village, locality and PIN code configured in our delivery system.',
      'Orders can only be placed for locations that are currently supported by our delivery service.',
      'Customers can check delivery availability by providing their delivery address during checkout.',
    ],
  },

  {
    title: '2. Delivery Charges',
    content: [
      'Delivery charges are determined according to the applicable delivery area and store delivery settings.',
      'The applicable delivery fee and total order amount will be displayed during checkout before the customer confirms the order.',
      'Delivery charges may vary depending on the selected delivery location.',
    ],
  },

  {
    title: '3. Order Processing',
    content: [
      'Orders are processed after confirmation, subject to product availability and successful verification of payment.',
      'When online payments are available, customers can complete their payments through the Razorpay UPI payment gateway.',
      'Our team prepares and carefully packs plants, flowers and related products before assigning them for delivery.',
      'Processing times may vary depending on product availability and operational conditions.',
    ],
  },

  {
    title: '4. Estimated Delivery Time',
    content: [
      policyDetails.deliveryTimeframe
        ? `Our estimated delivery timeframe is ${policyDetails.deliveryTimeframe} after order confirmation and successful payment verification.`
        : 'The estimated delivery timeframe is pending business confirmation.',

      'Delivery times may vary depending on the customer’s location, order volume, product availability and transportation conditions.',
      'Weather conditions, road restrictions and other unforeseen circumstances may affect delivery schedules.',
      'Where significant delivery delays occur, our team will make reasonable efforts to inform the customer and provide available options.',
      'Nothing in this section restricts the customer’s rights regarding delayed or unsuccessful deliveries under applicable law.',
    ],
  },

  {
    title: '5. Order Tracking',
    content: [
      'Customers can view their order progress through the My Orders section of their account.',
      'Order status information is updated by authorized administrators and delivery personnel as the order progresses.',
      'Customers may view information relating to order processing, dispatch, delivery and cancellation, where applicable.',
      'For additional assistance regarding order status, customers may contact our customer support team.',
    ],
  },

  {
    title: '6. Delivery Address Requirements',
    content: [
      'Customers must provide accurate and complete delivery information when placing an order.',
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
      'Incorrect or incomplete address information may result in delivery delays or unsuccessful delivery attempts. Customers should contact our support team promptly if their delivery information requires correction.',
  },

  {
    title: '7. Delivery Personnel',
    content: [
      'Orders are delivered by authorized delivery personnel assigned by Syntu Ksiar.',
      'Delivery personnel may contact customers using the phone number provided with the order to obtain directions or coordinate delivery.',
      'Customers should ensure that their contact number is reachable during the delivery process.',
      'Customer delivery information will be used in accordance with our Privacy Policy.',
    ],
  },

  {
    title: '8. Packaging and Product Handling',
    content: [
      'Plants and flowers are living products that require careful handling during transportation.',
      'We aim to use appropriate packaging to protect products during preparation, transportation and delivery.',
      'Customers are encouraged to inspect their products upon delivery and follow any applicable plant care instructions.',
      'Minor natural variations in size, colour, shape and flowering stage may occur.',
      'Such variations do not remove the customer’s right to receive products matching their advertised description and applicable quality requirements.',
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
      'Where a delivery attempt is unsuccessful, our customer support team will communicate the available options, which may include rescheduling the delivery or cancellation and refund where applicable.',
  },

  {
    title: '10. Damaged or Incorrect Deliveries',
    content: [
      'Customers who receive damaged, defective or incorrect products are encouraged to contact our customer support team within 24 hours of delivery.',
      'Customers should provide their order number, a description of the issue and photographs of the affected products where available.',
      'Eligible returns, replacements and refunds will be handled in accordance with our Refund and Cancellation Policy and applicable consumer protection laws.',
      'The recommended 24-hour reporting period does not limit statutory consumer rights.',
    ],
  },

  {
    title: '11. Delivery Restrictions',
    content: [
      'Syntu Ksiar currently does not offer nationwide or international shipping.',
      'Delivery services are limited to eligible locations within Meghalaya.',
      'Available delivery areas may change as our delivery network expands.',
      'If we are unable to fulfill a confirmed order, applicable cancellation and refund arrangements will be handled in accordance with our Refund and Cancellation Policy.',
    ],
  },

  {
    title: '12. Changes to This Policy',
    content: [
      'Syntu Ksiar may update this Shipping and Delivery Policy to reflect changes in delivery coverage, charges, services or operational requirements.',
      'The latest version of this policy will be available on this website.',
    ],
  },
]

// =========================================
// SHIPPING POLICY PAGE
// =========================================

function ShippingPolicy() {
  return (
    <PolicyPage
      title="Shipping & Delivery Policy"
      description="Information about delivery coverage, charges, order processing and delivery services at Syntu Ksiar."
      lastUpdated={
        isPolicyFinal
          ? policyDetails.lastUpdated
          : undefined
      }
    >

      {/* Policy status */}

      {!isPolicyFinal && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Draft policy — pending business review and approval.
        </div>
      )}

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
                <li key={item}>{item}</li>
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

        <div className="bg-primary-green/5 rounded-xl p-5 space-y-3 text-sm break-words">

          <p>
            <strong>Business Name:</strong>{' '}
            {policyDetails.businessName}
          </p>

          <p>
            <strong>Email:</strong>{' '}
            {policyDetails.email ? (
              <a
                href={`mailto:${policyDetails.email}`}
                className="hover:underline"
              >
                {policyDetails.email}
              </a>
            ) : (
              'Pending confirmation'
            )}
          </p>

          <p>
            <strong>Phone:</strong>{' '}
            {policyDetails.phone ? (
              <a
                href={`tel:${policyDetails.phone}`}
                className="hover:underline"
              >
                {policyDetails.phone}
              </a>
            ) : (
              'Pending confirmation'
            )}
          </p>

          <p>
            <strong>Location:</strong>{' '}
            {policyDetails.location}
          </p>

          <p>
            <strong>Delivery Coverage:</strong>{' '}
            Supported areas within Meghalaya, West Jaintia Hills District
          </p>

          {policyDetails.deliveryTimeframe && (

            <p>
              <strong>Estimated Delivery:</strong>{' '}
              {policyDetails.deliveryTimeframe}
            </p>

          )}

        </div>

      </section>

    </PolicyPage>
  )
}

export default ShippingPolicy