// תוספת של Claude
import { z } from '../../common/zod';

export const subscriptionSchema = z
  .object({
    endpoint: z
      .url()
      .max(1000)
      .refine((u) => u.startsWith('https://'), 'כתובת המנוי חייבת להיות https'),
    keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
  })
  .openapi('PushSubscription', { description: 'בדיוק מה ש־PushSubscription.toJSON() בדפדפן מחזיר' });

export const unsubscribeSchema = z.object({ endpoint: z.string().min(1).max(1000) }).openapi('PushUnsubscribe');

export const publicKeySchema = z
  .object({
    enabled: z.boolean().openapi({ description: 'false = ההתראות לא הוגדרו בשרת' }),
    publicKey: z.string().nullable().openapi({ description: 'המפתח הציבורי (VAPID) להרשמה בדפדפן' }),
  })
  .openapi('PushPublicKey');

export type SubscriptionInput = z.infer<typeof subscriptionSchema>;
