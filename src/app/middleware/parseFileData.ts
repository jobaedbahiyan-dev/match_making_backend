import { Request, Response, NextFunction } from 'express';
import { getSingleFilePath, IFolderName } from '../../shared/getFilePath';

const parseFileData = (...fieldNames: IFolderName[]) => {
     return async (req: Request, res: Response, next: NextFunction) => {
          try {
               const fileData: Record<string, string | null> = {};
               let fieldsToProcess: IFolderName[] = [];

               if (fieldNames.length === 1 && Array.isArray(fieldNames[0])) {
                    fieldsToProcess = fieldNames[0];
               } else {
                    fieldsToProcess = fieldNames;
               }
               fieldsToProcess.forEach(fieldName => {
                    try {
                         const filePath = getSingleFilePath(req.files, fieldName);
                         fileData[fieldName] = filePath ?? null;
                    } catch (error: any) {
                         fileData[fieldName] = null;
                         console.log(`File not found for field: ${fieldName}`);
                    }
               });

               if (req.body && req.body.data) {
                    try {
                         const data = JSON.parse(req.body.data);
                         req.body = { ...fileData, ...data };
                    } catch (parseError) {
                         req.body = { ...fileData, ...req.body };
                    }
               } else {
                    req.body = { ...fileData, ...req.body };
               }

               next();
          } catch (error) {
               next(error);
          }
     };
};
export default parseFileData;
