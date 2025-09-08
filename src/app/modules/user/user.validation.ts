import { string, z } from 'zod';

export const createUserZodSchema = z.object({
     body: z.object({
          firstName: z.string(),
          lastName: z.string(),
          phone: z.string().regex(/^\+?[0-9]+$/, "Invalid phone number"),
          age: z.number().int().positive(),
          gender: z.enum(['male', 'female', 'non-binary', 'trans', 'other']),
          location: z.object({
               type: z.literal("Point"),
               coordinates: z
                    .tuple([z.number(), z.number()]) // [longitude, latitude]
          }),
          bodyImage: z.string(),
          headShotImage: z.string(),
          personalityImage: z.string(),
          image: z.array(z.string()),
          likeToMeet: z.array(z.string()),
          relationType: z.string(),
          body: z.object({
               heightCm: z.number().int().positive(),
               weightKg: z.number().int().positive()
          }),
          eduJob: z.object({
               educationLevel: z.string(),
               jobTitle: z.string(),
               annualIncome: z.number().nonnegative()
          }),
          personalTraitsInspire: z.array(z.string()),
          religion: z.string(),
          zodiacSign: z.string(),
          lifestyle: z.object({
               sleepingStyle: z.string(),
               loveStyle: z.string(),
               weekends: z.string(),
               traveling: z.string(),
               homeEnvironment: z.string(),
               livingSpace: z.string()
          }),
          habits: z.object({
               communicationStyle: z.array(z.string()),
               workout: z.string(),
               eatingStyle: z.array(z.string()),
               socialMedia: z.string(),
               smokeOrDrink: z.string(),
               newExercise: z.string()
          }),
          interests: z.object({
               hobbies: z.array(z.string()), // General activities
               creativeOutlets: z.array(z.string()), // For artistic or creative pursuits
               fitnessAndSports: z.array(z.string()),
               entertainment: z.array(z.string()), 
               leisureActivities: z.array(z.string()), 
               musicGenres: z.array(z.string()), 
               healthAndWellness: z.array(z.string()), 
               readingAndContent: z.array(z.string()),// Books, articles, or any content consumption
          }),
          beliefsOtherText: z.string(),
          address: z.string(),
          traitsOtherText: z.string(),
          activities: z.array(z.string()),
          creativity: z.array(z.string()),
          aboutMe: z.string()
     })
});

const updateUserZodSchema = z.object({
     body: z.object({
          name: z.string().optional(),
          contact: z.string().optional(),
          address: z.string().optional(),
          email: z.string().email('Invalid email address').optional(),
          password: z.string().optional(),
          image: z.string().optional(),
     }),
});

const updateUserDetailsZodSchema = z.object({
     body: z.object({
          firstName: z.string().optional(),
          lastName: z.string().optional(),
          phone: z.string().optional(),
          age: z.number().min(18).max(100).optional(),
          gender: z.enum(['male', 'female', 'non-binary', 'trans', 'other']).optional(),
          relationType: z.string().optional(),
          religion: z.string().optional(),
          zodiacSign: z.enum(["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]).optional(),
          likeToMeet: z.array(z.string()).optional(),
          personalTraitsInspire: z.array(z.string()).optional(),
          body: z.object({
               heightCm: z.number().min(30).max(300).optional(),
               weightKg: z.number().min(10).max(400).optional(),
          }).optional(),
          eduJob: z.object({
               educationLevel: z.enum(["High School", "Diploma", "Bachelors", "Masters", "PhD", "Other"]).optional(),
               jobTitle: z.string().optional(),
               annualIncome: z.number().min(0).optional(),
          }).optional(),
          lifestyle: z.object({
               sleepingStyle: z.string().optional(),
               loveStyle: z.string().optional(),
               weekends: z.string().optional(),
               traveling: z.string().optional(),
               homeEnvironment: z.string().optional(),
               livingSpace: z.string().optional(),
          }).optional(),
          habits: z.object({
               communicationStyle: z.array(z.string()).optional(),
               workout: z.string().optional(),
               eatingStyle: z.array(z.string()).optional(),
               socialMedia: z.string().optional(),
               smokeOrDrink: z.string().optional(),
               newExercise: z.string().optional(),
          }).optional(),
          interests: z.object({
               hobbies: z.array(z.string()).optional(), // General activities
               creativeOutlets: z.array(z.string()).optional(), // For artistic or creative pursuits
               fitnessAndSports: z.array(z.string()).optional(),
               entertainment: z.array(z.string()).optional(), 
               leisureActivities: z.array(z.string()).optional(), 
               musicGenres: z.array(z.string()).optional(), 
               healthAndWellness: z.array(z.string()).optional(), 
               readingAndContent: z.array(z.string()).optional(),// Books, articles, or any content consumption
          }).optional(),
     }),
});

const updateLocationZodSchema = z.object({
     body: z.object({
          coordinates: z.array(z.number()).length(2, 'Coordinates must be [longitude, latitude]'),
     }),
});
const createEmailOnlyRegistrationZodSchema = z.object({
     body: z.object({
          email: z.string({ required_error: 'Email is required' }).email('Invalid email format'),
     }),
});
export const UserValidation = {
     createUserZodSchema,
     updateUserZodSchema,
     updateUserDetailsZodSchema,
     updateLocationZodSchema,
     createEmailOnlyRegistrationZodSchema
};
