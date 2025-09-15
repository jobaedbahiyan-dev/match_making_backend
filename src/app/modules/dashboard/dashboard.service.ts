import { Gender } from "../../../enums/files"
import { USER_ROLES } from "../../../enums/user"
import { MatchAction } from "../ai-chat/ai-chat.model"
import { User } from "../user/user.model"

const getAnalysisStats = async () => {
    const aggregationResult = await User.aggregate([
        {
            $match: {
                $nin: [USER_ROLES.ADMIN, USER_ROLES.SUPER_ADMIN],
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

    // Use the count for the Super Admin role (or default to 0 if not found)
    const totalSuperAdmin = result.totalSuperAdmin.length > 0 ? result.totalSuperAdmin[0].count : 0;

    const totalUser = await User.countDocuments({ $nin: [USER_ROLES.ADMIN, USER_ROLES.SUPER_ADMIN] });
    const totalMatch = await MatchAction.countDocuments({ action: "interest" });

    return {
        totalUser,
        totalMale: genderStats[Gender.Male] || 0,
        totalFemale: genderStats[Gender.Female] || 0,
        totalNonBinary: genderStats[Gender.NonBinary] || 0,
        totalTrans: genderStats[Gender.Trans] || 0,
        totalOther: genderStats[Gender.Other] || 0,
        totalMatch,
        totalSuperAdmin,
    };
};


export const DashboardService = {
    getAnalysisStats
}