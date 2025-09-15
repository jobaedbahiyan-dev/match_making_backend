import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import { DashboardService } from "./dashboard.service"

const getAnalysisStats = catchAsync(async (req, res) => {
    const stats = await DashboardService.getAnalysisStats()
    console.log(stats);
    sendResponse(res, {
        success: true,
        statusCode: 200,
        message: "Dashboard analysis retrieved successfully",
        data: stats
    })
})

export const DashboardController = {
    getAnalysisStats
}