import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'crimevision_default_jwt_secret',
  jwtExpire: process.env.JWT_EXPIRE || '7d',
  cookieExpire: Number(process.env.JWT_COOKIE_EXPIRE) || 7,
  refreshTokenSecret: process.env.REFRESH_TOKEN_SECRET || 'crimevision_default_refresh_secret',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: process.env.SMTP_PORT || 2525,
    email: process.env.SMTP_EMAIL || '',
    password: process.env.SMTP_PASSWORD || '',
    fromEmail: process.env.FROM_EMAIL || 'noreply@crimevision.ai',
    fromName: process.env.FROM_NAME || 'CrimeVision AI',
  },
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openWeatherApiKey: process.env.OPENWEATHER_API_KEY || '',
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
};
