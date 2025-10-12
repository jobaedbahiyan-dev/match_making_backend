import { Request, Response, NextFunction } from 'express';
import { getMultipleFilesPath, IFolderName } from '../../shared/getFilePath';

const parseMultipleFileData = (...fieldNames: IFolderName[]) => {
     return async (req: Request, res: Response, next: NextFunction) => {
          try {
               const fileData: Record<string, string[] | null> = {};
               let fieldsToProcess: IFolderName[] = [];

               // Handle both single array argument and multiple arguments
               if (fieldNames.length === 1 && Array.isArray(fieldNames[0])) {
                    fieldsToProcess = fieldNames[0];
               } else {
                    fieldsToProcess = fieldNames;
               }

               // Process each field name
               fieldsToProcess.forEach((fieldName) => {
                    try {
                         const filePaths = getMultipleFilesPath(req.files, fieldName);
                         fileData[fieldName] = filePaths ?? null;
                    } catch (error: any) {
                         fileData[fieldName] = null;
                         console.log(`Files not found for field: ${fieldName}`);
                    }
               });

               // Handle additional data if present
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

export default parseMultipleFileData;
