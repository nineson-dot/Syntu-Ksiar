import { Link } from 'react-router-dom'
import PolicyPage from '../../components/customer/PolicyPage.jsx'

// =========================================
// BUSINESS AND POLICY DETAILS
// =========================================

const policyDetails = {
  approved: false,
  lastUpdated: '',

  businessName: 'Syntu Ksiar',
  legalBusinessName: 'salvanus kyndiah',
  businessAddress: 'tpep pale jowai,meghalaya,india,793150',
  email: 'syntuksiar0.1@gmail.com',
  phone: '9863234249',
  
}

const isPolicyFinal =
  policyDetails.approved === true &&
  Boolean(
    policyDetails.lastUpdated &&
    policyDetails.legalBusinessName &&
    policyDetails.businessAddress &&
    policyDetails.email &&
    policyDetails.phone
  )

// =========================================
// TERMS OF SERVICE SECTIONS
// =========================================

const sections = [
  {
    title: '1. Introduction',
    content: [
      'Welcome to Syntu Ksiar, an online store offering plants, flowers and related products.',
      'These Terms of Service describe the conditions for using our website.',
      'Customers should read these terms and the related policies before placing an order.',
    ],
  },

  {
    title: '2. Customer Accounts',
    content: [
      'Customers must provide accurate, complete and up-to-date information when creating an account or placing an order.',
      'Customers are responsible for maintaining the confidentiality of their login credentials.',
      'Please contact our customer support team if you suspect unauthorized access to your account.',
      'Customers should not use another person’s account without authorization.',
    ],
  },

  {
    title: '3. Products and Availability',
    content: [
      'All products are subject to availability.',
      'Plants and flowers are living and natural products. Their colour, size, shape, flowering stage and appearance may vary slightly from displayed photographs.',
      'Products must nevertheless correspond to their advertised description and applicable quality requirements.',
      'Customers are encouraged to review product descriptions and applicable care instructions before purchasing.',
    ],
  },

  {
    title: '4. Pricing and Payments',
    content: [
      'All product prices are displayed in Indian Rupees (INR).',
      'The total amount payable, including applicable discounts, delivery charges and taxes where applicable, will be displayed during checkout before the customer confirms an order.',
      'When online payments are available, Syntu Ksiar accepts UPI payments through the Razorpay payment gateway.',
      'Cash on Delivery is not available.',
      'Payments are subject to verification before an order is processed.',
      'Customers should never disclose their UPI PIN, banking passwords or one-time passwords to our staff.',
    ],
  },

  {
    title: '5. Order Confirmation',
    content: [
      'Customers should review their selected products, quantities, delivery address and total payable amount before placing an order.',
      'Order fulfillment is subject to product availability, delivery eligibility and successful payment verification.',
      'An incomplete or unverified payment does not constitute confirmation of successful payment.',
      'Customers should check their order and payment status before retrying a payment whose outcome is uncertain.',
      'If an order cannot be fulfilled, we will contact the customer regarding the available options and applicable refund arrangements.',
    ],
  },

  {
    title: '6. Shipping and Delivery',
    content: [
      'Syntu Ksiar provides delivery within supported delivery areas in Meghalaya only.',
      'Delivery availability depends on the selected district, town, village, locality and PIN code.',
      'Customers are responsible for providing an accurate delivery address, contact number and relevant delivery instructions.',
      'Estimated delivery times may be affected by product availability, weather, transportation conditions or other circumstances.',
      'Further details are available in our Shipping and Delivery Policy.',
    ],
  },

  {
    title: '7. Cancellations and Refunds',
    content: [
      'Customers may request cancellation before their order has been packed.',
      'Cancellation requests due solely to a change of mind may not be accepted after the order has been packed or dispatched.',
      'Customers who receive damaged, defective or incorrect products are encouraged to contact our customer support team within 24 hours of delivery.',
      'Eligible cancellations, returns, replacements and refunds will be handled according to our Refund and Cancellation Policy.',
      'Nothing in these terms restricts statutory consumer rights.',
    ],
  },

  {
    title: '8. Customer Responsibilities',
    content: [
      'Customers should provide accurate information during registration and checkout.',
      'Customers should ensure that their contact number is reachable during the delivery process.',
      'Customers should review their order details and notify our customer support team promptly if any corrections are required.',
      'Customers are encouraged to inspect products upon delivery and follow applicable plant care instructions.',
    ],
  },

  {
    title: '9. Proper Use of the Website',
    content: [
      'Customers must not use this website for fraudulent, unlawful or unauthorized activities.',
      'Users must not attempt to interfere with website operations, gain unauthorized access to accounts or misuse payment services.',
      'Users must not knowingly provide false information or submit fraudulent transactions.',
    ],
  },

  {
    title: '10. Privacy and Personal Information',
    content: [
      'Personal information is handled in accordance with our Privacy Policy and applicable laws.',
      'Our Privacy Policy explains how information is collected, used, stored and shared when necessary to provide our services.',
      'Customers may contact the designated privacy contact regarding their personal information.',
    ],
  },

  {
    title: '11. Intellectual Property',
    content: [
      'Branding, website content, photographs, designs and other materials owned by or licensed to Syntu Ksiar are protected as applicable under intellectual property laws.',
      'Users must not reproduce or distribute protected materials without the necessary authorization, except where permitted by law.',
      'Third-party materials remain subject to the rights of their respective owners.',
    ],
  },

  {
    title: '12. Consumer Rights and Customer Support',
    content: [
      'Syntu Ksiar aims to resolve customer concerns fairly and responsibly.',
      'Customers may contact our customer support team regarding orders, payments, deliveries, cancellations or refunds.',
      'Consumer complaints will be acknowledged within 48 hours and addressed within one month in accordance with applicable consumer protection requirements.',
      'Nothing in these Terms of Service limits or overrides the statutory rights available to customers.',
    ],
  },

  {
    title: '13. Changes to These Terms',
    content: [
      'These Terms of Service may be updated to reflect changes in our business operations, products, services or applicable legal requirements.',
      'The latest version of these terms will be available on this website.',
      'The date of the latest revision will be displayed on this page.',
    ],
  },
]

// =========================================
// TERMS OF SERVICE PAGE
// =========================================

function TermsOfService() {
  return (
    <PolicyPage
      title="Terms of Service"
      description="Please read these terms carefully before using Syntu Ksiar or placing an order."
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

      {/* Terms sections */}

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

        </section>

      ))}

      {/* Related policies */}

      <section className="border-t border-primary-green/20 pt-6">

        <h2 className="text-lg sm:text-xl font-semibold mb-3">
          Related Policies
        </h2>

        <div className="flex flex-col items-start gap-3">

          <Link
            to="/privacy-policy"
            className="text-sm font-medium underline hover:opacity-70"
          >
            Privacy Policy
          </Link>

          <Link
            to="/refund-policy"
            className="text-sm font-medium underline hover:opacity-70"
          >
            Refund & Cancellation Policy
          </Link>

          <Link
            to="/shipping-policy"
            className="text-sm font-medium underline hover:opacity-70"
          >
            Shipping & Delivery Policy
          </Link>

        </div>

      </section>

      {/* Contact information */}

      <section>

        <h2 className="text-lg sm:text-xl font-semibold mb-3">
          14. Contact Us
        </h2>

        <p className="text-sm sm:text-base text-primary-green/80 leading-relaxed mb-4">
          For questions, complaints or concerns regarding these
          Terms of Service, please contact us using the details below.
        </p>

        <div className="bg-primary-green/5 rounded-xl p-5 space-y-3 text-sm break-words">

          <p>
            <strong>Business Name:</strong>{' '}
            {policyDetails.businessName}
          </p>

          <p>
            <strong>Legal Business Name:</strong>{' '}
            {policyDetails.legalBusinessName ||
              'Pending confirmation'}
          </p>

          <p>
            <strong>Business Address:</strong>{' '}
            {policyDetails.businessAddress ||
              'Pending confirmation'}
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

        </div>

      </section>

    </PolicyPage>
  )
}

export default TermsOfService