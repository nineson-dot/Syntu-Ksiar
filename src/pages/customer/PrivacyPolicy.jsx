import PolicyPage from '../../components/customer/PolicyPage.jsx'

const sections = [
  {
    title: '1. Introduction',
    content: [
      'At Syntu Ksiar, we respect your privacy and recognize the importance of protecting your personal information.',
      'This Privacy Policy explains how personal information is collected, used and handled when you use our website and services.',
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
    ],
  },

  {
    title: '3. How We Use Your Information',
    content: [
      'We use personal information for purposes related to operating our online store and providing customer services.',
    ],
    items: [
      'Creating and managing customer accounts',
      'Processing and fulfilling orders',
      'Verifying payments',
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
      'Payment-related information necessary for processing orders and verifying transactions may be collected and retained.',
      'Customers should never share their UPI PIN, banking passwords or one-time passwords with our staff.',
    ],
  },

  {
    title: '6. Delivery Information',
    content: [
      'The information necessary to complete a delivery, such as customer name, phone number, delivery address and order details, may be shared with authorized delivery personnel.',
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
      'Database and authentication service providers',
      'Payment service providers, where applicable',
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
    ],
  },
]

function PrivacyPolicy() {
  return (
    <PolicyPage
      title="Privacy Policy"
      description="Learn how Syntu Ksiar collects, uses and protects your personal information."
    >

      {/* Draft notice */}

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        Draft policy — pending business review and approval.
      </div>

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

                <li key={item}>

                  {item}

                </li>

              ))}

            </ul>

          )}

        </section>

      ))}

      {/* Contact information */}

      <section>

        <h2 className="text-lg sm:text-xl font-semibold mb-3">

          14. Contact Us

        </h2>

        <p className="text-sm sm:text-base text-primary-green/80 leading-relaxed mb-4">

          If you have questions, concerns or requests
          regarding your personal information, please
          contact our customer support or privacy contact.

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
            <strong>Privacy Contact:</strong> Pending confirmation
          </p>

          <p>
            <strong>Location:</strong> Meghalaya, India
          </p>

        </div>

      </section>

    </PolicyPage>
  )
}

export default PrivacyPolicy