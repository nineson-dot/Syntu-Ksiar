import PolicyPage from '../../components/customer/PolicyPage.jsx'

// =========================================
// BUSINESS AND POLICY DETAILS
// =========================================

const policyDetails = {
  approved: false,
  lastUpdated: '',

  businessName: 'Syntu Ksiar',
  merchantName: 'salvanus kyndiah',
  email: 'syntuksiar0.1@gmail.com',
  phone: '9863234249',
  privacyEmail: 'kyndiahsalvanus5@gmail.com',
  businessAddress: 'tpep pale jowai,meghalaya,india,',
  location: 'Meghalaya, India, West Jaintia Hills District Jowai, 793150',
}

const isPolicyFinal =
  policyDetails.approved === true &&
  Boolean(
    policyDetails.lastUpdated &&
    policyDetails.merchantName &&
    policyDetails.email &&
    policyDetails.phone &&
    policyDetails.privacyEmail &&
    policyDetails.businessAddress
  )

// =========================================
// PRIVACY POLICY SECTIONS
// =========================================

const sections = [
  {
    title: '1. Introduction',
    content: [
      'At Syntu Ksiar, we respect your privacy and recognize the importance of protecting your personal information.',
      'This Privacy Policy explains how we collect, use, store and share personal information when you use our website and services.',
    ],
  },

  {
    title: '2. Information We Collect',
    content: [
      'Depending on the services you use, we may collect the following information:',
    ],
    items: [
      'Full name',
      'Email address',
      'Phone number',
      'Account and authentication information',
      'Delivery addresses and landmarks',
      'Order and purchase history',
      'Payment references and transaction information',
      'Wishlist and shopping cart information',
      'Account and notification preferences',
      'Customer support communications',
    ],
  },

  {
    title: '3. How We Use Your Information',
    content: [
      'We use personal information to operate our online plant and flower store and provide customer services.',
    ],
    items: [
      'Creating and managing customer accounts',
      'Processing and fulfilling orders',
      'Processing and verifying payments',
      'Arranging product deliveries',
      'Providing order status updates',
      'Responding to customer support requests',
      'Improving website functionality',
      'Preventing fraud and unauthorized access',
      'Meeting applicable legal obligations',
    ],
  },

  {
    title: '4. Account Authentication',
    content: [
      'Syntu Ksiar uses Supabase authentication to manage customer registration, login and account access.',
      'Customers are responsible for protecting their login credentials and should not share their passwords with other individuals.',
    ],
  },

  {
    title: '5. Payment Information',
    content: [
      'When online payments are available, Syntu Ksiar uses Razorpay as its payment gateway for UPI transactions.',
      'Payment authentication is handled through the payment gateway and the applicable payment application.',
      'We may receive and retain payment identifiers, transaction references, payment amounts and payment status information for order verification, reconciliation and customer support.',
      'Customers should never disclose their UPI PIN, banking passwords or one-time passwords to our staff.',
      'Payment information processed by Razorpay is also subject to its privacy policy.',
    ],
    link: {
      label: 'Razorpay Privacy Policy',
      url: 'https://razorpay.com/privacy-policy/',
    },
  },

  {
    title: '6. Delivery Information',
    content: [
      'Syntu Ksiar provides product delivery within its supported delivery areas in Meghalaya.',
      'Information necessary to complete a delivery, including customer name, phone number, delivery address and order details, may be shared with authorized delivery personnel.',
      'This information is provided for order fulfillment and related customer support purposes.',
    ],
  },

  {
    title: '7. Cookies and Local Storage',
    content: [
      'Our website may use cookies or browser storage to maintain authentication sessions, remember preferences and support essential website functionality.',
      'You can manage browser storage and cookies through your browser settings. Disabling certain features may affect website functionality.',
    ],
  },

  {
    title: '8. Data Storage and Security',
    content: [
      'Syntu Ksiar uses Supabase to support its database and authentication services.',
      'We aim to protect personal information through appropriate access controls and security measures.',
      'Access to customer information is restricted according to authorized user roles and operational requirements.',
      'However, no online system can guarantee absolute security.',
    ],
  },

  {
    title: '9. Sharing of Information',
    content: [
      'Personal information may be shared where necessary to provide our services or comply with applicable legal obligations.',
    ],
    items: [
      'Authorized administrators',
      'Authorized delivery staff',
      'Supabase for database and authentication services',
      'Razorpay for payment processing and verification, where applicable',
      'Government authorities where legally required',
    ],
  },

  {
    title: '10. Data Retention',
    content: [
      'Personal information may be retained for as long as necessary to provide our services, maintain transaction records, resolve disputes and comply with applicable legal obligations.',
      'Information that is no longer required should be securely deleted or anonymized where appropriate.',
    ],
  },

  {
    title: '11. Your Privacy Rights',
    content: [
      'Subject to applicable laws, customers may request access to, correction of or deletion of their personal information.',
      'Customers may also request withdrawal of consent where processing is based on consent.',
      'Customers can submit privacy-related requests or complaints using the privacy contact provided below.',
      'Certain information may need to be retained for legal or legitimate transaction-related purposes.',
    ],
  },

  {
    title: '12. Notifications and Preferences',
    content: [
      'Customers can manage available notification preferences through their account settings.',
      'Essential communications relating to orders, payments, deliveries and account security may still be necessary to provide our services.',
    ],
  },

  {
    title: '13. Changes to This Privacy Policy',
    content: [
      'This Privacy Policy may be updated to reflect changes in our services, technology, business practices or legal requirements.',
      'The latest version of this policy will be made available on this website.',
    ],
  },
]

// =========================================
// PRIVACY POLICY PAGE
// =========================================

function PrivacyPolicy() {
  return (
    <PolicyPage
      title="Privacy Policy"
      description="Learn how Syntu Ksiar collects, uses and protects your personal information."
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

      {/* Privacy policy sections */}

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

          {/* External policy link */}

          {section.link && (

            <a
              href={section.link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-4 text-sm font-semibold underline underline-offset-4"
            >
              {section.link.label}
            </a>

          )}

        </section>

      ))}

      {/* Contact information */}

      <section
        id="contact-information"
        className="scroll-mt-32"
      >

        <h2 className="text-lg sm:text-xl font-semibold mb-3">
          14. Contact Us
        </h2>

        <p className="text-sm sm:text-base text-primary-green/80 leading-relaxed mb-4">
          For questions regarding our products, orders,
          payments, deliveries, returns, refunds or your
          personal information, please contact us using
          the details below.
        </p>

        <div className="bg-primary-green/5 rounded-xl p-5 space-y-3 text-sm break-words">

          <p>
            <strong>Business Name:</strong>{' '}
            {policyDetails.businessName}
          </p>

          <p>
            <strong>Merchant Name:</strong>{' '}
            {policyDetails.merchantName ||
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

          <p>
            <strong>Privacy Contact:</strong>{' '}
            {policyDetails.privacyEmail ? (
              <a
                href={`mailto:${policyDetails.privacyEmail}`}
                className="hover:underline"
              >
                {policyDetails.privacyEmail}
              </a>
            ) : (
              'Pending confirmation'
            )}
          </p>

          <p>
            <strong>Business Address:</strong>{' '}
            {policyDetails.businessAddress ||
              'Pending confirmation'}
          </p>

          <p>
            <strong>Location:</strong>{' '}
            {policyDetails.location}
          </p>

        </div>

      </section>

    </PolicyPage>
  )
}

export default PrivacyPolicy