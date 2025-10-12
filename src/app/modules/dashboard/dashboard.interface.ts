export interface UserStatResult {
     month: number;
     gender: string;
     totalUsers: number;
}

export interface MonthlyStats {
     month: string;
     [key: string]: string | number; // Allow dynamic gender keys
}

export interface YearlyStats {
     year: number;
     [key: string]: string | number; // Allow dynamic month keys
}
