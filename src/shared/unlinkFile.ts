// import fs from 'fs';
// import path from 'path';

// const unlinkFile = (file: string) => {
//      const filePath = path.join('uploads', file);
//      if (fs.existsSync(filePath)) {
//           fs.unlinkSync(filePath);
//      }
// };

// export default unlinkFile;


import fs from 'fs';
import path from 'path';
import getUploadDirectory from '../utils/getUploadDirectory';

const unlinkFile = (file: string | string[]) => {
     if (typeof file === 'string') {
          const baseUploadDir = getUploadDirectory();
          const filePath = path.join(baseUploadDir, file);
          if (fs.existsSync(filePath)) {
               fs.unlinkSync(filePath);
               console.log(`File ${file} deleted successfully.`);
          } else {
               console.log(`File ${file} not found.`);
          }
     } else if (Array.isArray(file)) {
          file.forEach((singleFile) => {
                const baseUploadDir = getUploadDirectory();
               const filePath = path.join(baseUploadDir, singleFile);
               if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                    console.log(`File ${singleFile} deleted successfully.`);
               } else {
                    console.log(`File ${singleFile} not found.`);
               }
          });
     } else {
          console.log('Invalid input. Expected a string or an array of strings.');
     }
};

export default unlinkFile;
