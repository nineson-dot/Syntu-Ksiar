import PolicyPage from '../../components/customer/PolicyPage.jsx'

const sections = [
  {
    title: '1. Introduction',
    content: [
      'Welcome to Syntu Ksiar, an online store offering plants, flowers and related products.',
      'These Terms of Service describe the conditions for using our website and purchasing products from our store.',
    ],
  },

  {
    title: '2. Customer Accounts',
    content: [
      'Customers must provide accurate and up-to-date information when creating an account or placing an order.',
      'You are responsible for maintaining the confidentiality of your login credentials.',
      'Please contact us if you suspect unauthorized access to your account.',
    ],
  },

  {
    title: '3. Products and Availability',
    content: [
      'All products are subject to availability.',
      'As plants and flowers are natural products, their colour, size, shape and appearance may vary slightly from the displayed photographs.',
      'Products must nevertheless correspond to their advertised description and applicable quality requirements.',
    ],
  },

  {
    title: '4. Pricing and Payments',
    content: [
      'All product prices are displayed in Indian Rupees (INR).',
      'Applicable taxes, discounts and delivery charges will be displayed before the customer confirms an order.',
      'Customers may use the payment methods displayed during checkout.',
      'Payments are subject to verification where applicable.',
    ],
  },

  {
    title: '5. Order Confirmation',
    content: [
      'Customers should review their selected products, delivery address and payment information before placing an order.',
      'Order processing is subject to product availability and applicable payment confirmation.',
      'If an order cannot be fulfilled, we will contact the customer regarding the available options.',
    ],
  },

  {
    title: '6. Shipping and Delivery',
    content: [
      'Syntu Ksiar currently provides delivery within supported delivery areas in Meghalaya.',
      'Delivery availability depends on the selected location and operational conditions.',
      'Customers are responsible for providing an accurate delivery address, contact number and relevant delivery instructions.',
      'Estimated delivery times may be affected by weather, transportation or other circumstances.',
    ],
  },

  {
    title: '7. Cancellations and Refunds',
    content: [
      'Order cancellation, return and refund requests will be handled according to our published Refund and Cancellation Policy and applicable consumer protection laws.',
      'Customers who receive damaged, defective or incorrect products should contact our customer support team.',
      'Nothing in these terms limits your statutory consumer rights.',
    ],
  },

  {
    title: '8. Proper Use of the Website',
    content: [
      'Customers must not use this website for fraudulent, unlawful or unauthorized activities.',
      'Users must not attempt to interfere with website operations, access another customer’s account or misuse payment services.',
    ],
  },

  {
    title: '9. Privacy and Personal Information',
    content: [
      'Personal information is handled in accordance with our Privacy Policy and applicable laws.',
      'Our Privacy Policy explains how information is collected, used, stored and shared when necessary to provide our services.',
    ],
  },

  {
    title: '10. Intellectual Property',
    content: [
      'The original branding, website content, designs and other materials owned by Syntu Ksiar are protected under applicable intellectual property laws.',
      'Third-party materials remain the property of their respective owners.',
    ],
  },

  {
    title: '11. Changes to These Terms',
    content: [
      'These Terms of Service may be updated to reflect changes in our business operations, services or legal requirements.',
      'The date of the latest revision will be displayed on this page.',
    ],
  },
]

function TermsOfService() {
  return (
    <PolicyPage
      title="Terms of Service"
      description="Please read these terms carefully before using Syntu Ksiar or placing an order."
    >

      {/* Draft notice - remove after final approval */}

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        Draft policy — pending business review and approval.
      </div>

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

      {/* Contact information */}

      <section>

        <h2 className="text-lg sm:text-xl font-semibold mb-3">
          12. Contact Information
        </h2>

        <p className="text-primary-green/80 leading-relaxed mb-4">
          For questions, complaints or concerns regarding these
          Terms of Service, please contact us using the details below.
        </p>

        <div className="bg-primary-green/5 rounded-xl p-5 space-y-3 text-sm">

          <p>
            <strong>Business Name:</strong> Syntu Ksiar
          </p>

          <p>
            <strong>Legal Business Name:</strong> Pending confirmation
          </p>

          <p>
            <strong>Business Address:</strong> Pending confirmation
          </p>

          <p>
            <strong>Email:</strong> Pending confirmation
          </p>

          <p>
            <strong>Phone:</strong> Pending confirmation
          </p>

          <p>
            <strong>Grievance Officer:</strong> Pending confirmation
          </p>

          <p>
            <strong>Grievance Contact Details:</strong> Pending confirmation
          </p>

        </div>

      </section>

    </PolicyPage>
  )
}

export default TermsOfService