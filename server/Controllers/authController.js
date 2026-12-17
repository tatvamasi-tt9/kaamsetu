const jwt = require('jsonwebtoken');
const User = require('../Models/User');

// ============================================
// CONFIGURATION
// ============================================

// JWT configuration
const config = require('../config');
const Worker = require('../Models/Worker');
const JWT_SECRET = config.jwtSecret;
const JWT_EXPIRES_IN = '7d';

// Cookie configuration
const COOKIE_OPTIONS = {
  httpOnly: true,        // Prevent XSS attacks - cookie not accessible via JavaScript
  secure: config.cookie.secure,
  sameSite: config.cookie.sameSite,
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days in milliseconds
};

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Generate a JWT token for the user
 * @param {Object} user - User object
 * @returns {string} Signed JWT token
 */
const generateToken = (user) => {
  return jwt.sign(
    { userId: user._id, mobileNo: user.mobileNo },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

/**
 * User lookup and automatic account creation
 * @param {string} mobileNo - Mobile number
 * @param {string} intendedRole - Role for a newly created account
 * @returns {Promise<Object>} User document
 */
const findOrCreateUser = async (mobileNo, intendedRole) => {
  let user = await User.findOne({ mobileNo });

  if (!user) {
    user = new User({ mobileNo, role: intendedRole });
    await user.save();
    console.log('New user created:', mobileNo);
  } else {
    console.log('Existing user logged in:', mobileNo);
  }

  return user;
};

// ============================================
// CONTROLLERS
// ============================================

// Safe public shape of a user. Worker stats come from the Worker document
// so they never go stale.
const serializeUser = async (user) => {
  let workerProfile = user.workerProfile;
  if (user.role === 'worker') {
    const w = await Worker.findOne({ userId: user._id });
    if (w) {
      workerProfile = {
        categories: w.categories, experience: w.experienceYears, rating: w.rating, ratingCount: w.ratingCount,
        completedJobs: w.completedJobs, startingPrice: w.startingPrice, bio: w.bio, profilePhoto: w.profilePhoto,
        isAvailable: w.isAvailable,
      };
    }
  }
  return {
    id: user._id, mobileNo: user.mobileNo, name: user.name, role: user.role,
    profileCompleted: user.profileCompleted,
    address: user.address?.line || user.address?.pincode ? user.address : null,
    workerProfile,
  };
};

const login = async (req, res) => {
  try {
    const { mobileNo } = req.body || {};
    const intendedRole = req.body?.role || 'customer';

    // Validate that mobileNo exists
    if (!mobileNo) {
      return res.status(400).json({
        success: false,
        message: 'Mobile number is required'
      });
    }

    // Validate Indian mobile number format (10 digits)
    const mobileRegex = /^[6-9]\d{9}$/;

    if (!mobileRegex.test(mobileNo)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid mobile number. Please enter a valid 10-digit Indian mobile number'
      });
    }

    if (!['customer', 'worker'].includes(intendedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be customer or worker'
      });
    }

    // Find or create user
    const user = await findOrCreateUser(mobileNo, intendedRole);

    // Generate JWT token
    const token = generateToken(user);

    // Set HTTP-only cookie
    res.cookie('token', token, COOKIE_OPTIONS);

    // Return success response with safe user information
    return res.status(200).json({
      success: true,
      message: 'Login successful',
      user: await serializeUser(user)
    });

  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

const logout = async (req, res) => {
  try {
    res.clearCookie('token', {
      httpOnly: true,
      secure: config.cookie.secure,
      sameSite: config.cookie.sameSite
    });

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Logout error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// ============================================
// MIDDLEWARE
// ============================================

/**
 * Authentication middleware - verifies JWT from HTTP-only cookie
 * Protects routes that require authentication
 */
const authenticate = (req, res, next) => {
  try {
    const token = req.cookies.token;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.'
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = {
      id: decoded.userId,
      mobileNo: decoded.mobileNo
    };

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.'
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid token. Please log in again.'
    });
  }
};

// Socket.IO uses the same HTTP-only JWT cookie and secret as HTTP routes.
const authenticateSocket = (socket, next) => {
  try {
    const cookieHeader = socket.handshake.headers.cookie || '';
    const tokenCookie = cookieHeader.split(';').map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith('token='));
    if (!tokenCookie) {
      return next(new Error('Authentication required'));
    }

    const token = decodeURIComponent(tokenCookie.slice('token='.length));
    const decoded = jwt.verify(token, JWT_SECRET);
    socket.userId = String(decoded.userId);
    return next();
  } catch (error) {
    return next(new Error('Invalid or expired session'));
  }
};

// ============================================
// EXPORTS
// ============================================

module.exports = {
  login,
  logout,
  authenticate,
  authenticateSocket,
  generateToken,
  serializeUser,
  COOKIE_OPTIONS
};
