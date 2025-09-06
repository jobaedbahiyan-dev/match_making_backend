import { Types } from "mongoose";

export type Sex = "male" | "female" | "intersex" | "prefer_not_say";
export type WorkStatus = "student" | "employed" | "self_employed" | "seeking" | "homemaker" | "retired" | "other";
export type EducationLevel =
    | "high_school"
    | "diploma"
    | "bachelors"
    | "masters"
    | "phd"
    | "other";

export type IdentityTag =
    | "woman" | "man" | "nonbinary" | "trans" | "queer" | "gay" | "lesbian" | "bi" | "ace" | "straight" | "lgbtq_plus" | "other";

export type BeliefSystem =
    | "christian" | "muslim" | "hindu" | "sikh" | "buddhist" | "jain" | "jewish" | "spiritual" | "agnostic" | "atheist" | "other";

export type Trait =
    | "confidence" | "growth" | "emotional_intelligence" | "empathy"
    | "generosity" | "discipline" | "curiosity" | "creativity" | "kindness" | "humor" | "other";

export type Anxiety =
    | "long_term_failure" | "career" | "self" | "relationships" | "money" | "health" | "other";

export type SleepChrono = "early_bird" | "night_owl" | "flex" | "other";

export type Diet =
    | "vegan" | "vegetarian" | "pescatarian" | "keto" | "halal" | "kosher" | "no_restrictions" | "other";

export type AlcoholUse = "no" | "social" | "often";
export type SmokingUse = "no" | "occasionally" | "yes";
export type WorkoutType = "cardio" | "weights" | "yoga" | "sports" | "pilates" | "other";

export type Interest =
    | "music" | "arts" | "nature" | "history" | "movies" | "video_games"
    | "travel" | "fitness" | "photography" | "cooking" | "technology"
    | "reading" | "entrepreneurship" | "other";

export type Activity =
    | "indoor" | "outdoor" | "meditation" | "adventure_sports" | "lounge" | "museum" | "concerts" | "cafes" | "other";

export interface IdealDayBlock {
    title: string;         
    notes?: string;         
}

/** Education + job */
export interface EduJob {
    educationLevel?: EducationLevel;
    fieldOfStudy?: string;
    jobTitle?: string;
    industry?: string;
    workStatus?: WorkStatus;
    annualIncome?: number; 
}

/** Habits / lifestyle */
export interface Lifestyle {
    sleepChronotype?: SleepChrono;
    diet?: Diet;
    alcohol?: AlcoholUse;
    smoking?: SmokingUse;
    workouts?: WorkoutType[];          // multiple chips
    consumesAnimalProducts?: "yes" | "no" | "sometimes";  // from the “products” question
    notes?: string;
}

export interface BodyStats {
    heightCm?: number;
    weightKg?: number;
}

export interface IUserProfile {
    _id?: Types.ObjectId;

    // “Let’s start with an intro”
    firstName: string;
    lastName: string;
    age?: number;

    // Identity / beliefs
    sex?: Sex;
    identities?: IdentityTag[];
    beliefs?: BeliefSystem[];
    beliefsOtherText?: string;


    // “Anxieties, what bothers you most?”
    anxieties?: Anxiety[];
    anxietiesOtherText?: string;

    // Body
    body?: BodyStats;
    eduJob?: EduJob;
    inspiringTraits?: Trait[];
    traitsOtherText?: string;

    lifestyle?: Lifestyle;

    // Interests & Activities
    interests?: Interest[];
    interestsOtherText?: string;
    activities?: Activity[];
    activitiesOtherText?: string;
    idealDay?: IdealDayBlock[];

}