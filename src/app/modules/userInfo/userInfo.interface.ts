import { Types } from "mongoose";

export type WorkStatus = "student" | "employed" | "self_employed" | "seeking" | "homemaker" | "retired" | "other";
export type EducationLevel =
    | "High School"
    | "Diploma"
    | "Bachelors"
    | "Masters"
    | "PhD"
    | "Other";

/** Education + job */
export interface EduJob {
    educationLevel?: EducationLevel;
    jobTitle?: string;
    annualIncome?: number;
}

// lifestyle
export interface Lifestyle {
    sleepingStyle?: string;
    loveStyle?: string ;
    weekends?: string;
    traveling?: string;
    homeEnvironment?: string;
    livingSpace?: string;
}
// Habits 
export interface Habits {
    communicationStyle?: string[]
    workout?: string
    eatingStyle?: string[],
    socialMedia?: string,
    smokeOrDrink?: string,
    newExercise?: string,  
}

export interface BodyStats {
    heightCm?: number;
    weightKg?: number;
}

export interface IUserProfile {           
    likeToMeet: string[];
    relationType : string;
    body?: BodyStats; 
    eduJob?: EduJob;
    personalTraitsInspire: string[];
    religion: string;
    zodiacSign?: string;
    lifestyle?: Lifestyle;
    beliefsOtherText?  : string;
    address: string;
    traitsOtherText?: string;
    activities?: string[];
    creativity: string[],
    aboutMe: string;

}