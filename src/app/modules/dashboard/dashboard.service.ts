import { Gender } from "../../../enums/files"
import { USER_ROLES } from "../../../enums/user"
import { MatchAction } from "../ai-chat/ai-chat.model"
import { User } from "../user/user.model"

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
const getMonthlyUserStatistics = async (query: Record<string, unknown>) => {
    try {
        // Base match condition
        const matchCondition: any = {
            status: { $ne: ['inactive', 'blocked'] },  // Adjust the status condition if needed
        };

        // Extract yearFilter from query object
        const yearFilter = query?.yearFilter as string;

        // If yearFilter is provided (e.g., "2025")
        if (yearFilter) {
            const year = Number(yearFilter);

            // Set date range for the specific year
            const startDate = new Date(year, 0, 1); // January 1st of the year
            const endDate = new Date(year + 1, 0, 1); // January 1st of next year

            matchCondition.createdAt = {
                $gte: startDate,
                $lt: endDate,
            };
        } else {
            // Default: current year range
            matchCondition.createdAt = {
                $gte: new Date(new Date().getFullYear(), 0, 1),
                $lt: new Date(new Date().getFullYear() + 1, 0, 1),
            };
        }

        const userStatistics = await User.aggregate([
            {
                $match: matchCondition,
            },
            {
                $group: {
                    _id: {
                        month: { $month: '$createdAt' },
                        gender: '$gender',  // Group by gender
                    },
                    totalUsers: { $sum: 1 },  // Count the number of users for each gender per month
                },
            },
            {
                $project: {
                    _id: 0,
                    month: '$_id.month',
                    gender: '$_id.gender',
                    totalUsers: 1,
                },
            },
        ]);

        // Full months array for yearly view
        const months = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December',
        ];

        // Initialize result with 0 counts for all genders in each month
        const fullUserStatistics = months.map((monthName, index) => {
            const monthNumber = index + 1;
            const monthData = {
                month: monthName,
                [Gender.Male]: 0,
                [Gender.Female]: 0,
                [Gender.NonBinary]: 0,
                [Gender.Trans]: 0,
                [Gender.Other]: 0,
            };

            userStatistics.forEach((data) => {
                if (data.month === monthNumber) {
                    switch (data.gender) {
                        case Gender.Male:
                            monthData[Gender.Male] = data.totalUsers;
                            break;
                        case Gender.Female:
                            monthData[Gender.Female] = data.totalUsers;
                            break;
                        case Gender.NonBinary:
                            monthData[Gender.NonBinary] = data.totalUsers;
                            break;
                        case Gender.Trans:
                            monthData[Gender.Trans] = data.totalUsers;
                            break;
                        case Gender.Other:
                            monthData[Gender.Other] = data.totalUsers;
                            break;
                        default:
                            break;
                    }
                }
            });

            return monthData;
        });

        return fullUserStatistics;
    } catch (error) {
        console.error(error);
        return [];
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