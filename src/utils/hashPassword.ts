import config from '../config';
import bcrypt from 'bcrypt';
// Function to hash passwords
export const hashPassword = async (password: string) => {
     const salt = await bcrypt.hash(password, Number(config.bcrypt_salt_rounds));
     return await bcrypt.hash(password, salt);
};
