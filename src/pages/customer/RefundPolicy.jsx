import PolicyPage from '../../components/customer/PolicyPage.jsx'

const sections = [
  {
    title: '1. Introduction',
    content: [
      'At Syntu Ksiar, we aim to provide quality plants, flowers and related products to our customers.',
      'This policy explains how order cancellations, returns, replacements and refunds are handled.',
    ],
  },

  {
    title: '2. Order Cancellation',
    content: [
      'Customers may request cancellation by contacting our customer support team and providing their order number.',
      'Cancellation requests will be reviewed based on the current order status.',
      'Once an order has been packed or dispatched, cancellation options may be limited, subject to applicable consumer protection laws.',
    ],
  },

  {
    title: '3. Cancellation by Syntu Ksiar',
    content: [
      'In certain circumstances, Syntu Ksiar may need to cancel an order.',
    ],
    items: [
      'Product unavailability',
      'Inability to fulfill the order',
      'Delivery location restrictions',
      'Unresolved payment verification issues',
      'Unexpected operational circumstances',
    ],
    additional:
      'If we cancel an order, any payment received for the cancelled purchase will be refunded as applicable.',
  },

  {
    title: '4. Damaged or Incorrect Products',
    content: [
      'Customers who receive damaged, defective or incorrect products should contact our customer support team as soon as possible.',
      'Please provide the following information to help us review the issue:',
    ],
    items: [
      'Order number',
      'Customer name',
      'Description of the issue',
      'Photographs of the affected product, where available',
    ],
    additional:
      'An appropriate remedy, including a refund or replacement, will be provided in accordance with applicable consumer protection laws.',
  },

  {
    title: '5. Natural Product Variations',
    content: [
      'Plants and flowers are living and natural products. Minor differences in colour, size, shape and appearance may occur.',
      'Natural variations do not remove the customer’s right to receive products that meet their advertised description and applicable quality requirements.',
    ],
  },

  {
    title: '6. Returns and Replacements',
    content: [
      'Return and replacement requests will be reviewed based on the nature of the product and the reported issue.',
      'Customers should contact our support team for return instructions.',
      'Where applicable, information about return arrangements and related costs will be communicated to the customer.',
      'Nothing in this policy restricts the return or refund rights available under applicable consumer protection laws.',
    ],
  },

  {
    title: '7. Refund Eligibility',
    content: [
      'Refunds may be applicable in circumstances including:',
    ],
    items: [
      'Eligible cancelled orders',
      'Orders cancelled by Syntu Ksiar',
      'Confirmed duplicate payments',
      'Incorrect or defective products',
      'Products not matching the advertised description',
      'Orders that cannot be fulfilled',
      'Other circumstances required by applicable law',
    ],
  },

  {
    title: '8. Refund Processing',
    content: [
      'Eligible refunds will be processed after the necessary order and payment information has been verified.',
      'Where possible, refunds will be returned through the original payment method or another agreed method.',
      'Customers will be informed of the refund amount, method and expected processing timeframe.',
      'Customers should never provide their UPI PIN, banking password or OTP to receive a refund.',
    ],
  },

  {
    title: '9. Delivery Charges',
    content: [
      'Refunds involving delivery charges will be determined according to the circumstances of the cancellation, return or delivery issue and applicable legal requirements.',
      'The applicable refund amount will be communicated to the customer.',
    ],
  },

  {
    title: '10. Consumer Rights',
    content: [
      'Nothing in this Refund and Cancellation Policy overrides or limits the statutory rights available to customers under applicable Indian consumer protection laws.',
    ],
  },

  {
    title: '11. Changes to This Policy',
    content: [
      'Syntu Ksiar may update this policy to reflect changes in its products, delivery operations, payment services or applicable legal requirements.',
    ],
  },
]

function RefundPolicy() {
  return (
    <PolicyPage
      title="Refund & Cancellation Policy"
      description="Information about order cancellations, returns, replacements and refunds at Syntu Ksiar."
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

      {/* Customer support */}

      <section>

        <h2 className="text-lg sm:text-xl font-semibold mb-3">

          12. Contact Us

        </h2>

        <p className="text-sm sm:text-base text-primary-green/80 leading-relaxed mb-4">

          For cancellation, return, replacement or refund
          requests, please contact our customer support team.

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

        </div>

      </section>

    </PolicyPage>
  )
}

export default RefundPolicy