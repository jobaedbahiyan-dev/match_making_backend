import { z } from 'zod';

const submitPhotoRating = z.object({
     body: z.object({
          candidate_id: z.string({
               required_error: 'Candidate ID is required',
          }),
          photo_id: z.string({
               required_error: 'Photo ID is required',
          }),
          attractiveness: z
               .number({
                    required_error: 'Attractiveness rating is required',
               })
               .int()
               .min(0)
               .max(1, 'Attractiveness must be 0 or 1'),
          would_date: z
               .number({
                    required_error: 'Would date rating is required',
               })
               .int()
               .min(0)
               .max(1, 'Would date must be 0 or 1'),
          attention_check_flag: z.boolean().optional().default(false),
     }),
});

const submitBatchPhotoRatings = z.object({
     body: z.object({
          ratings: z
               .array(
                    z.object({
                         candidate_id: z.string({
                              required_error: 'Candidate ID is required',
                         }),
                         photo_id: z.string({
                              required_error: 'Photo ID is required',
                         }),
                         attractiveness: z
                              .number({
                                   required_error: 'Attractiveness rating is required',
                              })
                              .int()
                              .min(0)
                              .max(1, 'Attractiveness must be 0 or 1'),
                         would_date: z
                              .number({
                                   required_error: 'Would date rating is required',
                              })
                              .int()
                              .min(0)
                              .max(1, 'Would date must be 0 or 1'),
                         attention_check_flag: z.boolean().optional().default(false),
                    }),
               )
               .min(1, 'At least one rating is required')
               .max(50, 'Maximum 50 ratings per batch'),
     }),
});

const getUserRatingHistory = z.object({
     query: z.object({
          page: z
               .string()
               .optional()
               .transform((val) => (val ? parseInt(val) : 1)),
          limit: z
               .string()
               .optional()
               .transform((val) => (val ? parseInt(val) : 20)),
     }),
});

const getUserReceivedRatings = z.object({
     query: z.object({
          page: z
               .string()
               .optional()
               .transform((val) => (val ? parseInt(val) : 1)),
          limit: z
               .string()
               .optional()
               .transform((val) => (val ? parseInt(val) : 20)),
     }),
});

const getPhotosToRate = z.object({
     query: z.object({
          limit: z
               .string()
               .optional()
               .transform((val) => (val ? parseInt(val) : 20)),
     }),
});

const getExplorationPhotos = z.object({
     query: z.object({
          limit: z
               .string()
               .optional()
               .transform((val) => (val ? parseInt(val) : 5)),
     }),
});

export const PhotoRankingValidation = {
     submitPhotoRating,
     submitBatchPhotoRatings,
     getUserRatingHistory,
     getUserReceivedRatings,
     getPhotosToRate,
     getExplorationPhotos,
};
