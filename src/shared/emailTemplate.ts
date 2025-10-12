import { IContact, ICreateAccount, IHelpContact, IResetPassword, IResetPasswordByEmail } from '../types/emailTamplate';

const createAccount = (values: ICreateAccount) => {
     const data = {
          to: values.email,
          subject: 'Verify your account',
          html: `<body style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f2f2f2; margin: 50px; padding: 0; color: #555;">
    <div style="width: 100%; max-width: 600px; margin: 0 auto; padding: 30px; background-color: #fff; border-radius: 15px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1); text-align: center; border-top: 5px solid #D4A373;">
        <img src="https://res.cloudinary.com/dreiyzj42/image/upload/v1757241986/Kindred_cltfag.png" alt="Logo" style="display: block; margin: 0 auto 30px; width: 140px;"/>
        <h2 style="color: #D4A373; font-size: 28px; margin-bottom: 25px; font-weight: 700; letter-spacing: 1px;">Hello ${values.name},</h2>
        <p style="color: #333; font-size: 18px; line-height: 1.6; margin-bottom: 25px; font-weight: 400;">Your one-time access code is ready:</p>
        <div style="background-color: #D4A373; width: 140px; padding: 20px; text-align: center; border-radius: 10px; color: #fff; font-size: 36px; font-weight: 700; letter-spacing: 2px; margin: 20px auto 25px;">
            ${values.otp}
        </div>
        <p style="color: #777; font-size: 16px; line-height: 1.6; margin-bottom: 20px; font-weight: 400;">This code will expire in 3 minutes. Please use it within this time frame to continue.</p>
        <p style="color: #888; font-size: 14px; line-height: 1.5;">If you did not request this code, you can ignore this message or contact us directly for assistance.</p>
          <div style="margin-top: 40px; padding-top: 10px; border-top: 1px solid #f0f0f0; font-size: 14px; color: #aaa; text-align: center;">
        <p>&copy; ${new Date().getFullYear()} Kindred | All rights reserved</p>
    </div>
    </div>
</body>`,
     };
     return data;
};
const contact = (values: IContact) => {
     const data = {
          to: values.email,
          subject: 'We’ve Received Your Message – Thank You!',
          html: `<body style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f9f9f9; margin: 50px; padding: 20px; color: #555;">
    <div style="width: 100%; max-width: 600px; margin: 0 auto; padding: 30px; background-color: #fff; border-radius: 15px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);">
        <img src="https://res.cloudinary.com/dreiyzj42/image/upload/v1757241986/Kindred_cltfag.png" alt="Logo" style="display: block; margin: 0 auto 30px; width: 140px;" />
        <h2 style="color: #D4A373; font-size: 28px; margin-bottom: 25px; text-align: center; font-weight: 700;">Thank You for Contacting Us, ${values.name}!</h2>
        
        <p style="color: #555; font-size: 16px; line-height: 1.5; text-align: center;">
            We have received your message and our team will get back to you as soon as possible.
        </p>
        
        <div style="padding: 20px; background-color: #f4f4f4; border-radius: 8px; margin: 25px 0;">
            <p style="color: #333; font-size: 16px; font-weight: bold;">Your Message Details:</p>
            <p><strong>Name:</strong> ${values.name}</p>
            <p><strong>Email:</strong> ${values.email}</p>
            <p><strong>Subject:</strong> ${values.subject}</p>
            <br/>
            <p><strong>Message:</strong> ${values.message}</p>
        </div>

        <p style="color: #555; font-size: 14px; text-align: center;">
            If your inquiry is urgent, feel free to reach out to us directly at 
            <a href="mailto:support@yourdomain.com" style="color: #D4A373; text-decoration: none;">support@yourdomain.com</a>.
        </p>

        <p style="color: #555; font-size: 14px; text-align: center; margin-top: 20px;">
            Best Regards, <br/>
            The [Your Company Name] Team
        </p>
    </div>
</body>`,
     };
     return data;
};
const resetPassword = (values: IResetPassword) => {
     const data = {
          to: values.email,
          subject: 'Reset your password',
          html: `<body style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f9f9f9; margin: 50px; padding: 0; color: #555;">
    <div style="width: 100%; max-width: 600px; margin: 0 auto; padding: 30px; background-color: #fff; border-radius: 15px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);">
        <img src="https://res.cloudinary.com/dreiyzj42/image/upload/v1757241986/Kindred_cltfag.png" alt="Logo" style="display: block; margin: 0 auto 30px; width: 140px;" />
        <div style="text-align: center;">
            <h2 style="color: #D4A373; font-size: 28px; margin-bottom: 25px; font-weight: 700;">Your One-Time Code</h2>
            <p style="color: #555; font-size: 16px; line-height: 1.5; margin-bottom: 25px;">Your single-use code is:</p>
            <div style="background-color: #D4A373; width: 150px; padding: 20px; text-align: center; border-radius: 8px; color: #fff; font-size: 32px; letter-spacing: 2px; margin: 20px auto; font-weight: 700;">
                ${values.otp}
            </div>
            <p style="color: #555; font-size: 16px; line-height: 1.5; margin-bottom: 20px;">This code is valid for 3 minutes.</p>
            <p style="color: #b9b4b4; font-size: 16px; line-height: 1.5; margin-bottom: 30px; text-align: center;">If you didn't request this code, you can safely ignore this email. Someone else may have typed your email address by mistake.</p>
        </div>

        <!-- Footer Section -->
        <div style="margin-top: 40px; padding-top: 10px; border-top: 1px solid #f0f0f0; font-size: 14px; color: #aaa; text-align: center;">
            <p>&copy; ${new Date().getFullYear()} Kindred | All rights reserved</p>
        </div>
    </div>
</body>
`,
     };
     return data;
};
const resetPasswordByUrl = (values: IResetPasswordByEmail) => {
     const data = {
          to: values.email,
          subject: 'Reset Your Password',
          html: `<body style="font-family: Arial, sans-serif; background-color: #f9f9f9; margin: 50px; padding: 20px; color: #555;">
      <div style="width: 100%; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #fff; border-radius: 10px; box-shadow: 0 0 10px rgba(0,0,0,0.1);">
        <img src="https://res.cloudinary.com/dreiyzj42/image/upload/v1757241986/Kindred_cltfag.png" alt="Logo" style="display: block; margin: 0 auto 20px; width:150px" />
        <div style="text-align: center;">
          <h2 style="color: #333;">Reset Your Password</h2>
          <p style="color: #555; font-size: 16px; line-height: 1.5;">We received a request to reset your password. Click the button below to reset it:</p>
          <a href="${values.resetUrl}" target="_blank" style="display: inline-block; background-color: #277E16; color: white; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-size: 18px; margin: 20px auto;">Reset Password</a>
          <p style="color: #555; font-size: 16px; line-height: 1.5; margin-top: 20px;">If you didn’t request this, you can ignore this email.</p>
          <p style="color: #b9b4b4; font-size: 14px;">This link will expire in 10 minutes.</p>
        </div>
      </div>
    </body>`,
     };
     return data;
};

const contactFormTemplate = (values: IHelpContact) => {
     const data = {
          to: values.email,
          subject: 'Thank you for reaching out to us',
          html: `<body style="font-family: Arial, sans-serif; background-color: #f9f9f9; margin: 50px; padding: 20px; color: #555;">
    <div style="width: 100%; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #fff; border-radius: 10px; box-shadow: 0 0 10px rgba(0,0,0,0.1);">
        <img src="https://res.cloudinary.com/dreiyzj42/image/upload/v1757241986/Kindred_cltfag.png" alt="Logo" style="display: block; margin: 0 auto 20px; width:150px" />
        <div style="text-align: center;">
            <p style="color: #555; font-size: 16px; line-height: 1.5; margin-bottom: 20px;">Hello ${values.name},</p>
            <p style="color: #555; font-size: 16px; line-height: 1.5; margin-bottom: 20px;">Thank you for reaching out to us. We have received your message:</p>
            <div style="background-color: #f1f1f1; padding: 15px; border-radius: 8px; border: 1px solid #ddd; margin-bottom: 20px;">
                <p style="color: #555; font-size: 16px; line-height: 1.5;">"${values.message}"</p>
            </div>
            <p style="color: #555; font-size: 16px; line-height: 1.5; margin-bottom: 20px;">We will get back to you as soon as possible. Below are the details you provided:</p>
            <p style="color: #555; font-size: 16px; line-height: 1.5; margin-bottom: 10px;">Email: ${values.email}</p>
            <p style="color: #555; font-size: 16px; line-height: 1.5; margin-bottom: 10px;">Phone: ${values.phone}</p>
            <p style="color: #b9b4b4; font-size: 16px; line-height: 1.5; margin-bottom: 20px;">If you need immediate assistance, please feel free to contact us directly at our support number.</p>
        </div>
    </div>
</body>`,
     };
     return data;
};
const verifyOtpTemplate = (values: { otp: number; email: string; name: string }) => {
     const data = {
          to: values.email,
          subject: 'Verify Your Account',
          html: `<body style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f9f9f9; margin: 50px; padding: 20px; color: #555;">
    <div style="width: 100%; max-width: 600px; margin: 0 auto; padding: 30px; background-color: #fff; border-radius: 15px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);">
        <img src="https://res.cloudinary.com/dreiyzj42/image/upload/v1757241986/Kindred_cltfag.png" alt="Logo" style="display: block; margin: 0 auto 30px; width: 140px;" />
        <h2 style="color: #D4A373; font-size: 28px; margin-bottom: 25px; text-align: center; font-weight: 700;">Your OTP Code</h2>
        
        <p style="color: #555; font-size: 16px; line-height: 1.5; text-align: center; margin-bottom: 30px;">
            We’ve received a request to verify your account. Please use the one-time password (OTP) below to complete the process.
        </p>

        <div style="background-color: #D4A373; padding: 25px; text-align: center; border-radius: 10px; color: #fff; font-size: 40px; font-weight: 700; letter-spacing: 5px; margin-bottom: 30px;">
            ${values.otp}
        </div>

        <p style="color: #555; font-size: 16px; line-height: 1.5; text-align: center;">
            This code is valid for 3 minutes. Please use it soon.
        </p>


        <div style="margin-top: 40px; padding-top: 10px; border-top: 1px solid #f0f0f0; font-size: 14px; color: #aaa; text-align: center;">
            <p>&copy; ${new Date().getFullYear()} Kindred | All rights reserved</p>
        </div>
    </div>
</body>
`,
     };
     return data;
};

export const emailTemplate = {
     createAccount,
     resetPassword,
     resetPasswordByUrl,
     contactFormTemplate,
     contact,
     verifyOtpTemplate,
};
