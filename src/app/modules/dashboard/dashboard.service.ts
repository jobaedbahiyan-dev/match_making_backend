import { Gender } from "../../../enums/files"
import { USER_ROLES } from "../../../enums/user"
import { MatchAction } from "../ai-chat/ai-chat.model"
import { User } from "../user/user.model"

const getAnalysisStats = async () => {
        const aggregationResult = await User.aggregate([
            {
                $match: {
                    role: { $nin: [USER_ROLES.ADMIN, USER_ROLES.SUPER_ADMIN] },  // Filter out Admin and Super Admin roles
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

        return {
            totalUser,
            totalMale: genderStats[Gender.Male] || 0,
            totalFemale: genderStats[Gender.Female] || 0,
            totalNonBinary: genderStats[Gender.NonBinary] || 0,
            totalTrans: genderStats[Gender.Trans] || 0,
            totalOther: genderStats[Gender.Other] || 0,
            totalMatch,
        };
    };



export const DashboardService = {
    getAnalysisStats
}