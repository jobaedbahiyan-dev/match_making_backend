import { StatusCodes } from 'http-status-codes';
import AppError from '../../../errors/AppError';
import { IUser } from '../user/user.interface';
import { User } from '../user/user.model';
import { USER_ROLES } from '../../../enums/user';
import { hashPassword } from '../../../utils/hashPassword';
import QueryBuilder from '../../builder/QueryBuilder';

const createAdminToDB = async (payload: IUser): Promise<IUser> => {
     payload.role = USER_ROLES.ADMIN;
     payload.password = await hashPassword(payload.password as string);
     const createAdmin: any = await User.create(payload);
     if (!createAdmin) {
          throw new AppError(StatusCodes.BAD_REQUEST, 'Failed to create Admin');
     }
     if (createAdmin) {
          await User.findByIdAndUpdate({ _id: createAdmin?._id }, { isVerified: true }, { new: true });
     }
     return createAdmin;
};

const deleteAdminFromDB = async (id: any): Promise<IUser | undefined> => {
     const isExistAdmin = await User.findByIdAndDelete(id);
     if (!isExistAdmin) {
          throw new AppError(StatusCodes.BAD_REQUEST, 'Failed to delete Admin');
     }
     return;
};

const getAdminFromDB = async (query: Record<string, unknown>) => {
     const queryBuilder = new QueryBuilder(User.find({ role: 'ADMIN' }).select('firstName lastName email image phone role address'), query);
     const admins = await queryBuilder.fields().filter().paginate().sort().modelQuery.exec();
     const meta = await queryBuilder.countTotal();
     return {
          meta,
          admins,
     };
};

export const AdminService = {
     createAdminToDB,
     deleteAdminFromDB,
     getAdminFromDB,
};
