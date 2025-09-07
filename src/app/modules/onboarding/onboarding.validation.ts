import { z } from 'zod';

const completeOnboarding = z.object({
  body: z.object({
    answers: z.array(z.object({
      question_id: z.string().min(1, 'Question ID is required'),
      answer: z.union([
        z.string(),
        z.number(),
        z.boolean(),
        z.array(z.string())
      ])
    })).min(1, 'At least one answer is required'),
    location: z.object({
      type: z.literal('Point'),
      coordinates: z.array(z.number()).length(2),
      address: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      zip_code: z.string().optional()
    }).optional(),
    preferences: z.object({
      age_range: z.object({
        min: z.number().min(18).max(100),
        max: z.number().min(18).max(100)
      }),
      distance_range: z.number().min(1).max(500),
      gender_preference: z.enum(['male', 'female', 'non-binary', 'all']),
      relationship_type: z.enum(['casual', 'serious', 'friendship', 'all'])
    }).optional()
  })
});

const updateOnboardingAnswers = z.object({
  body: z.object({
    answers: z.array(z.object({
      question_id: z.string().min(1, 'Question ID is required'),
      answer: z.union([
        z.string(),
        z.number(),
        z.boolean(),
        z.array(z.string())
      ])
    })).min(1, 'At least one answer is required')
  })
});

const updateLocation = z.object({
  body: z.object({
    location: z.object({
      type: z.literal('Point'),
      coordinates: z.array(z.number()).length(2),
      address: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      zip_code: z.string().optional()
    })
  })
});

const verifyAccount = z.object({
  body: z.object({
    verification_code: z.string().min(4, 'Verification code must be at least 4 characters').max(10, 'Verification code must be at most 10 characters'),
    verification_type: z.enum(['email', 'phone']).optional().default('email')
  })
});

const resendVerificationCode = z.object({
  body: z.object({
    verification_type: z.enum(['email', 'phone']).optional().default('email')
  })
});

const skipOnboardingStep = z.object({
  body: z.object({
    step: z.enum(['questions', 'photos', 'location', 'preferences']),
    reason: z.string().optional()
  })
});

export const OnboardingValidation = {
  completeOnboarding,
  updateOnboardingAnswers,
  updateLocation,
  verifyAccount,
  resendVerificationCode,
  skipOnboardingStep
};