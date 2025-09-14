import { StatusCodes } from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { AdminService } from './admin.service';

const createAdmin = catchAsync(async (req, res) => {
     const result = await AdminService.createAdminToDB(req.body);
     sendResponse(res, {
          statusCode: StatusCodes.OK,
          success: true,
          message: 'Admin created Successfully',
          data: result,
     });
});

const deleteAdmin = catchAsync(async (req, res) => {
     const payload = req.params.id;
     const result = await AdminService.deleteAdminFromDB(payload);
     sendResponse(res, {
          statusCode: StatusCodes.OK,
          success: true,
          message: 'Admin Deleted Successfully',
          data: result,
     });
});

const getAdmin = catchAsync(async (req, res) => {
     const result = await AdminService.getAdminFromDB(req.query);
     sendResponse(res, {
          statusCode: StatusCodes.OK,
          success: true,
          message: 'Admin Retrieved Successfully',
          data: result.admins,
          meta: result.meta,
     });
});

export const AdminController = {
     deleteAdmin,
     createAdmin,
     getAdmin,
};
