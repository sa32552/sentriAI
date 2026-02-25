import Stripe from 'stripe';

const stripe = new Stripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '', {
  apiVersion: '2023-10-16',
});

export interface StripeTransaction {
  id: string;
  amount: number;
  currency: string;
  description?: string;
  status: string;
  created: number;
  metadata?: Record<string, any>;
}

export const createStripePaymentIntent = async (
  amount: number,
  currency: string = 'eur',
  metadata?: Record<string, any>
) => {
  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount * 100, // Stripe uses cents
      currency,
      metadata,
    });
    return paymentIntent;
  } catch (error) {
    console.error('Create payment intent error:', error);
    throw error;
  }
};

export const getStripeTransaction = async (transactionId: string): Promise<StripeTransaction> => {
  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(transactionId);
    return {
      id: paymentIntent.id,
      amount: paymentIntent.amount / 100,
      currency: paymentIntent.currency,
      description: paymentIntent.description,
      status: paymentIntent.status,
      created: paymentIntent.created,
      metadata: paymentIntent.metadata,
    };
  } catch (error) {
    console.error('Get stripe transaction error:', error);
    throw error;
  }
};

export const cancelStripePayment = async (paymentIntentId: string) => {
  try {
    const paymentIntent = await stripe.paymentIntents.cancel(paymentIntentId);
    return paymentIntent;
  } catch (error) {
    console.error('Cancel stripe payment error:', error);
    throw error;
  }
};

export default stripe;
