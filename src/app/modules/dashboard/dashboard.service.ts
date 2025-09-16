import { Gender } from "../../../enums/files"
import { USER_ROLES } from "../../../enums/user"
import { MatchAction } from "../ai-chat/ai-chat.model"
import { User } from "../user/user.model"
import { MonthlyStats } from "./dashboard.interface";

const getAnalysisStats = async () => {
    const aggregationResult = await User.aggregate([
        {
            $match: {
                role: { $nin: [USER_ROLES.ADMIN, USER_ROLES.SUPER_ADMIN] },
            },
        },
        {
            $facet: {
                genderStats: [
                    {
                        $group: {
                            _id: "$gender",
                            count: { $sum: 1 },
                        },
                    },
                    {
                        $match: {
                            _id: { $in: [Gender.Male, Gender.Female, Gender.NonBinary, Gender.Trans, Gender.Other] },
                        },
                    },
                ],
                totalSuperAdmin: [
                    {
                        $match: { role: USER_ROLES.SUPER_ADMIN },
                    },
                    {
                        $count: "count",
                    },
                ],
            },
        },
    ]);

    const [result] = aggregationResult;

    const genderStats = result.genderStats.reduce((acc: { [key: string]: number }, { _id, count }: { _id: string; count: number }) => {
        acc[_id] = count;
        return acc;
    }, {});


    // Count the remaining users that are not admin or super admin
    const totalUser = await User.countDocuments({ role: { $nin: [USER_ROLES.ADMIN, USER_ROLES.SUPER_ADMIN] } });

    // Count the actions with "interest" in MatchAction
    const totalMatch = await MatchAction.countDocuments({ action: "interest" });
    const gender = {
        male: genderStats[Gender.Male] || 0,
        female: genderStats[Gender.Female] || 0,
        nonBinary: genderStats[Gender.NonBinary] || 0,
        trans: genderStats[Gender.Trans] || 0,
        other: genderStats[Gender.Other] || 0,
    }

    return {
        totalUser,
        gender,
        totalMatch,
    };
};
const getMonthlyUserStatistics = async (query: Record<string, unknown>): Promise<MonthlyStats[]> => {
    try {
        const matchCondition: any = {
            status: { $nin: ['inactive'] },
            gender: {
                $exists: true,  // Field must exist
                $ne: null,      // Must not be null
                $in: Object.values(Gender)  // Must be valid gender enum value
            },
        };
       

        const yearFilter = query?.yearFilter as string;
        const currentYear = new Date().getFullYear();
        const year = yearFilter ? Number(yearFilter) : currentYear;

        if (isNaN(year) || year < 1900 || year > 2100) {
            throw new Error('Invalid year filter provided');
        }

        matchCondition.createdAt = {
            $gte: new Date(year, 0, 1),
            $lt: new Date(year + 1, 0, 1),
        };
        await User.updateMany(
            {
                $or: [
                    { gender: null },
                    { gender: { $exists: false } },
                    { gender: '' },
                    { gender: { $nin: Object.values(Gender) } }
                ]
            },
            { $set: { gender: Gender.Other } }
        );
        // More efficient aggregation that handles the reshaping in MongoDB
        const result = await User.aggregate([
            { $match: matchCondition },
            {
                $group: {
                    _id: {
                        month: { $month: '$createdAt' },
                        gender: '$gender',
                    },
                    totalUsers: { $sum: 1 },
                },
            },
            {
                $group: {
                    _id: '$_id.month',
                    genderStats: {
                        $push: {
                            gender: '$_id.gender',
                            count: '$totalUsers',
                        },
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    month: '$_id',
                    genderStats: 1,
                },
            },
            { $sort: { month: 1 } },
        ]);
        console.log(result[0], 'result');
        // Transform to desired format
        const months = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December',
        ];

        return months.map((monthName, index) => {
            const monthNumber = index + 1;
            const monthData: MonthlyStats = {
                month: monthName,
                [Gender.Male]: 0,
                [Gender.Female]: 0,
                [Gender.NonBinary]: 0,
                [Gender.Trans]: 0,
                [Gender.Other]: 0,
            };

            const monthResult = result.find(r => r.month === monthNumber);
            if (monthResult) {
                monthResult.genderStats.forEach(({ gender, count }: { gender: string; count: number }) => {
                    if (gender && Object.values(Gender).includes(gender as Gender)) {
                        monthData[gender as keyof typeof Gender] = count;
                    }
                });
            }

            return monthData;
        });
    } catch (error) {
        console.error('Error in getMonthlyUserStatisticsOptimized:', error);
        throw error;
    }
};
// const getMonthlyMatchStatistics = async (query: Record<string, unknown>) => {
//     try {
//         // Base match condition
//         const matchCondition: any = {
//             action: "interest",  // Filter for "interest" actions
//         };

//         // Extract yearFilter from query object
//         const yearFilter = query?.yearFilter as string;

//         // If yearFilter is provided (e.g., "2025")
//         if (yearFilter) {
//             const year = Number(yearFilter);
//             // Set date range for the specific year
//             const startDate = new Date(year, 0, 1); // January 1st of the year
//             const endDate = new Date(year + 1, 0, 1); // January 1st of next year

//             matchCondition.createdAt = {
//                 $gte: startDate,
//                 $lt: endDate,
//             };
//         } else {
//             // Default: current year range
//             matchCondition.createdAt = {
//                 $gte: new Date(new Date().getFullYear(), 0, 1),
//                 $lt: new Date(new Date().getFullYear() + 1, 0, 1),
//             };
//         }
//         const matchStatistics = await Match.aggregate([
//             {
//                 $match: matchCondition,
//             },
//             {
//                 $group: {
//                     _id: {
//                         month: { $month: '$createdAt' },
//                     },
//                     totalMatches: { $sum: 1 },
//                 },
//             },
//             {
//                 $project: {
//                     _id: 0,
//                     month: '$_id.month',
//                     totalMatches: 1,
//                 },
//             },
//         ]);
//         // Full months array for yearly view
//         const months = [
//             'January', 'February', 'March', 'April', 'May', 'June',
//             'July', 'August', 'September', 'October', 'November', 'December',
//         ];

//         // Create result with all months, fill missing with 0
//         const fullMatchStatistics = months.map((monthName, index) => {
//             const monthNumber = index + 1;
//             const monthData = {
//                 month: monthName,
//                 totalMatches: 0,
//             };

//             matchStatistics.forEach((data) => {
//                 if (data.month === monthNumber) {
//                     monthData.totalMatches = data.totalMatches;
//                 }
//             });

//             return monthData;
//         });
//         return fullMatchStatistics;
//     } catch (error) {
//         console.error(error);
//         return [];
//     }
// };

export const DashboardService = {
    getAnalysisStats,
    getMonthlyUserStatistics,
}