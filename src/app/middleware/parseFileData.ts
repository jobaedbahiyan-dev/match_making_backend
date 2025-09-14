import { Request, Response, NextFunction } from 'express';
import { getSingleFilePath, getMultipleFilesPath, IFolderName } from '../../shared/getFilePath';

interface FileFieldConfig {
     fieldName: IFolderName;
     forceMultiple?: boolean; // Force multiple file processing
     forceSingle?: boolean;   // Force single file processing
}

type FieldInput = IFolderName | FileFieldConfig;

const parseFileData = (...fields: FieldInput[]) => {
     return async (req: Request, res: Response, next: NextFunction) => {
          try {
               const fileData: Record<string, string | string[] | null> = {};
               let fieldsToProcess: FileFieldConfig[] = [];

               // Normalize input to FileFieldConfig array
               fields.forEach(field => {
                    if (typeof field === 'string') {
                         fieldsToProcess.push({ fieldName: field });
                    } else {
                         fieldsToProcess.push(field);
                    }
               });

               fieldsToProcess.forEach(({ fieldName, forceMultiple, forceSingle }) => {
                    try {
                         // Check if files exist for this field - with proper type checking
                         if (!req.files) {
                              fileData[fieldName] = null;
                              console.log(`No files found for field: ${fieldName}`);
                              return;
                         }

                         // Handle both File[] and {[fieldname: string]: File[]} cases
                         let filesForField: Express.Multer.File[] | undefined;

                         if (Array.isArray(req.files)) {
                              // If req.files is File[], we can't access by fieldName
                              // This case usually happens with upload.array() middleware
                              filesForField = req.files;
                         } else {
                              // If req.files is {[fieldname: string]: File[]}
                              // This case happens with upload.fields() middleware
                              filesForField = req.files[fieldName];
                         }

                         if (!filesForField || filesForField.length === 0) {
                              fileData[fieldName] = null;
                              console.log(`No files found for field: ${fieldName}`);
                              return;
                         }

                         // Check force options first
                         if (forceSingle) {
                              // Force single file processing
                              try {
                                   const filePath = getSingleFilePath(req.files, fieldName);
                                   fileData[fieldName] = filePath || null;
                                   console.log(`Single file processed (forced) for field: ${fieldName}`);
                              } catch (error) {
                                   fileData[fieldName] = null;
                                   console.log(`Error in forced single file processing for field: ${fieldName}`);
                              }
                         } else if (forceMultiple) {
                              // Force multiple file processing
                              try {
                                   const filePaths = getMultipleFilesPath(req.files, fieldName);
                                   fileData[fieldName] = filePaths || null;
                                   console.log(`Multiple files processed (forced) for field: ${fieldName}`);
                              } catch (error) {
                                   fileData[fieldName] = null;
                                   console.log(`Error in forced multiple file processing for field: ${fieldName}`);
                              }
                         } else {
                              // Auto-detect: if it's an array with multiple files, use getMultipleFilesPath
                              // if it's single file or array with one file, use getSingleFilePath
                              if (Array.isArray(filesForField) && filesForField.length > 1) {
                                   // Multiple files detected
                                   try {
                                        const filePaths = getMultipleFilesPath(req.files, fieldName);
                                        fileData[fieldName] = filePaths || null;
                                        console.log(`Multiple files processed for field: ${fieldName} (${filesForField.length} files)`);
                                   } catch (error) {
                                        fileData[fieldName] = null;
                                        console.log(`Error in multiple file processing for field: ${fieldName}`);
                                   }
                              } else {
                                   // Single file detected (either single file or array with one file)
                                   try {
                                        const filePath = getSingleFilePath(req.files, fieldName);
                                        fileData[fieldName] = filePath || null;
                                        console.log(`Single file processed for field: ${fieldName}`);
                                   } catch (error) {
                                        fileData[fieldName] = null;
                                        console.log(`Error in single file processing for field: ${fieldName}`);
                                   }
                              }
                         }
                    } catch (error: any) {
                         fileData[fieldName] = null;
                         console.log(`Error processing files for field: ${fieldName}`, error.message);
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

export default parseFileData;