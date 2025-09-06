import mongoose, { Schema } from "mongoose";
import { BodyStats, EduJob, IUserProfile, IdealDayBlock, Lifestyle } from "./userInfo.interface";

/** ---------- Mongoose Schema ---------- **/

const IdealDayBlockSchema = new Schema<IdealDayBlock>({
    title: { type: String, required: true, trim: true, maxlength: 60 },
    notes: { type: String, trim: true, maxlength: 500 },
}, { _id: false });


const EduJobSchema = new Schema<EduJob>({
    educationLevel: { type: String, enum: ["high_school", "diploma", "bachelors", "masters", "phd", "other"], default: undefined },
    fieldOfStudy: { type: String, trim: true },
    jobTitle: { type: String, trim: true },
    industry: { type: String, trim: true },
    workStatus: { type: String, enum: ["student", "employed", "self_employed", "seeking", "homemaker", "retired", "other"], default: undefined },
    annualIncome: { type: Number, min: 0 },
}, { _id: false });

const BodyStatsSchema = new Schema<BodyStats>({
    heightCm: { type: Number, min: 30, max: 300 },
    weightKg: { type: Number, min: 10, max: 400 },
}, { _id: false });

const LifestyleSchema = new Schema<Lifestyle>({
    sleepChronotype: { type: String, enum: ["early_bird", "night_owl", "flex", "other"], default: undefined },
    diet: { type: String, enum: ["vegan", "vegetarian", "pescatarian", "keto", "halal", "kosher", "no_restrictions", "other"], default: undefined },
    alcohol: { type: String, enum: ["no", "social", "often"], default: undefined },
    smoking: { type: String, enum: ["no", "occasionally", "yes"], default: undefined },
    workouts: { type: [String], enum: ["cardio", "weights", "yoga", "sports", "pilates", "other"], default: undefined },
    consumesAnimalProducts: { type: String, enum: ["yes", "no", "sometimes"], default: undefined },
    notes: { type: String, trim: true, maxlength: 500 },
}, { _id: false });

const UserProfileSchema = new Schema<IUserProfile>({

    identities: { type: [String], enum: ["woman", "man", "nonbinary", "trans", "queer", "gay", "lesbian", "bi", "ace", "straight", "lgbtq_plus", "other"], default: undefined },

    beliefs: { type: [String], enum: ["christian", "muslim", "hindu", "sikh", "buddhist", "jain", "jewish", "spiritual", "agnostic", "atheist", "other"], default: undefined },
    beliefsOtherText: { type: String, trim: true, maxlength: 120 },

    anxieties: { type: [String], enum: ["long_term_failure", "career", "self", "relationships", "money", "health", "other"], default: undefined },
    anxietiesOtherText: { type: String, trim: true, maxlength: 120 },

    body: BodyStatsSchema,

    eduJob: EduJobSchema,

    inspiringTraits: { type: [String], enum: ["confidence", "growth", "emotional_intelligence", "empathy", "generosity", "discipline", "curiosity", "creativity", "kindness", "humor", "other"], default: undefined },
    traitsOtherText: { type: String, trim: true, maxlength: 120 },

    lifestyle: LifestyleSchema,

    interests: { type: [String], enum: ["music", "arts", "nature", "history", "movies", "video_games", "travel", "fitness", "photography", "cooking", "technology", "reading", "entrepreneurship", "other"], default: undefined },
    interestsOtherText: { type: String, trim: true, maxlength: 120 },

    activities: { type: [String], enum: ["indoor", "outdoor", "meditation", "adventure_sports", "lounge", "museum", "concerts", "cafes", "other"], default: undefined },
    activitiesOtherText: { type: String, trim: true, maxlength: 120 },

    idealDay: { type: [IdealDayBlockSchema], default: [] },
}, { timestamps: true });

UserProfileSchema.index({ lastName: 1, firstName: 1 });
UserProfileSchema.index({ "locationPrefs.city": 1 });
UserProfileSchema.index({ interests: 1 });
UserProfileSchema.index({ activities: 1 });

export const UserProfile =
    mongoose.models.UserProfile || mongoose.model<IUserProfile>("UserProfile", UserProfileSchema);
export default UserProfile;
