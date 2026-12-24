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
}

const isPolicyFinal =
  policyDetails.approved === true &&
  Boolean(
    policyDetails.lastUpdated &&
    policyDetails.email &&
    policyDetails.phone
  )

// =========================================
// REFUND AND CANCELLATION POLICY
// =========================================

const sections = [
  {
    title: '1. Introduction',
    content: [
      'At Syntu Ksiar, we aim to provide quality plants, flowers and related products to our customers.',
      'This Refund and Cancellation Policy explains how order cancellations, returns, replacements and refunds are handled.',
    ],
  },

  {
    title: '2. Order Cancellation',
    content: [
      'Customers may request cancellation before their order has been packed by contacting our customer support team and providing their order number.',
      'Eligible orders cancelled before packing will receive a full refund of any amount paid.',
      'Once an order has been packed or dispatched, cancellation requests due solely to a change of mind may not be accepted.',
      'No separate cancellation fee will be charged.',
      'These conditions do not restrict any cancellation or refund rights available under applicable consumer protection laws.',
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
      'If Syntu Ksiar cancels an entire order, the full amount received for that order, including any delivery charges paid, will be refunded.',
  },

  {
    title: '4. Damaged or Incorrect Products',
    content: [
      'Customers who receive damaged, defective or incorrect products are encouraged to contact our customer support team within 24 hours of delivery.',
      'Early reporting helps us assess the condition of living plants and flowers and arrange an appropriate remedy.',
      'Please provide the following information where available:',
    ],
    items: [
      'Order number',
      'Customer name',
      'Description of the issue',
      'Photographs of the affected product',
    ],
    additional:
      'Eligible complaints will be resolved through an appropriate refund or replacement. The recommended 24-hour reporting period does not limit statutory consumer rights.',
  },

  {
    title: '5. Natural Product Variations',
    content: [
      'Plants and flowers are living and natural products. Minor differences in colour, size, shape, flowering stage and appearance may occur.',
      'Such minor natural variations do not normally qualify for a refund or replacement when the product otherwise matches its advertised description.',
      'Customers retain their rights where products are defective, damaged or materially different from their advertised description.',
    ],
  },

  {
    title: '6. Returns and Replacements',
    content: [
      'Due to the living and perishable nature of plants and flowers, returns solely because of a change of mind are generally not accepted after dispatch.',
      'Return and replacement requests involving damaged, defective, incorrect or misdescribed products will be reviewed and handled in accordance with applicable consumer protection laws.',
      'Customers should contact our support team before arranging a return.',
      'Where a return is required for a defective or incorrectly delivered product, Syntu Ksiar will cover the applicable return delivery charges.',
      'Nothing in this section restricts the return or refund rights available under applicable law.',
    ],
  },

  {
    title: '7. Refund Eligibility',
    content: [
      'Refunds may be applicable in the following circumstances:',
    ],
    items: [
      'Eligible orders cancelled before packing',
      'Orders cancelled by Syntu Ksiar',
      'Confirmed duplicate payments',
      'Damaged or defective products',
      'Incorrect products delivered',
      'Products materially different from their advertised description',
      'Orders that cannot be fulfilled',
      'Late deliveries where a refund is required under applicable law',
      'Other circumstances required by applicable law',
    ],
  },

  {
    title: '8. Refund Processing',
    content: [
      'Refund requests are reviewed by our authorized team after verifying the relevant order and payment information.',
      'Approved refunds will be initiated within two working days of approval.',
      'For payments made through Razorpay, refunds will be returned through the original payment method.',
      'Normal refund processing through Razorpay may take approximately three to five working days, followed by an additional five to seven working days for the bank to credit the amount.',
      'Actual credit times may vary depending on the payment provider, bank and transaction status.',
      'Customers will be informed of the refund amount and status.',
      'Customers should never provide their UPI PIN, banking password or OTP to receive a refund.',
    ],
  },

  {
    title: '9. Failed and Duplicate Payments',
    content: [
      'If a payment fails but an amount is deducted from the customer’s account, customers should check their order status before attempting another payment.',
      'Customers may contact our customer support team with the relevant payment reference for assistance.',
      'Confirmed duplicate payments will be refunded after verification.',
      'The actual processing of a reversal or refund may depend on the payment gateway and the customer’s bank.',
    ],
  },

  {
    title: '10. Delivery Charges',
    content: [
      'Delivery charges paid for an entire order that is cancelled before packing, or cancelled by Syntu Ksiar, will be included in the full refund.',
      'Where a refund relates to only part of an order, the applicable refund of delivery charges will depend on the circumstances and applicable legal requirements.',
      'Customers will be informed of the refund amount before the refund is initiated.',
    ],
  },

  {
    title: '11. Consumer Rights',
    content: [
      'Nothing in this Refund and Cancellation Policy overrides or limits the statutory rights available to customers under applicable Indian consumer protection laws.',
      'Customers may contact our customer support team for assistance with cancellations, returns, replacements or refunds.',
      'Consumer complaints will be acknowledged within 48 hours and addressed within one month in accordance with applicable consumer protection requirements.',
    ],
  },

  {
    title: '12. Changes to This Policy',
    content: [
      'Syntu Ksiar may update this policy to reflect changes in its products, delivery operations, payment services or applicable legal requirements.',
      'The latest version of this policy will be available on this website.',
    ],
  },
]

// =========================================
// REFUND POLICY PAGE
// =========================================

function RefundPolicy() {
  return (
    <PolicyPage
      title="Refund & Cancellation Policy"
      description="Information about order cancellations, returns, replacements and refunds at Syntu Ksiar."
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

      {/* Contact information */}

      <section>

        <h2 className="text-lg sm:text-xl font-semibold mb-3">
          13. Contact Us
        </h2>

        <p className="text-sm sm:text-base text-primary-green/80 leading-relaxed mb-4">
          For cancellation, return, replacement or refund
          requests, please contact our customer support team.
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

        </div>

      </section>

    </PolicyPage>
  )
}

export default RefundPolicy